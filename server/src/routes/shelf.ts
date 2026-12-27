import { Router } from "express";
import { Shelf } from "../generated/prisma/enums.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { updateClubShelves } from "../lib/member-shelves.js";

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

    if (typeof externalId !== "string") {
        res.status(400).json({ error: "Pick a book first." });
        return;
    }
    if (!Object.values(Shelf).includes(shelf)) {
        res.status(400).json({ error: "Pick a shelf first." });
        return;
    }

    // The search already saved this book
    const book = await prisma.book.findUnique({ where: { externalId } });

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

    // Maybe you were the last one in a club to finish it
    if (shelf === "FINISHED") await updateClubShelves({ bookId: book.id });

    res.status(201).json({ id: book.id });
});

// PATCH /api/shelf/:bookId — move a book to another shelf
shelfRouter.patch("/:bookId", async (req, res) => {
    const { shelf } = req.body ?? {};

    if (!Object.values(Shelf).includes(shelf)) {
        res.status(400).json({ error: "Pick a shelf first." });
        return;
    }

    // userId makes sure you can only move your own books
    const { count } = await prisma.userBook.updateMany({
        where: { userId: req.user!.id, bookId: req.params.bookId },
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