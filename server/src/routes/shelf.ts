import { Router } from "express";
import { updateClubShelves } from "../lib/member-shelves.js";
import { prisma } from "../lib/prisma.js";
import { isProgressUnit, isShelf, readNewBook, toProgress, toShelfBook } from "../lib/shelf-books.js";
import { requireAuth } from "../middleware/requireAuth.js";

const MAX_PAGES = 20000;
const MAX_CHAPTERS = 2000;

export const shelfRouter = Router();

// Every shelf route needs a logged-in user
shelfRouter.use(requireAuth);

// GET /api/shelf — all the books on your shelves
shelfRouter.get("/", async (req, res) => {
    const userBooks = await prisma.userBook.findMany({
        where: { userId: req.user!.id },
        orderBy: { addedAt: "asc" },
        include: { book: true },
    });

    res.json(
        userBooks.map((userBook) => ({
            ...toShelfBook(userBook),
            progress: toProgress(userBook, userBook.book.pageCount),
        }))
    );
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

    // userId makes sure you can only move your own books
    const { count } = await prisma.userBook.updateMany({
        where: { userId: req.user!.id, bookId: req.params.bookId },
        // The date is new too, so the book goes to the end of its new shelf
        data: { shelf, addedAt: new Date() },
    });

    if (count === 0) {
        res.status(404).json({ error: "This book isn't on your shelves." });
        return;
    }

    // Maybe you were the last one in a club to finish it
    if (shelf === "FINISHED") await updateClubShelves({ bookId: req.params.bookId });

    res.status(204).end();
});

// PATCH /api/shelf/:bookId/progress — save the page or chapter you're on
shelfRouter.patch("/:bookId/progress", async (req, res) => {
    const { unit, current, total } = req.body ?? {};

    if (!isProgressUnit(unit)) {
        res.status(400).json({ error: "Pick pages or chapters first." });
        return;
    }

    // The same checks for pages and chapters, only the words and the limit are different
    const isPages = unit === "PAGES";
    const word = isPages ? "page" : "chapter";
    const max = isPages ? MAX_PAGES : MAX_CHAPTERS;

    if (!Number.isInteger(total) || total < 1 || total > max) {
        res.status(400).json({ error: `Type how many ${word}s your book has.` });
        return;
    }
    if (!Number.isInteger(current) || current < 0 || current > total) {
        res.status(400).json({ error: `Type a ${word} from 0 to ${total}.` });
        return;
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

    // With chapters, we guess the page too, so the page goals keep working.
    // undefined tells Prisma to leave currentPage as it is when we don't know the page count
    const pages = userBook.totalPages ?? userBook.book.pageCount;
    const data = isPages
        ? { progressUnit: unit, currentPage: current, totalPages: total }
        : {
              progressUnit: unit,
              currentChapter: current,
              totalChapters: total,
              currentPage: pages ? Math.round((current / total) * pages) : undefined,
          };

    const saved = await prisma.userBook.update({
        where: { id: userBook.id },
        data,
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