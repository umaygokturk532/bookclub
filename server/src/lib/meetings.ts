import { prisma } from "./prisma.js";

// A meeting is over 3 hours after it starts. Then it's not shown any more, but stays in the database
export const MEETING_LENGTH_MS = 3 * 60 * 60 * 1000;

// The time before which meetings are over
export function getOverBefore() {
    return new Date(Date.now() - MEETING_LENGTH_MS);
}

// The soonest coming meeting of each club, only for books on its shelves now.
// Two queries for all clubs together, not one for each club.
// Gives back a function: the next meeting of one club, or null
export async function getNextMeetings(clubIds: string[]) {
    const [meetings, clubBooks] = await Promise.all([
        prisma.meeting.findMany({
            where: { clubId: { in: clubIds }, startsAt: { gt: getOverBefore() } },
            orderBy: { startsAt: "asc" },
            select: { clubId: true, startsAt: true, book: { select: { id: true, title: true } } },
        }),
        prisma.clubBook.findMany({
            where: { clubId: { in: clubIds } },
            select: { clubId: true, bookId: true },
        }),
    ]);
    const onShelves = new Set(clubBooks.map((cb) => `${cb.clubId}/${cb.bookId}`));

    return (clubId: string) => {
        const next = meetings.find((m) => m.clubId === clubId && onShelves.has(`${clubId}/${m.book.id}`));
        return next ? { startsAt: next.startsAt, bookId: next.book.id, title: next.book.title } : null;
    };
}
