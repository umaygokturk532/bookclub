import { Router } from "express";
import type { Book, UserBook } from "../generated/prisma/client.js";
import { moveOwnBook, updateClubShelves } from "../lib/member-shelves.js";
import { prisma } from "../lib/prisma.js";
import {
    getSuggestedChapters,
    isProgressUnit,
    isShelf,
    readNewBook,
    toProgress,
    toShelfBook,
} from "../lib/shelf-books.js";
import { requireAuth } from "../middleware/requireAuth.js";

const MAX_PAGES = 20000;
const MAX_CHAPTERS = 2000;

export const shelfRouter = Router();

// Every shelf route needs a logged-in user
shelfRouter.use(requireAuth);

// One book on your shelves. The list and the book's page send it the same way.
// suggestedChapters is the function from getSuggestedChapters
function toOwnBook(
    userBook: UserBook & { book: Book },
    suggestedChapters: (bookId: string) => number | null
) {
    return {
        ...toShelfBook(userBook),
        progress: toProgress(userBook, userBook.book.pageCount),
        suggestedChapters: suggestedChapters(userBook.bookId),
    };
}

// GET /api/shelf — all the books on your shelves
shelfRouter.get("/", async (req, res) => {
    const userBooks = await prisma.userBook.findMany({
        where: { userId: req.user!.id },
        orderBy: { addedAt: "asc" },
        include: { book: true },
    });
    const suggestedChapters = await getSuggestedChapters(
        userBooks.map((userBook) => userBook.bookId)
    );

    res.json(userBooks.map((userBook) => toOwnBook(userBook, suggestedChapters)));
});

// GET /api/shelf/:bookId — one book on your shelves, for the book's page
shelfRouter.get("/:bookId", async (req, res) => {
    const userId = req.user!.id;
    const { bookId } = req.params;

    // Using your own id makes sure you only see your own copy
    const userBook = await prisma.userBook.findUnique({
        where: { userId_bookId: { userId, bookId } },
        include: { book: true },
    });

    if (!userBook) {
        res.status(404).json({ error: "This book isn't on your shelves." });
        return;
    }

    const suggestedChapters = await getSuggestedChapters([bookId]);

    // Only clubs you're a member of that have this book, with the club's shelf
    const clubBooks = await prisma.clubBook.findMany({
        where: { bookId, club: { memberships: { some: { userId } } } },
        orderBy: { club: { name: "asc" } },
        select: { shelf: true, club: { select: { id: true, name: true } } },
    });

    res.json({
        ...toOwnBook(userBook, suggestedChapters),
        finishedAt: userBook.finishedAt,
        clubs: clubBooks.map(({ shelf, club }) => ({ id: club.id, name: club.name, shelf })),
    });
});

// POST /api/shelf — put a book on one of your shelves
shelfRouter.post("/", async (req, res) => {
    const result = await readNewBook(req.body);
    if ("error" in result) {
        res.status(result.status).json({ error: result.error });
        return;
    }
    const { book, shelf } = result;

    // skipDuplicates: if the book is already on a shelf, nothing is added and count is 0
    const { count } = await prisma.userBook.createMany({
        data: { userId: req.user!.id, bookId: book.id, shelf },
        skipDuplicates: true,
    });

    if (count === 0) {
        res.status(409).json({ error: "This book is already on your shelves." });
        return;
    }

    // Maybe you were the last one in a club to finish it
    if (shelf === "FINISHED") await updateClubShelves({ bookId: book.id });

    res.status(201).json({ id: book.id });
});

// PATCH /api/shelf/:bookId — move a book to another shelf
shelfRouter.patch("/:bookId", async (req, res) => {
    const { shelf } = req.body ?? {};

    if (!isShelf(shelf)) {
        res.status(400).json({ error: "Pick a shelf first." });
        return;
    }

    // Using your own id makes sure you can only move your own books
    const isOnShelves = await moveOwnBook(req.user!.id, req.params.bookId, shelf);

    if (!isOnShelves) {
        res.status(404).json({ error: "This book isn't on your shelves." });
        return;
    }

    // Maybe you were the last one in a club to finish it
    if (shelf === "FINISHED") await updateClubShelves({ bookId: req.params.bookId });

    res.status(204).end();
});

// PATCH /api/shelf/:bookId/progress — save the page, chapter or percent you're at
shelfRouter.patch("/:bookId/progress", async (req, res) => {
    const { unit, current, total } = req.body ?? {};

    if (!isProgressUnit(unit)) {
        res.status(400).json({ error: "Pick pages, chapters or percent first." });
        return;
    }

    if (unit === "PERCENT") {
        // A percent is always out of 100
        if (total !== 100 || !Number.isInteger(current) || current < 0 || current > 100) {
            res.status(400).json({ error: "Type a percent from 0 to 100." });
            return;
        }
    } else {
        // The same checks for pages and chapters, only the words and the limit are different
        const word = unit === "PAGES" ? "page" : "chapter";
        const max = unit === "PAGES" ? MAX_PAGES : MAX_CHAPTERS;

        if (!Number.isInteger(total) || total < 1 || total > max) {
            res.status(400).json({ error: `Type how many ${word}s your book has.` });
            return;
        }
        if (!Number.isInteger(current) || current < 0 || current > total) {
            res.status(400).json({ error: `Type a ${word} from 0 to ${total}.` });
            return;
        }
    }

    const userId = req.user!.id;
    const { bookId } = req.params;
    const userBook = await prisma.userBook.findUnique({
        where: { userId_bookId: { userId, bookId } },
        include: { book: true },
    });

    if (!userBook || userBook.shelf !== "READING") {
        res.status(404).json({ error: "This book isn't on your Reading now shelf." });
        return;
    }

    // A book has one real position, so we save it in all three units.
    // The unit you typed in gets your new total, the others keep the totals we know
    const pages = unit === "PAGES" ? total : (userBook.totalPages ?? userBook.book.pageCount);
    const chapters = unit === "CHAPTERS" ? total : userBook.totalChapters;

    // The same position, out of another total. Math.floor rounds down, so we never say
    // "last page" too early. At 100%, current equals total, so we get the whole total.
    // Multiplying first keeps the numbers exact (0.29 * 100 would give 28.999...).
    // undefined tells Prisma to leave it as it is when we don't know that total
    function estimate(outOf: number | null) {
        return outOf ? Math.floor((current * outOf) / total) : undefined;
    }

    const saved = await prisma.userBook.update({
        where: { id: userBook.id },
        data: {
            progressUnit: unit,
            currentPage: estimate(pages),
            currentChapter: estimate(chapters),
            currentPercent: estimate(100),
            totalPages: unit === "PAGES" ? total : undefined,
            totalChapters: unit === "CHAPTERS" ? total : undefined,
        },
    });

    // Remember when you read these pages, for the reading goals
    if (saved.currentPage !== userBook.currentPage) {
        await prisma.progressUpdate.create({
            data: { userId, bookId, fromPage: userBook.currentPage, toPage: saved.currentPage },
        });
    }

    res.json(toProgress(saved, userBook.book.pageCount));
});

// DELETE /api/shelf/:bookId — take a book off your shelves
shelfRouter.delete("/:bookId", async (req, res) => {
    const { count } = await prisma.userBook.deleteMany({
        where: { userId: req.user!.id, bookId: req.params.bookId },
    });

    if (count === 0) {
        res.status(404).json({ error: "This book isn't on your shelves." });
        return;
    }

    // Maybe the other members had already finished it
    await updateClubShelves({ bookId: req.params.bookId });

    res.status(204).end();
});