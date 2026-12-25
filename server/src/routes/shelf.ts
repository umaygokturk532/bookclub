import { Router } from "express";
import { Shelf } from "../generated/prisma/enums.js";
import { findBook } from "../lib/open-library.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const shelfRouter = Router();

// Every shelf route needs a logged-in user
shelfRouter.use(requireAuth);

// We already have the book if anyone added it before. If not, get it from Open Library
async function getOrCreateBook(externalId: string) {
    const savedBook = await prisma.book.findUnique({ where: { externalId } });
    if (savedBook) return savedBook;

    const found = await findBook(externalId);
    if (!found) return null;

    // We don't save the year
    const { year, ...data } = found;

    // upsert: if someone else added the same book just now, use theirs
    return prisma.book.upsert({
        where: { externalId },
        create: { ...data, externalId },
        update: {},
    });
}

// GET /api/shelf — all the books on your shelves
shelfRouter.get("/", async (req, res) => {
    const userBooks = await prisma.userBook.findMany({
        where: { userId: req.user!.id },
        orderBy: { addedAt: "asc" },
        include: { book: true },
    });

    res.json(
        userBooks.map(({ shelf, book }) => ({
            id: book.id,
            externalId: book.externalId,
            title: book.title,
            author: book.author,
            coverUrl: book.coverUrl,
            pageCount: book.pageCount,
            shelf,
        }))
    );
});

// POST /api/shelf — put a book on one of your shelves
shelfRouter.post("/", async (req, res) => {
    const { externalId, shelf } = req.body ?? {};

    if (typeof externalId !== "string" || !/^OL\d+W$/.test(externalId)) {
        res.status(400).json({ error: "Pick a book first." });
        return;
    }
    if (!Object.values(Shelf).includes(shelf)) {
        res.status(400).json({ error: "Pick a shelf first." });
        return;
    }

    let book;
    try {
        book = await getOrCreateBook(externalId);
    } catch (err) {
        console.error(err);
        res.status(502).json({ error: "We couldn't add this book right now. Please try again." });
        return;
    }

    if (!book) {
        res.status(404).json({ error: "We couldn't find this book." });
        return;
    }

    // skipDuplicates: if the book is already on a shelf, nothing is added and count is 0
    const { count } = await prisma.userBook.createMany({
        data: { userId: req.user!.id, bookId: book.id, shelf },
        skipDuplicates: true,
    });

    if (count === 0) {
        res.status(409).json({ error: "This book is already on your shelves." });
        return;
    }

    res.status(201).json({ id: book.id });
});