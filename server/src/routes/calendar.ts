import { Router } from "express";
import { markMeetingNoticesSeen } from "../lib/meeting-notices.js";
import { toMeeting, withDetails, person, type Person } from "../lib/meeting-view.js";
import { getKnownChaptersForBooks, type ReaderCopy } from "../lib/places.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";

// At most this much time at once: about two months
const MAX_RANGE_MS = 62 * 24 * 60 * 60 * 1000;

export const calendarRouter = Router();

// Every calendar route needs a logged-in user
calendarRouter.use(requireAuth);

// GET /api/meetings?from=...&to=...&clubId=... — the meetings of all your clubs in that time,
// soonest first, also ones that are over. With clubId only that club's, if you're a member.
// Only books on a club's shelves now. A few queries for everything, not one for each meeting
calendarRouter.get("/", async (req, res) => {
    const userId = req.user!.id;
    const from = new Date(String(req.query.from));
    const to = new Date(String(req.query.to));
    const clubId = typeof req.query.clubId === "string" ? req.query.clubId : null;

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) {
        res.status(400).json({ error: "Pick a start and an end for the calendar." });
        return;
    }
    if (to.getTime() - from.getTime() > MAX_RANGE_MS) {
        res.status(400).json({ error: "The calendar can show at most 62 days at once." });
        return;
    }

    // Your clubs, and if you're the owner. With clubId, only that one, and only if you're in it
    const memberships = await prisma.membership.findMany({
        where: { userId, ...(clubId ? { clubId } : {}) },
        select: { clubId: true, role: true },
    });
    if (clubId && memberships.length === 0) {
        res.status(404).json({ error: "We couldn't find this club, or you're not in it." });
        return;
    }
    const clubIds = memberships.map((m) => m.clubId);

    const [meetings, clubBooks, allMembers] = await Promise.all([
        prisma.meeting.findMany({
            where: { clubId: { in: clubIds }, startsAt: { gte: from, lt: to } },
            orderBy: { startsAt: "asc" },
            include: {
                ...withDetails(),
                club: { select: { id: true, name: true } },
                book: { select: { id: true, title: true, coverUrl: true } },
            },
        }),
        prisma.clubBook.findMany({ where: { clubId: { in: clubIds } }, select: { clubId: true, bookId: true } }),
        prisma.membership.findMany({
            where: { clubId: { in: clubIds } },
            orderBy: { joinedAt: "asc" },
            select: { clubId: true, user: person },
        }),
    ]);

    // Only books on the club's shelves now
    const onShelves = new Set(clubBooks.map((cb) => `${cb.clubId}/${cb.bookId}`));
    const shown = meetings.filter((m) => onShelves.has(`${m.clubId}/${m.bookId}`));

    // Your own copies and the known chapters of these books, for "read up to" in your own unit
    const bookIds = [...new Set(shown.map((m) => m.bookId))];
    const [copies, knownFor] = await Promise.all([
        prisma.userBook.findMany({
            where: { userId, bookId: { in: bookIds } },
            include: { book: { select: { pageCount: true } } },
        }),
        getKnownChaptersForBooks(bookIds),
    ]);

    const membersOf = (id: string): Person[] => allMembers.filter((m) => m.clubId === id).map((m) => m.user);
    const isOwnerOf = (id: string) => memberships.some((m) => m.clubId === id && m.role === "OWNER");

    res.json(
        shown.map((meeting) => ({
            ...toMeeting(
                meeting,
                userId,
                isOwnerOf(meeting.clubId),
                {
                    copy: (copies.find((c) => c.bookId === meeting.bookId) ?? null) as ReaderCopy | null,
                    knownOf: knownFor(meeting.bookId),
                },
                membersOf(meeting.clubId)
            ),
            club: meeting.club,
            book: meeting.book,
        }))
    );
});

// GET /api/meetings/polls?clubId=... — the open "find a time" polls of your clubs (or one club),
// only for books on the clubs' shelves. Only what the calendar's small rows need
calendarRouter.get("/polls", async (req, res) => {
    const userId = req.user!.id;
    const clubId = typeof req.query.clubId === "string" ? req.query.clubId : null;

    const memberships = await prisma.membership.findMany({
        where: { userId, ...(clubId ? { clubId } : {}) },
        select: { clubId: true },
    });
    const clubIds = memberships.map((m) => m.clubId);

    const [polls, clubBooks] = await Promise.all([
        prisma.meetingPoll.findMany({
            where: { clubId: { in: clubIds } },
            orderBy: { createdAt: "asc" },
            include: {
                club: { select: { id: true, name: true } },
                book: { select: { id: true, title: true, coverUrl: true } },
                replies: { where: { userId }, select: { userId: true } },
            },
        }),
        prisma.clubBook.findMany({ where: { clubId: { in: clubIds } }, select: { clubId: true, bookId: true } }),
    ]);
    const onShelves = new Set(clubBooks.map((cb) => `${cb.clubId}/${cb.bookId}`));

    res.json(
        polls
            .filter((p) => onShelves.has(`${p.clubId}/${p.bookId}`))
            .map((p) => ({ id: p.id, club: p.club, book: p.book, youAnswered: p.replies.length > 0 }))
    );
});

// PUT /api/meetings/:meetingId/notices/seen — opening a meeting in the calendar marks its
// alerts as seen. Only your own
calendarRouter.put("/:meetingId/notices/seen", async (req, res) => {
    await markMeetingNoticesSeen(req.user!.id, req.params.meetingId);
    res.status(204).end();
});
