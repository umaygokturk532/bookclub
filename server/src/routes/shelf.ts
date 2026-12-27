import { Router } from "express";
import { updateClubShelves } from "../lib/member-shelves.js";
import { prisma } from "../lib/prisma.js";
import { isShelf, readNewBook, toShelfBook } from "../lib/shelf-books.js";
import { requireAuth } from "../middleware/requireAuth.js";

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

    res.json(userBooks.map(toShelfBook));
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