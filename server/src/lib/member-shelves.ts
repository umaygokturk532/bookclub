import type { Prisma } from "../generated/prisma/client.js";
import type { Shelf } from "../generated/prisma/enums.js";
import { prisma } from "./prisma.js";
import { toProgress } from "./shelf-books.js";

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

// Moves a book on one person's own shelves, and keeps the reading goals right.
// Your shelves, "Yes, I finished" and the club page all use this, so they work the same.
// Gives back false if the book isn't on this person's shelves
export async function moveOwnBook(userId: string, bookId: string, shelf: Shelf) {
    const userBook = await prisma.userBook.findUnique({
        where: { userId_bookId: { userId, bookId } },
        include: { book: true },
    });
    if (!userBook) return false;

    // Already there, for example finishing a finished book: nothing changes
    if (userBook.shelf === shelf) return true;

    // The new date puts the book at the end of its new shelf.
    // finishedAt: null, because a book that isn't moving from Reading to Finished doesn't count
    const data: Prisma.UserBookUpdateInput = { shelf, addedAt: new Date(), finishedAt: null };

    if (shelf === "FINISHED") {
        // A finished book is always at 100%, wherever it came from
        const pages = userBook.totalPages ?? userBook.book.pageCount;
        if (pages) data.currentPage = pages;
        if (userBook.totalChapters) data.currentChapter = userBook.totalChapters;
        data.currentPercent = 100;

        // Only finishing a book you were reading counts for the goals.
        // Books moved from "To read" were read before, so they get no date and no pages
        if (userBook.shelf === "READING") {
            data.finishedAt = new Date();

            // The pages you didn't save yet count for today
            if (pages && userBook.currentPage < pages) {
                await prisma.progressUpdate.create({
                    data: { userId, bookId, fromPage: userBook.currentPage, toPage: pages },
                });
            }
        }
    }

    // Back to "To read" after finishing means starting over. No ProgressUpdate,
    // so the pages you already read still count
    if (userBook.shelf === "FINISHED" && shelf === "TO_READ") {
        data.currentPage = 0;
        data.currentChapter = 0;
        data.currentPercent = 0;
    }

    await prisma.userBook.update({ where: { id: userBook.id }, data });
    return true;
}

// Puts a book on one person's Finished shelf, wherever it was before
export async function finishBook(userId: string, bookId: string) {
    const isOnShelves = await moveOwnBook(userId, bookId, "FINISHED");

    // You took it off your shelves before. It wasn't on Reading now, so it doesn't count,
    // but it's saved as 100% like every finished book. We only know the book's own page count.
    // skipDuplicates: if it was added in the meantime, nothing happens
    if (!isOnShelves) {
        const book = await prisma.book.findUnique({
            where: { id: bookId },
            select: { pageCount: true },
        });
        await prisma.userBook.createMany({
            data: {
                userId,
                bookId,
                shelf: "FINISHED",
                currentPage: book?.pageCount ?? 0,
                currentPercent: 100,
            },
            skipDuplicates: true,
        });
    }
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

// Who in the club has these books on their own shelves, and how far they are.
// Members who removed a book from their shelves aren't in its list
export async function getReaders(clubId: string, bookIds: string[], yourId: string) {
    // One query for all the books, not one for each book
    const copies = await prisma.userBook.findMany({
        where: { bookId: { in: bookIds }, user: { memberships: { some: { clubId } } } },
        // The oldest date first, so the first person who finished a book comes first
        orderBy: { addedAt: "asc" },
        include: {
            book: { select: { pageCount: true } },
            // Never send emails to other members
            user: { select: { id: true, name: true, image: true } },
        },
    });

    // Gives back a function, so we can ask for one book at a time
    return (bookId: string) =>
        copies
            .filter((copy) => copy.bookId === bookId)
            .map((copy) => ({
                ...copy.user,
                isYou: copy.userId === yourId,
                shelf: copy.shelf,
                progress: toProgress(copy, copy.book.pageCount),
            }));
}
