import { Router, type Request, type Response } from "express";
import { readLocation, readStartsAt } from "../lib/meeting-input.js";
import { notify } from "../lib/meeting-notices.js";
import { getMembers, toMeeting, withDetails } from "../lib/meeting-view.js";
import { getReaderContext, readPlace } from "../lib/places.js";
import { toPoll, withPollDetails, worksForEveryone } from "../lib/poll-view.js";
import { prisma } from "../lib/prisma.js";

// A poll has at least 2 and at most 15 times, and only up to about 3 months ahead
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 15;
const MAX_AHEAD_MS = 100 * 24 * 60 * 60 * 1000;

// club-books.ts uses this router after its member check, so everyone here is in the club
export const pollsRouter = Router();

// The poll of this club's book, or null. Only times still coming are loaded
function findPoll(clubId: string, bookId: string) {
    return prisma.meetingPoll.findUnique({
        where: { clubId_bookId: { clubId, bookId } },
        include: withPollDetails(),
    });
}

// Sends the poll as the reader sees it, or null when there's none
async function sendPoll(req: Request, res: Response, status = 200) {
    const { id, bookId } = req.params as Record<string, string>;
    const poll = await findPoll(id, bookId);
    if (!poll) {
        res.status(status).json(null);
        return;
    }
    const [members, context] = await Promise.all([getMembers(id), getReaderContext(req.user!.id, bookId)]);
    res.status(status).json(toPoll(poll, req.user!.id, res.locals.role === "OWNER", members, context));
}

// The person who planned it, or the club's owner
function canEdit(req: Request, res: Response, poll: { createdById: string | null }) {
    return poll.createdById === req.user!.id || res.locals.role === "OWNER";
}

// Checks the times, the place and "read up to". Gives back an error, or what to save
function readPollInput(body: any) {
    const raw = body?.startsAts;
    if (!Array.isArray(raw)) return { error: "Pick some days and times." };

    const times: Date[] = [];
    for (const value of raw) {
        const time = readStartsAt(value);
        if ("error" in time) return { error: time.error };
        if (time.startsAt.getTime() > Date.now() + MAX_AHEAD_MS) return { error: "Pick days within the next 3 months." };
        // The same time twice counts once
        if (!times.some((t) => t.getTime() === time.startsAt.getTime())) times.push(time.startsAt);
    }
    if (times.length < MIN_OPTIONS) return { error: `Pick at least ${MIN_OPTIONS} times to choose from.` };
    if (times.length > MAX_OPTIONS) return { error: `That's a lot of times. Pick at most ${MAX_OPTIONS}.` };

    const where = readLocation(body?.location);
    if ("error" in where) return { error: where.error };
    const readUpTo = readPlace(body?.place);
    if ("error" in readUpTo) return { error: readUpTo.error };

    const { place } = readUpTo;
    return {
        times,
        data: {
            location: where.location,
            placeUnit: place?.unit ?? null,
            placeNumber: place?.number ?? null,
            placeTotal: place?.total ?? null,
            placePercent: place?.percent ?? null,
        },
    };
}

// GET /api/clubs/:id/books/:bookId/poll — the open poll for this book, or null
pollsRouter.get("/:id/books/:bookId/poll", (req, res) => sendPoll(req, res));

// POST .../poll — start finding a time. At most one for each book in a club. The person who
// starts it begins with "Works" on all times
pollsRouter.post("/:id/books/:bookId/poll", async (req, res) => {
    const { id, bookId } = req.params;
    const userId = req.user!.id;

    const clubBook = await prisma.clubBook.findUnique({ where: { clubId_bookId: { clubId: id, bookId } } });
    if (!clubBook) {
        res.status(404).json({ error: "Your club doesn't have this book." });
        return;
    }
    if (await prisma.meetingPoll.findUnique({ where: { clubId_bookId: { clubId: id, bookId } } })) {
        res.status(409).json({ error: "Your club is already finding a time for this book. Open that one instead." });
        return;
    }

    const input = readPollInput(req.body);
    if ("error" in input) {
        res.status(400).json({ error: input.error });
        return;
    }

    try {
        await prisma.$transaction(async (tx) => {
            const poll = await tx.meetingPoll.create({
                data: { ...input.data, clubId: id, bookId, createdById: userId },
            });
            for (const startsAt of input.times) {
                await tx.meetingPollOption.create({
                    data: { pollId: poll.id, startsAt, votes: { create: { userId, answer: "WORKS" } } },
                });
            }
            await tx.meetingPollReply.create({ data: { pollId: poll.id, userId } });
        });
    } catch {
        // Someone else started one at the same moment: the unique rule stopped this one
        res.status(409).json({ error: "Your club is already finding a time for this book. Open that one instead." });
        return;
    }

    await sendPoll(req, res, 201);
});

// PATCH .../poll — the planner or the owner changes the days and times, the place or
// "read up to". Times that stay keep their marks. If a time is added, everyone is asked
// to answer again, but their marks stay
pollsRouter.patch("/:id/books/:bookId/poll", async (req, res) => {
    const { id, bookId } = req.params;
    const poll = await prisma.meetingPoll.findUnique({
        where: { clubId_bookId: { clubId: id, bookId } },
        include: { options: true },
    });
    if (!poll) {
        res.status(404).json({ error: "We couldn't find this poll. Maybe the meeting was already set." });
        return;
    }
    if (!canEdit(req, res, poll)) {
        res.status(403).json({ error: "Only the person who started it or the club's owner can change it." });
        return;
    }

    const input = readPollInput(req.body);
    if ("error" in input) {
        res.status(400).json({ error: input.error });
        return;
    }

    const isKept = (t: Date) => input.times.some((n) => n.getTime() === t.getTime());
    const isOld = (t: Date) => poll.options.some((o) => o.startsAt.getTime() === t.getTime());
    const added = input.times.filter((t) => !isOld(t));

    await prisma.$transaction(async (tx) => {
        await tx.meetingPoll.update({ where: { id: poll.id }, data: input.data });
        await tx.meetingPollOption.deleteMany({
            where: { id: { in: poll.options.filter((o) => !isKept(o.startsAt)).map((o) => o.id) } },
        });
        await tx.meetingPollOption.createMany({ data: added.map((startsAt) => ({ pollId: poll.id, startsAt })) });
        if (added.length > 0) await tx.meetingPollReply.deleteMany({ where: { pollId: poll.id } });
    });

    await sendPoll(req, res);
});

// DELETE .../poll — the planner or the owner stops it
pollsRouter.delete("/:id/books/:bookId/poll", async (req, res) => {
    const { id, bookId } = req.params;
    const poll = await prisma.meetingPoll.findUnique({ where: { clubId_bookId: { clubId: id, bookId } } });
    if (!poll) {
        res.status(404).json({ error: "We couldn't find this poll." });
        return;
    }
    if (!canEdit(req, res, poll)) {
        res.status(403).json({ error: "Only the person who started it or the club's owner can stop it." });
        return;
    }
    await prisma.meetingPoll.delete({ where: { id: poll.id } });
    res.status(204).end();
});

// PUT .../poll/answers — all your marks at once: [{ optionId, answer: WORKS or IF_NEEDED }].
// Times you leave out don't work for you. It also counts as your answer when nothing works
pollsRouter.put("/:id/books/:bookId/poll/answers", async (req, res) => {
    const { id, bookId } = req.params;
    const userId = req.user!.id;
    const votes = req.body?.votes;

    const poll = await findPoll(id, bookId);
    if (!poll) {
        res.status(404).json({ error: "We couldn't find this poll. Maybe the meeting was already set." });
        return;
    }
    const valid =
        Array.isArray(votes) &&
        votes.every(
            (v) =>
                (v?.answer === "WORKS" || v?.answer === "IF_NEEDED") &&
                poll.options.some((o) => o.id === v?.optionId)
        );
    if (!valid) {
        res.status(400).json({ error: "Some of these times aren't in the poll any more. Please try again." });
        return;
    }

    await prisma.$transaction(async (tx) => {
        await tx.meetingPollVote.deleteMany({ where: { userId, option: { pollId: poll.id } } });
        await tx.meetingPollVote.createMany({
            data: votes.map((v: { optionId: string; answer: "WORKS" | "IF_NEEDED" }) => ({
                optionId: v.optionId,
                userId,
                answer: v.answer,
            })),
        });
        await tx.meetingPollReply.upsert({
            where: { pollId_userId: { pollId: poll.id, userId } },
            create: { pollId: poll.id, userId },
            update: {},
        });
    });

    await sendPoll(req, res);
});

// POST .../poll/options/:optionId/set — make this time a normal meeting. The planner and the
// owner can always do it, everyone else only for a time that works for every member. All in one
// transaction: Works and If needed become Going, people who answered without marking this time
// become Can't, the others have no answer, and the poll is deleted. Only one meeting is ever made
pollsRouter.post("/:id/books/:bookId/poll/options/:optionId/set", async (req, res) => {
    const { id, bookId, optionId } = req.params;
    const poll = await findPoll(id, bookId);
    const option = poll?.options.find((o) => o.id === optionId);
    if (!poll || !option) {
        res.status(404).json({ error: "This time isn't in the poll any more. Maybe the meeting was already set." });
        return;
    }

    const members = await getMembers(id);
    if (!canEdit(req, res, poll) && !worksForEveryone(option, members)) {
        res.status(403).json({ error: "Only the person who started it or the club's owner can set this time." });
        return;
    }

    const isMember = (userId: string) => members.some((m) => m.id === userId);
    const canCome = option.votes.filter((v) => isMember(v.userId)).map((v) => v.userId);
    const cant = poll.replies.map((r) => r.userId).filter((u) => isMember(u) && !canCome.includes(u));

    let meetingId: string;
    try {
        meetingId = await prisma.$transaction(async (tx) => {
            // First delete the poll: if someone else set a time at the same moment, there's
            // nothing left to delete and we stop, so only one meeting is made
            const { count } = await tx.meetingPoll.deleteMany({ where: { id: poll.id } });
            if (count === 0) throw new Error("already set");

            const meeting = await tx.meeting.create({
                data: {
                    startsAt: option.startsAt,
                    location: poll.location,
                    placeUnit: poll.placeUnit,
                    placeNumber: poll.placeNumber,
                    placeTotal: poll.placeTotal,
                    placePercent: poll.placePercent,
                    clubId: id,
                    bookId,
                    // The planner of the poll is the planner of the meeting
                    createdById: poll.createdById,
                },
            });
            await tx.meetingAnswer.createMany({
                data: [
                    ...canCome.map((userId) => ({ meetingId: meeting.id, userId, answer: "GOING" as const })),
                    ...cant.map((userId) => ({ meetingId: meeting.id, userId, answer: "CANT" as const })),
                ],
            });
            return meeting.id;
        });
    } catch {
        res.status(409).json({ error: "Someone already set the meeting. Here's the one that was set." });
        return;
    }

    const meeting = await prisma.meeting.findUniqueOrThrow({ where: { id: meetingId }, include: withDetails() });
    // Everyone else gets the normal "planned" alert
    await notify("PLANNED", req.user!.id, meeting);

    const context = await getReaderContext(req.user!.id, bookId);
    res.status(201).json(toMeeting(meeting, req.user!.id, res.locals.role === "OWNER", context, members));
});
