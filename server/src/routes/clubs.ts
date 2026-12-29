import { fromNodeHeaders } from "better-auth/node";
import { Router } from "express";
import { auth } from "../lib/auth.js";
import { cleanInviteCode, createInviteCode } from "../lib/invite-code.js";
import { addToMemberShelves, getReaders, updateClubShelves } from "../lib/member-shelves.js";
import { getNextMeetings } from "../lib/meetings.js";
import { getActivity } from "../lib/new-comments.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { clubBooksRouter } from "./club-books.js";

const MAX_NAME_LENGTH = 60;
const MAX_DESCRIPTION_LENGTH = 300;

// Checks the name and description. Gives back an error, or the cleaned-up club
function readClub(body: any) {
    const { name, description } = body ?? {};

    if (typeof name !== "string" || name.trim() === "") {
        return { error: "Your club needs a name." };
    }
    if (name.trim().length > MAX_NAME_LENGTH) {
        return { error: `The name can be up to ${MAX_NAME_LENGTH} characters.` };
    }
    if (description != null && typeof description !== "string") {
        return { error: "The description must be text." };
    }
    if (description && description.trim().length > MAX_DESCRIPTION_LENGTH) {
        return { error: `The description can be up to ${MAX_DESCRIPTION_LENGTH} characters.` };
    }

    return { club: { name: name.trim(), description: description?.trim() || null } };
}

export const clubsRouter = Router();

// GET /api/clubs/invite/:code — what an invite link shows. Works without logging in
clubsRouter.get("/invite/:code", async (req, res) => {
    const club = await prisma.club.findUnique({
        where: { inviteCode: cleanInviteCode(req.params.code) },
        select: {
            id: true,
            name: true,
            description: true,
            memberships: { select: { userId: true } },
        },
    });

    if (!club) {
        res.status(404).json({ error: "This invite link doesn't work anymore." });
        return;
    }

    // Is this person logged in, and already in the club?
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });

    res.json({
        clubId: club.id,
        name: club.name,
        description: club.description,
        memberCount: club.memberships.length,
        isMember: club.memberships.some(({ userId }) => userId === session?.user.id),
    });
});

// Every route below this line needs a logged-in user
clubsRouter.use(requireAuth);

// Everything under /api/clubs/:id/books
clubsRouter.use(clubBooksRouter);

// GET /api/clubs — the clubs you are in
clubsRouter.get("/", async (req, res) => {
    const clubs = await prisma.club.findMany({
        where: { memberships: { some: { userId: req.user!.id } } },
        orderBy: { createdAt: "asc" },
        select: {
            id: true,
            name: true,
            description: true,
            memberships: {
                orderBy: { joinedAt: "asc" },
                select: {
                    // Only send what the card needs. Never send emails to other members
                    user: { select: { id: true, name: true, image: true } },
                },
            },
            // What the club is reading now, the newest first
            books: {
                where: { shelf: "READING" },
                orderBy: { addedAt: "desc" },
                select: { book: true },
            },
        },
    });

    // The next meeting of every club, with two queries for all of them
    const nextMeetingOf = await getNextMeetings(clubs.map((club) => club.id));

    res.json(
        await Promise.all(
            clubs.map(async (club) => {
                const members = club.memberships.map((membership) => membership.user);
                const books = club.books.map(({ book }) => book);
                const readersOf = await getReaders(
                    club.id,
                    books.map((book) => book.id),
                    req.user!.id
                );

                // For the club card: the newest comment that isn't a reply and has no place,
                // so the card can never spoil a book
                const lastComment = await prisma.comment.findFirst({
                    where: { clubId: club.id, parentId: null, placeUnit: null },
                    orderBy: { createdAt: "desc" },
                    select: { text: true, user: { select: { name: true } } },
                });

                return {
                    id: club.id,
                    name: club.name,
                    description: club.description,
                    members,
                    currentBooks: books.map((book) => ({ ...book, readers: readersOf(book.id) })),
                    // Only the date for the club card, or null, and if everyone is going
                    nextMeeting: nextMeetingOf(club.id)?.startsAt ?? null,
                    nextMeetingEveryoneGoing: nextMeetingOf(club.id)?.everyoneGoing ?? false,
                    lastComment: lastComment
                        ? { text: lastComment.text, memberName: lastComment.user.name }
                        : null,
                };
            })
        )
    );
});

// POST /api/clubs — create a club and become its owner
clubsRouter.post("/", async (req, res) => {
    const result = readClub(req.body);
    if ("error" in result) {
        res.status(400).json({ error: result.error });
        return;
    }

    const club = await prisma.club.create({
        data: {
            ...result.club,
            inviteCode: createInviteCode(),
            // Creates the membership together with the club
            memberships: { create: { userId: req.user!.id, role: "OWNER" } },
        },
    });

    res.status(201).json(club);
});

// POST /api/clubs/join — join a club with its invite code
clubsRouter.post("/join", async (req, res) => {
    const { code } = req.body ?? {};

    if (typeof code !== "string" || code.trim() === "") {
        res.status(400).json({ error: "Type the invite code first." });
        return;
    }

    const club = await prisma.club.findUnique({
        where: { inviteCode: cleanInviteCode(code) },
        select: {
            id: true,
            name: true,
            books: { where: { shelf: { not: "FINISHED" } }, orderBy: { addedAt: "asc" } },
        },
    });

    if (!club) {
        res.status(404).json({ error: "We couldn't find a club with this code." });
        return;
    }

    // skipDuplicates: if you're already a member, nothing is added and count is 0
    const { count } = await prisma.membership.createMany({
        data: { userId: req.user!.id, clubId: club.id },
        skipDuplicates: true,
    });

    if (count === 0) {
        res.status(409).json({ error: `You're already in ${club.name}.` });
        return;
    }

    // Put the club's books on the new member's shelves
    for (const { bookId, shelf } of club.books) {
        await addToMemberShelves([req.user!.id], bookId, shelf);
    }

    res.status(201).json({ id: club.id, name: club.name });
});

// GET /api/clubs/activity — new comments in all your clubs. It must come before "/:id",
// or "activity" would be read as a club's id
clubsRouter.get("/activity", async (req, res) => {
    res.json(await getActivity(req.user!.id));
});

// GET /api/clubs/:id — one club, only for its members
clubsRouter.get("/:id", async (req, res) => {
    const club = await prisma.club.findFirst({
        where: {
            id: req.params.id,
            memberships: { some: { userId: req.user!.id } },
        },
        select: {
            id: true,
            name: true,
            description: true,
            inviteCode: true,
            memberships: {
                orderBy: { joinedAt: "asc" },
                select: {
                    role: true,
                    user: { select: { id: true, name: true, image: true } },
                },
            },
        },
    });

    // The same answer if the club doesn't exist or you're not in it,
    // so nobody can find out which clubs exist
    if (!club) {
        res.status(404).json({ error: "We couldn't find this club, or you're not in it." });
        return;
    }

    res.json({
        id: club.id,
        name: club.name,
        description: club.description,
        inviteCode: club.inviteCode,
        members: club.memberships.map(({ role, user }) => ({ ...user, role })),
        // The soonest coming meeting, with its time and book, or null
        nextMeeting: (await getNextMeetings([club.id]))(club.id),
    });
});

// PATCH /api/clubs/:id — change the name and description (owner only)
clubsRouter.patch("/:id", async (req, res) => {
    const result = readClub(req.body);
    if ("error" in result) {
        res.status(400).json({ error: result.error });
        return;
    }

    // Only changes the club if you own it. count is 0 if you don't
    const { count } = await prisma.club.updateMany({
        where: {
            id: req.params.id,
            memberships: { some: { userId: req.user!.id, role: "OWNER" } },
        },
        data: result.club,
    });

    if (count === 0) {
        res.status(403).json({ error: "Only the owner can edit this club." });
        return;
    }

    res.json(result.club);
});

// DELETE /api/clubs/:id — delete the club for everyone (owner only)
clubsRouter.delete("/:id", async (req, res) => {
    const { count } = await prisma.club.deleteMany({
        where: {
            id: req.params.id,
            memberships: { some: { userId: req.user!.id, role: "OWNER" } },
        },
    });

    if (count === 0) {
        res.status(403).json({ error: "Only the owner can delete this club." });
        return;
    }

    res.status(204).end();
});

// DELETE /api/clubs/:id/members/me — leave a club
clubsRouter.delete("/:id/members/me", async (req, res) => {
    // Owners aren't included, because a club always needs an owner
    const { count } = await prisma.membership.deleteMany({
        where: { clubId: req.params.id, userId: req.user!.id, role: "MEMBER" },
    });

    if (count === 0) {
        res.status(400).json({ error: "You can't leave this club." });
        return;
    }

    // Maybe the members who stay have already finished some books
    await updateClubShelves({ clubId: req.params.id });

    res.status(204).end();
});