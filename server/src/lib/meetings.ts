import { prisma } from "./prisma.js";

// A meeting is over 3 hours after it starts. Then it's not shown any more, but stays in the database
export const MEETING_LENGTH_MS = 3 * 60 * 60 * 1000;

// The time before which meetings are over
export function getOverBefore() {
    return new Date(Date.now() - MEETING_LENGTH_MS);
}

// The soonest coming meeting of each club, only for books on its shelves now, and if every
// current member is going (with at least 2 members). Three queries for all clubs together,
// not one for each club.
// Gives back a function: the next meeting of one club, or null
export async function getNextMeetings(clubIds: string[]) {
    const [meetings, clubBooks, memberships] = await Promise.all([
        prisma.meeting.findMany({
            where: { clubId: { in: clubIds }, startsAt: { gt: getOverBefore() } },
            orderBy: { startsAt: "asc" },
            select: {
                clubId: true,
                startsAt: true,
                book: { select: { id: true, title: true } },
                answers: { where: { answer: "GOING" }, select: { userId: true } },
            },
        }),
        prisma.clubBook.findMany({
            where: { clubId: { in: clubIds } },
            select: { clubId: true, bookId: true },
        }),
        prisma.membership.findMany({
            where: { clubId: { in: clubIds } },
            select: { clubId: true, userId: true },
        }),
    ]);
    const onShelves = new Set(clubBooks.map((cb) => `${cb.clubId}/${cb.bookId}`));

    return (clubId: string) => {
        const next = meetings.find((m) => m.clubId === clubId && onShelves.has(`${clubId}/${m.book.id}`));
        if (!next) return null;

        const members = memberships.filter((m) => m.clubId === clubId);
        const everyoneGoing =
            members.length >= 2 && members.every((m) => next.answers.some((a) => a.userId === m.userId));
        return { startsAt: next.startsAt, bookId: next.book.id, title: next.book.title, everyoneGoing };
    };
}
