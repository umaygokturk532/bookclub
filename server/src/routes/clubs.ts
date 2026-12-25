import { Router } from "express";
import { createInviteCode } from "../lib/invite-code.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";

const MAX_NAME_LENGTH = 60;
const MAX_DESCRIPTION_LENGTH = 300;

export const clubsRouter = Router();

// Every club route needs a logged-in user
clubsRouter.use(requireAuth);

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
        },
    });

    res.json(
        clubs.map((club) => ({
            id: club.id,
            name: club.name,
            description: club.description,
            members: club.memberships.map((membership) => membership.user),
        }))
    );
});

// POST /api/clubs — create a club and become its owner
clubsRouter.post("/", async (req, res) => {
    const { name, description } = req.body ?? {};

    if (typeof name !== "string" || name.trim() === "") {
        res.status(400).json({ error: "Your club needs a name." });
        return;
    }
    if (name.trim().length > MAX_NAME_LENGTH) {
        res.status(400).json({ error: `The name can be up to ${MAX_NAME_LENGTH} characters.` });
        return;
    }
    if (description != null && typeof description !== "string") {
        res.status(400).json({ error: "The description must be text." });
        return;
    }
    if (description && description.trim().length > MAX_DESCRIPTION_LENGTH) {
        res.status(400).json({
            error: `The description can be up to ${MAX_DESCRIPTION_LENGTH} characters.`,
        });
        return;
    }

    const club = await prisma.club.create({
        data: {
            name: name.trim(),
            description: description?.trim() || null,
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

    // So "nhmj hh4h" works too
    const inviteCode = code.replace(/[\s-]/g, "").toUpperCase();

    const club = await prisma.club.findUnique({
        where: { inviteCode },
        select: { id: true, name: true },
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

    res.status(201).json(club);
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
    });
});