import { Router, type Request, type Response } from "express";
import type { Prisma } from "../generated/prisma/client.js";
import {
    clearAnswerNotice,
    clearMeetingNotices,
    clearSuggestionNotice,
    getUnseenNoticeIds,
    markNoticesSeen,
    notify,
} from "../lib/meeting-notices.js";
import { getOverBefore } from "../lib/meetings.js";
import {
    describeForReader,
    getDistanceForReader,
    getReaderContext,
    readPlace,
    type ReaderCopy,
} from "../lib/places.js";
import { prisma } from "../lib/prisma.js";

const MAX_LOCATION_LENGTH = 200;
// A meeting can be planned at most 2 years ahead
const MAX_AHEAD_MS = 2 * 365 * 24 * 60 * 60 * 1000;
// Each person can have at most this many open suggestions for one meeting
const MAX_SUGGESTIONS = 3;

// club-books.ts uses this router after its member check, so everyone here is in the club
export const meetingsRouter = Router();

// Never send emails to other members
const person = { select: { id: true, name: true, image: true } } as const;

// A meeting with its answers and its suggestions. Suggestions in the past aren't loaded
function withDetails() {
    return {
        answers: { include: { user: person } },
        suggestions: {
            where: { startsAt: { gt: new Date() } },
            orderBy: { startsAt: "asc" },
            include: { createdBy: person, votes: { include: { user: person } } },
        },
    } satisfies Prisma.MeetingInclude;
}
type MeetingWithDetails = Prisma.MeetingGetPayload<{ include: ReturnType<typeof withDetails> }>;
type ReaderContext = Awaited<ReturnType<typeof getReaderContext>>;
type Person = { id: string; name: string; image: string | null };

// The club's current members. Only they count: someone who left isn't shown any more
async function getMembers(clubId: string): Promise<Person[]> {
    const memberships = await prisma.membership.findMany({
        where: { clubId },
        orderBy: { joinedAt: "asc" },
        select: { user: person },
    });
    return memberships.map((m) => m.user);
}

// Everyone can when every current member said yes, and the club has at least 2 members
function isEveryone(members: Person[], yes: Person[]) {
    return members.length >= 2 && members.every((m) => yes.some((p) => p.id === m.id));
}

// What we send for a meeting: who's going, who can't and who hasn't answered, your own answer,
// if you can change it, "read up to" in your own unit, and the other times people suggested
function toMeeting(
    meeting: MeetingWithDetails,
    yourId: string,
    isOwner: boolean,
    context: ReaderContext,
    members: Person[]
) {
    const isMember = (id: string) => members.some((m) => m.id === id);
    const answers = meeting.answers.filter((a) => isMember(a.userId));
    const going = answers.filter((a) => a.answer === "GOING").map((a) => a.user);
    const cant = answers.filter((a) => a.answer === "CANT").map((a) => a.user);
    // The person who made it, or the club's owner
    const canEdit = meeting.createdById === yourId || isOwner;

    const { placeUnit, placeNumber, placeTotal, placePercent } = meeting;
    const place =
        placeUnit && placeNumber !== null && placeTotal !== null
            ? { unit: placeUnit, number: placeNumber, total: placeTotal, percent: placePercent }
            : null;
    const copy = context.copy as ReaderCopy | null;
    const known = place && {
        forPlace: context.knownOf(place.total),
        forReader: context.knownOf(copy?.totalChapters ?? null),
    };

    return {
        id: meeting.id,
        startsAt: meeting.startsAt,
        location: meeting.location,
        // As it was written, for editing
        place,
        readerPlace: place && known ? describeForReader(place, copy, known.forPlace, known.forReader) : null,
        distance: place && known ? getDistanceForReader(place, copy, known.forPlace, known.forReader) : null,
        going,
        cant,
        noAnswer: members.filter((m) => !answers.some((a) => a.userId === m.id)),
        everyoneGoing: isEveryone(members, going),
        yourAnswer: answers.find((a) => a.userId === yourId)?.answer ?? null,
        canEdit,
        suggestions: meeting.suggestions.map((s) => {
            const votes = s.votes.filter((v) => isMember(v.userId));
            const works = votes.filter((v) => v.answer === "GOING").map((v) => v.user);
            return {
                id: s.id,
                startsAt: s.startsAt,
                by: s.createdBy,
                works,
                doesnt: votes.filter((v) => v.answer === "CANT").map((v) => v.user),
                yourVote: votes.find((v) => v.userId === yourId)?.answer ?? null,
                // The person who suggested it, the planner and the club's owner
                canRemove: s.createdById === yourId || canEdit,
                everyoneWorks: isEveryone(members, works),
            };
        }),
    };
}

// Checks the date and time. Gives back an error, or the date
function readStartsAt(value: unknown) {
    const startsAt = new Date(typeof value === "string" ? value : NaN);
    if (Number.isNaN(startsAt.getTime())) return { error: "Pick a date and a time." };
    if (startsAt.getTime() <= Date.now()) return { error: "Pick a time in the future." };
    if (startsAt.getTime() > Date.now() + MAX_AHEAD_MS) return { error: "Pick a date within the next 2 years." };
    return { startsAt };
}

// Checks the place or link. Empty is fine. Gives back an error, or the trimmed text (or null)
function readLocation(value: unknown) {
    if (value == null || value === "") return { location: null };
    if (typeof value !== "string") return { error: "The place must be text." };
    if (value.trim().length > MAX_LOCATION_LENGTH) {
        return { error: `Keep the place to ${MAX_LOCATION_LENGTH} characters or less.` };
    }
    return { location: value.trim() || null };
}

// The book must be on the club's shelves
function findClubBook(clubId: string, bookId: string) {
    return prisma.clubBook.findUnique({ where: { clubId_bookId: { clubId, bookId } } });
}

// A coming meeting, but only if it belongs to this club and this book
function findMeeting(id: string, clubId: string, bookId: string) {
    return prisma.meeting.findFirst({
        where: { id, clubId, bookId, startsAt: { gt: getOverBefore() } },
        include: withDetails(),
    });
}

// The meeting from the address, or a 404. Gives back null after sending the 404
async function getMeetingOr404(req: Request, res: Response) {
    const { id, bookId, meetingId } = req.params as Record<string, string>;
    const meeting = await findMeeting(meetingId, id, bookId);
    if (!meeting) res.status(404).json({ error: "We couldn't find this meeting, or it's over." });
    return meeting;
}

// The person who planned it, or the club's owner
function canEdit(req: Request, res: Response, meeting: { createdById: string | null }) {
    return meeting.createdById === req.user!.id || res.locals.role === "OWNER";
}

// Sends one meeting as the reader sees it
async function sendMeeting(req: Request, res: Response, meetingId: string, status = 200) {
    const meeting = await prisma.meeting.findUnique({ where: { id: meetingId }, include: withDetails() });
    const context = await getReaderContext(req.user!.id, req.params.bookId as string);
    const members = await getMembers(req.params.id as string);
    res.status(status).json(toMeeting(meeting!, req.user!.id, res.locals.role === "OWNER", context, members));
}

// GET .../meetings/notices — the ids of your unseen meeting alerts for this book, so the page
// can mark exactly those as seen once the meetings are on the screen
meetingsRouter.get("/:id/books/:bookId/meetings/notices", async (req, res) => {
    res.json({ ids: await getUnseenNoticeIds(req.user!.id, req.params.id, req.params.bookId) });
});

// PUT .../meetings/notices/seen — mark those alerts as seen
meetingsRouter.put("/:id/books/:bookId/meetings/notices/seen", async (req, res) => {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) {
        res.status(400).json({ error: "Send the alerts you saw." });
        return;
    }
    await markNoticesSeen(req.user!.id, ids);
    res.status(204).end();
});

// GET /api/clubs/:id/books/:bookId/meetings — the coming meetings, soonest first
meetingsRouter.get("/:id/books/:bookId/meetings", async (req, res) => {
    const { id, bookId } = req.params;
    const meetings = await prisma.meeting.findMany({
        where: { clubId: id, bookId, startsAt: { gt: getOverBefore() } },
        orderBy: { startsAt: "asc" },
        include: withDetails(),
    });
    const context = await getReaderContext(req.user!.id, bookId);
    const members = await getMembers(id);
    res.json(meetings.map((m) => toMeeting(m, req.user!.id, res.locals.role === "OWNER", context, members)));
});

// POST .../meetings — any member can plan one
meetingsRouter.post("/:id/books/:bookId/meetings", async (req, res) => {
    const { id, bookId } = req.params;

    if (!(await findClubBook(id, bookId))) {
        res.status(404).json({ error: "Your club doesn't have this book." });
        return;
    }

    const time = readStartsAt(req.body?.startsAt);
    if ("error" in time) {
        res.status(400).json({ error: time.error });
        return;
    }
    const where = readLocation(req.body?.location);
    if ("error" in where) {
        res.status(400).json({ error: where.error });
        return;
    }
    const readUpTo = readPlace(req.body?.place);
    if ("error" in readUpTo) {
        res.status(400).json({ error: readUpTo.error });
        return;
    }

    const { place } = readUpTo;
    const meeting = await prisma.meeting.create({
        data: {
            startsAt: time.startsAt,
            location: where.location,
            placeUnit: place?.unit ?? null,
            placeNumber: place?.number ?? null,
            placeTotal: place?.total ?? null,
            placePercent: place?.percent ?? null,
            clubId: id,
            bookId,
            createdById: req.user!.id,
        },
    });

    await notify("PLANNED", req.user!.id, meeting);
    await sendMeeting(req, res, meeting.id, 201);
});

// PATCH .../meetings/:meetingId — the person who made it or the club's owner.
// A new date or time clears all answers and suggestions, because people may not be free any more
meetingsRouter.patch("/:id/books/:bookId/meetings/:meetingId", async (req, res) => {
    const meeting = await getMeetingOr404(req, res);
    if (!meeting) return;
    if (!canEdit(req, res, meeting)) {
        res.status(403).json({ error: "Only the person who planned it or the club's owner can change it." });
        return;
    }

    // The same time as before is fine, also when it has already started
    const sameTime = new Date(req.body?.startsAt).getTime() === meeting.startsAt.getTime();
    const time = sameTime ? { startsAt: meeting.startsAt } : readStartsAt(req.body?.startsAt);
    if ("error" in time) {
        res.status(400).json({ error: time.error });
        return;
    }
    const where = readLocation(req.body?.location);
    if ("error" in where) {
        res.status(400).json({ error: where.error });
        return;
    }
    const readUpTo = readPlace(req.body?.place);
    if ("error" in readUpTo) {
        res.status(400).json({ error: readUpTo.error });
        return;
    }

    const { place } = readUpTo;
    const saved = await prisma.meeting.update({
        where: { id: meeting.id },
        data: {
            startsAt: time.startsAt,
            location: where.location,
            placeUnit: place?.unit ?? null,
            placeNumber: place?.number ?? null,
            placeTotal: place?.total ?? null,
            placePercent: place?.percent ?? null,
        },
    });
    if (!sameTime) {
        await prisma.meetingAnswer.deleteMany({ where: { meetingId: meeting.id } });
        await prisma.meetingSuggestion.deleteMany({ where: { meetingId: meeting.id } });
        await notify("MOVED", req.user!.id, saved);
    }

    await sendMeeting(req, res, meeting.id);
});

// DELETE .../meetings/:meetingId — cancel it. The person who made it or the club's owner
meetingsRouter.delete("/:id/books/:bookId/meetings/:meetingId", async (req, res) => {
    const meeting = await getMeetingOr404(req, res);
    if (!meeting) return;
    if (!canEdit(req, res, meeting)) {
        res.status(403).json({ error: "Only the person who planned it or the club's owner can cancel it." });
        return;
    }

    // Only "cancelled" is left for people to see. That alert stays after the meeting is gone
    await clearMeetingNotices(meeting.id);
    await notify("CANCELLED", req.user!.id, meeting);
    // The answers and suggestions go with it (onDelete: Cascade)
    await prisma.meeting.delete({ where: { id: meeting.id } });
    res.status(204).end();
});

// PUT .../meetings/:meetingId/answer — your own answer: GOING or CANT
meetingsRouter.put("/:id/books/:bookId/meetings/:meetingId/answer", async (req, res) => {
    const { answer } = req.body ?? {};
    if (answer !== "GOING" && answer !== "CANT") {
        res.status(400).json({ error: "Answer Going or Can't." });
        return;
    }
    const meeting = await getMeetingOr404(req, res);
    if (!meeting) return;

    const userId = req.user!.id;
    await prisma.meetingAnswer.upsert({
        where: { meetingId_userId: { meetingId: meeting.id, userId } },
        create: { meetingId: meeting.id, userId, answer },
        update: { answer },
    });
    // Replaces your earlier unseen answer alert to the planner
    await notify(answer, userId, meeting);
    await sendMeeting(req, res, meeting.id);
});

// DELETE .../meetings/:meetingId/answer — take your answer back
meetingsRouter.delete("/:id/books/:bookId/meetings/:meetingId/answer", async (req, res) => {
    const meeting = await getMeetingOr404(req, res);
    if (!meeting) return;

    // deleteMany: taking back an answer you didn't give changes nothing
    await prisma.meetingAnswer.deleteMany({ where: { meetingId: meeting.id, userId: req.user!.id } });
    await clearAnswerNotice(req.user!.id, meeting.id);
    await sendMeeting(req, res, meeting.id);
});

// POST .../meetings/:meetingId/suggestions — suggest another time. Your own suggestion starts
// with your "Works for me"
meetingsRouter.post("/:id/books/:bookId/meetings/:meetingId/suggestions", async (req, res) => {
    const meeting = await getMeetingOr404(req, res);
    if (!meeting) return;

    const time = readStartsAt(req.body?.startsAt);
    if ("error" in time) {
        res.status(400).json({ error: time.error });
        return;
    }
    if (time.startsAt.getTime() === meeting.startsAt.getTime()) {
        res.status(400).json({ error: "That's already the meeting's time. Pick another one." });
        return;
    }
    if (meeting.suggestions.some((s) => s.startsAt.getTime() === time.startsAt.getTime())) {
        res.status(409).json({ error: "Someone already suggested that time. You can say it works for you." });
        return;
    }

    const userId = req.user!.id;
    const yours = meeting.suggestions.filter((s) => s.createdById === userId).length;
    if (yours >= MAX_SUGGESTIONS) {
        res.status(400).json({ error: `You can suggest up to ${MAX_SUGGESTIONS} times for one meeting.` });
        return;
    }

    // skipDuplicates: if someone suggested the same time at the same moment, nothing breaks
    const { count } = await prisma.meetingSuggestion.createMany({
        data: { meetingId: meeting.id, startsAt: time.startsAt, createdById: userId },
        skipDuplicates: true,
    });
    if (count === 0) {
        res.status(409).json({ error: "Someone already suggested that time. You can say it works for you." });
        return;
    }
    const suggestion = await prisma.meetingSuggestion.findUniqueOrThrow({
        where: { meetingId_startsAt: { meetingId: meeting.id, startsAt: time.startsAt } },
    });
    await prisma.meetingSuggestionVote.create({ data: { suggestionId: suggestion.id, userId, answer: "GOING" } });

    await notify("SUGGESTED", userId, meeting, time.startsAt);
    await sendMeeting(req, res, meeting.id, 201);
});

// The suggestion from the address, if it belongs to the meeting and isn't in the past
async function getSuggestionOr404(req: Request, res: Response) {
    const meeting = await getMeetingOr404(req, res);
    if (!meeting) return null;
    const suggestion = meeting.suggestions.find((s) => s.id === req.params.suggestionId);
    if (!suggestion) {
        res.status(404).json({ error: "We couldn't find this suggestion." });
        return null;
    }
    return { meeting, suggestion };
}

// DELETE .../suggestions/:suggestionId — the person who suggested it, the planner or the owner
meetingsRouter.delete("/:id/books/:bookId/meetings/:meetingId/suggestions/:suggestionId", async (req, res) => {
    const found = await getSuggestionOr404(req, res);
    if (!found) return;
    const { meeting, suggestion } = found;

    if (suggestion.createdById !== req.user!.id && !canEdit(req, res, meeting)) {
        res.status(403).json({ error: "Only the person who suggested it, the planner or the owner can remove it." });
        return;
    }

    await prisma.meetingSuggestion.delete({ where: { id: suggestion.id } });
    await clearSuggestionNotice(suggestion.createdById, meeting.id, suggestion.startsAt);
    await sendMeeting(req, res, meeting.id);
});

// PUT and DELETE .../suggestions/:suggestionId/vote — "Works for me" (GOING) or
// "Doesn't work" (CANT), or take it back
meetingsRouter.put("/:id/books/:bookId/meetings/:meetingId/suggestions/:suggestionId/vote", async (req, res) => {
    const { answer } = req.body ?? {};
    if (answer !== "GOING" && answer !== "CANT") {
        res.status(400).json({ error: "Say if it works for you or not." });
        return;
    }
    const found = await getSuggestionOr404(req, res);
    if (!found) return;

    const userId = req.user!.id;
    await prisma.meetingSuggestionVote.upsert({
        where: { suggestionId_userId: { suggestionId: found.suggestion.id, userId } },
        create: { suggestionId: found.suggestion.id, userId, answer },
        update: { answer },
    });
    await sendMeeting(req, res, found.meeting.id);
});

meetingsRouter.delete("/:id/books/:bookId/meetings/:meetingId/suggestions/:suggestionId/vote", async (req, res) => {
    const found = await getSuggestionOr404(req, res);
    if (!found) return;

    await prisma.meetingSuggestionVote.deleteMany({
        where: { suggestionId: found.suggestion.id, userId: req.user!.id },
    });
    await sendMeeting(req, res, found.meeting.id);
});

// POST .../suggestions/:suggestionId/use — the planner or the owner moves the meeting to this
// time. "Works for me" becomes Going, "Doesn't work" becomes Can't, everyone else has no answer,
// and all suggestions are gone. All in one transaction, so it never half happens
meetingsRouter.post("/:id/books/:bookId/meetings/:meetingId/suggestions/:suggestionId/use", async (req, res) => {
    const found = await getSuggestionOr404(req, res);
    if (!found) return;
    const { meeting, suggestion } = found;

    if (!canEdit(req, res, meeting)) {
        res.status(403).json({ error: "Only the person who planned it or the club's owner can move it." });
        return;
    }

    const moved = await prisma.$transaction(async (tx) => {
        const saved = await tx.meeting.update({
            where: { id: meeting.id },
            data: { startsAt: suggestion.startsAt },
        });
        await tx.meetingAnswer.deleteMany({ where: { meetingId: meeting.id } });
        await tx.meetingAnswer.createMany({
            data: suggestion.votes.map((v) => ({ meetingId: meeting.id, userId: v.userId, answer: v.answer })),
        });
        await tx.meetingSuggestion.deleteMany({ where: { meetingId: meeting.id } });
        return saved;
    });

    // Only MOVED, no alerts for the answers that came with it
    await notify("MOVED", req.user!.id, moved);
    await sendMeeting(req, res, meeting.id);
});
