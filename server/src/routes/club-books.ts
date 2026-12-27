import { Router } from "express";
import { Shelf } from "../generated/prisma/enums.js";
import {
    addToMemberShelves,
    countUnfinished,
    finishBook,
    updateClubShelves,
} from "../lib/member-shelves.js";
import { prisma } from "../lib/prisma.js";

// clubs.ts uses this router after requireAuth, so everyone here is logged in
export const clubBooksRouter = Router();

async function getMemberIds(clubId: string) {
    const memberships = await prisma.membership.findMany({
        where: { clubId },
        select: { userId: true },
    });
    return memberships.map(({ userId }) => userId);
}

// Only members can see or change a club's books
clubBooksRouter.use("/:id/books", async (req, res, next) => {
    const membership = await prisma.membership.findUnique({
        where: { userId_clubId: { userId: req.user!.id, clubId: req.params.id } },
    });

    if (!membership) {
        res.status(404).json({ error: "We couldn't find this club, or you're not in it." });
        return;
    }

    next();
});

// GET /api/clubs/:id/books — all the books on the club's shelves
clubBooksRouter.get("/:id/books", async (req, res) => {
    const clubBooks = await prisma.clubBook.findMany({
        where: { clubId: req.params.id },
        orderBy: { addedAt: "asc" },
        include: { book: true },
    });

    res.json(
        clubBooks.map(({ shelf, book }) => ({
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

// POST /api/clubs/:id/books — add a book to the club
clubBooksRouter.post("/:id/books", async (req, res) => {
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

    // skipDuplicates: if the club already has the book, nothing is added and count is 0
    const { count } = await prisma.clubBook.createMany({
        data: { clubId: req.params.id, bookId: book.id, shelf },
        skipDuplicates: true,
    });

    if (count === 0) {
        res.status(409).json({ error: "Your club already has this book." });
        return;
    }

    // Adding a book to Finished means the club read it before, so it goes on everyone's Finished
    // shelf. Members who already have the book keep it where it is, except you
    if (shelf === "FINISHED") await finishBook(req.user!.id, book.id);
    await addToMemberShelves(await getMemberIds(req.params.id), book.id, shelf);

    res.status(201).json({ id: book.id });
});

// PATCH /api/clubs/:id/books/:bookId — move a book to another shelf.
// Moving it to Finished means "I finished it". The club's book only moves when everyone has
clubBooksRouter.patch("/:id/books/:bookId", async (req, res) => {
    const { id, bookId } = req.params;
    const { shelf } = req.body ?? {};

    if (!Object.values(Shelf).includes(shelf)) {
        res.status(400).json({ error: "Pick a shelf first." });
        return;
    }

    const isFinishing = shelf === "FINISHED";
    const clubShelf = isFinishing ? "READING" : shelf;

    const { count } = await prisma.clubBook.updateMany({
        where: { clubId: id, bookId },
        data: { shelf: clubShelf, addedAt: new Date() },
    });

    if (count === 0) {
        res.status(404).json({ error: "Your club doesn't have this book." });
        return;
    }

    if (isFinishing) await finishBook(req.user!.id, bookId);
    await addToMemberShelves(await getMemberIds(id), bookId, clubShelf);
    if (isFinishing) await updateClubShelves({ bookId });

    // How many members the club is still waiting for
    const waitingFor = isFinishing ? await countUnfinished(id, bookId) : 0;
    res.json({ shelf: waitingFor > 0 ? "READING" : shelf, waitingFor });
});

// DELETE /api/clubs/:id/books/:bookId — take a book off the club's shelves.
// The members keep it on their own shelves
clubBooksRouter.delete("/:id/books/:bookId", async (req, res) => {
    const { id, bookId } = req.params;
    const { count } = await prisma.clubBook.deleteMany({ where: { clubId: id, bookId } });

    if (count === 0) {
        res.status(404).json({ error: "Your club doesn't have this book." });
        return;
    }

    res.status(204).end();
});