import type { Shelf } from "../generated/prisma/enums.js";
import { prisma } from "./prisma.js";

// Puts a club's book on the members' own shelves
export async function addToMemberShelves(userIds: string[], bookId: string, shelf: Shelf) {
    // skipDuplicates: people who already have the book keep it where it is
    await prisma.userBook.createMany({
        data: userIds.map((userId) => ({ userId, bookId, shelf })),
        skipDuplicates: true,
    });

    // The club started it: move it from "To be read" to "Reading now".
    // People who already finished the book aren't changed
    if (shelf === "READING") {
        await prisma.userBook.updateMany({
            where: { userId: { in: userIds }, bookId, shelf: "TO_READ" },
            data: { shelf, addedAt: new Date() },
        });
    }
}

// Puts a book on one person's Finished shelf, wherever it was before
export async function finishBook(userId: string, bookId: string) {
    await prisma.userBook.upsert({
        where: { userId_bookId: { userId, bookId } },
        create: { userId, bookId, shelf: "FINISHED" },
        update: { shelf: "FINISHED", addedAt: new Date() },
    });
}

// How many members still have this book on "To be read" or "Reading now"
export function countUnfinished(clubId: string, bookId: string) {
    return prisma.userBook.count({
        where: {
            bookId,
            shelf: { not: "FINISHED" },
            user: { memberships: { some: { clubId } } },
        },
    });
}

// Moves books to a club's Finished shelf when every member has finished them.
// Look at one book in all clubs with { bookId }, or at one club's books with { clubId }
export async function updateClubShelves(where: { bookId: string } | { clubId: string }) {
    const clubBooks = await prisma.clubBook.findMany({ where: { ...where, shelf: "READING" } });

    for (const { id, clubId, bookId } of clubBooks) {
        // Members who took the book off their shelves don't count, so they don't hold up the club
        const unfinished = await countUnfinished(clubId, bookId);
        const finished = await prisma.userBook.count({
            where: { bookId, shelf: "FINISHED", user: { memberships: { some: { clubId } } } },
        });

        if (unfinished === 0 && finished > 0) {
            await prisma.clubBook.update({
                where: { id },
                data: { shelf: "FINISHED", addedAt: new Date() },
            });
        }
    }
}

// For the club cards: how many members finished these books, and which page are you on?
export async function getFinishCounts(memberIds: string[], bookIds: string[], yourId: string) {
    const copies = await prisma.userBook.findMany({
        where: { userId: { in: memberIds }, bookId: { in: bookIds } },
        select: { userId: true, bookId: true, shelf: true, currentPage: true, totalPages: true },
    });

    // Gives back a function, so we can ask for one book at a time
    return (bookId: string) => {
        const bookCopies = copies.filter((copy) => copy.bookId === bookId);
        const finished = bookCopies.filter((copy) => copy.shelf === "FINISHED");
        const yours = bookCopies.find((copy) => copy.userId === yourId);

        return {
            finishedCount: finished.length,
            waitingFor: bookCopies.length - finished.length,
            finishedByYou: yours?.shelf === "FINISHED",
            yourPage: yours?.currentPage ?? 0,
            yourTotalPages: yours?.totalPages ?? null,
        };
    };
}