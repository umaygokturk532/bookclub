import { Router, type Request, type Response } from "express";
import type { Prisma } from "../generated/prisma/client.js";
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

// club-books.ts uses this router after its member check, so everyone here is in the club
export const meetingsRouter = Router();

// Never send emails to other members
const person = { select: { id: true, name: true, image: true } } as const;
const withAnswers = { answers: { include: { user: person } } } satisfies Prisma.MeetingInclude;
type MeetingWithAnswers = Prisma.MeetingGetPayload<{ include: typeof withAnswers }>;
type ReaderContext = Awaited<ReturnType<typeof getReaderContext>>;

// What we send for a meeting: who's going and who can't, your own answer, if you can change it,
// and "read up to" in your own unit, with how far you still have to go
function toMeeting(meeting: MeetingWithAnswers, yourId: string, isOwner: boolean, context: ReaderContext) {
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
        going: meeting.answers.filter((a) => a.answer === "GOING").map((a) => a.user),
        cant: meeting.answers.filter((a) => a.answer === "CANT").map((a) => a.user),
        yourAnswer: meeting.answers.find((a) => a.userId === yourId)?.answer ?? null,
        // The person who made it, or the club's owner
        canEdit: meeting.createdById === yourId || isOwner,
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
        include: withAnswers,
    });
}

// Sends one meeting as the reader sees it
async function sendMeeting(req: Request, res: Response, meetingId: string, status = 200) {
    const meeting = await prisma.meeting.findUnique({ where: { id: meetingId }, include: withAnswers });
    const context = await getReaderContext(req.user!.id, req.params.bookId as string);
    res.status(status).json(toMeeting(meeting!, req.user!.id, res.locals.role === "OWNER", context));
}

// GET /api/clubs/:id/books/:bookId/meetings — the coming meetings, soonest first
meetingsRouter.get("/:id/books/:bookId/meetings", async (req, res) => {
    const { id, bookId } = req.params;
    const meetings = await prisma.meeting.findMany({
        where: { clubId: id, bookId, startsAt: { gt: getOverBefore() } },
        orderBy: { startsAt: "asc" },
        include: withAnswers,
    });
    const context = await getReaderContext(req.user!.id, bookId);
    res.json(meetings.map((m) => toMeeting(m, req.user!.id, res.locals.role === "OWNER", context)));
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

    await sendMeeting(req, res, meeting.id, 201);
});

// PATCH .../meetings/:meetingId — the person who made it or the club's owner.
// A new date or time clears all answers, because people may not be free any more
meetingsRouter.patch("/:id/books/:bookId/meetings/:meetingId", async (req, res) => {
    const { id, bookId, meetingId } = req.params;
    const meeting = await findMeeting(meetingId, id, bookId);

    if (!meeting) {
        res.status(404).json({ error: "We couldn't find this meeting, or it's over." });
        return;
    }
    if (meeting.createdById !== req.user!.id && res.locals.role !== "OWNER") {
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
    await prisma.meeting.update({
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
    if (!sameTime) await prisma.meetingAnswer.deleteMany({ where: { meetingId: meeting.id } });

    await sendMeeting(req, res, meeting.id);
});

// DELETE .../meetings/:meetingId — cancel it. The person who made it or the club's owner
meetingsRouter.delete("/:id/books/:bookId/meetings/:meetingId", async (req, res) => {
    const { id, bookId, meetingId } = req.params;
    const meeting = await findMeeting(meetingId, id, bookId);

    if (!meeting) {
        res.status(404).json({ error: "We couldn't find this meeting, or it's over." });
        return;
    }
    if (meeting.createdById !== req.user!.id && res.locals.role !== "OWNER") {
        res.status(403).json({ error: "Only the person who planned it or the club's owner can cancel it." });
        return;
    }

    // The answers go with it (onDelete: Cascade)
    await prisma.meeting.delete({ where: { id: meeting.id } });
    res.status(204).end();
});

// PUT .../meetings/:meetingId/answer — your own answer: GOING or CANT
meetingsRouter.put("/:id/books/:bookId/meetings/:meetingId/answer", async (req, res) => {
    const { id, bookId, meetingId } = req.params;
    const { answer } = req.body ?? {};

    if (answer !== "GOING" && answer !== "CANT") {
        res.status(400).json({ error: "Answer Going or Can't." });
        return;
    }
    if (!(await findMeeting(meetingId, id, bookId))) {
        res.status(404).json({ error: "We couldn't find this meeting, or it's over." });
        return;
    }

    const userId = req.user!.id;
    await prisma.meetingAnswer.upsert({
        where: { meetingId_userId: { meetingId, userId } },
        create: { meetingId, userId, answer },
        update: { answer },
    });
    await sendMeeting(req, res, meetingId);
});

// DELETE .../meetings/:meetingId/answer — take your answer back
meetingsRouter.delete("/:id/books/:bookId/meetings/:meetingId/answer", async (req, res) => {
    const { id, bookId, meetingId } = req.params;

    if (!(await findMeeting(meetingId, id, bookId))) {
        res.status(404).json({ error: "We couldn't find this meeting, or it's over." });
        return;
    }

    // deleteMany: taking back an answer you didn't give changes nothing
    await prisma.meetingAnswer.deleteMany({ where: { meetingId, userId: req.user!.id } });
    await sendMeeting(req, res, meetingId);
});
