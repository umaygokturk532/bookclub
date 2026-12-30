import { Router } from "express";
import type { Book } from "../generated/prisma/client.js";
import type { Shelf } from "../generated/prisma/enums.js";
import {
    addToMemberShelves,
    countUnfinished,
    finishBook,
    getReaders,
    updateClubShelves,
} from "../lib/member-shelves.js";
import { getKnownChapters } from "../lib/places.js";
import { prisma } from "../lib/prisma.js";
import { getSuggestedChapters, isShelf, readNewBook, toShelfBook } from "../lib/shelf-books.js";
import { commentsRouter } from "./comments.js";
import { meetingsRouter } from "./meetings.js";
import { pollsRouter } from "./polls.js";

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

    // The comment routes need to know if you're the club's owner, and when you joined
    res.locals.role = membership.role;
    res.locals.joinedAt = membership.joinedAt;
    next();
});

// Comments are under /:id/books/:bookId/comments, so the member check above protects them too
clubBooksRouter.use(commentsRouter);
// Meetings too: /:id/books/:bookId/meetings
clubBooksRouter.use(meetingsRouter);
// "Find a time together": /:id/books/:bookId/poll
clubBooksRouter.use(pollsRouter);

// Adds the members who have each book on their own shelves, and how far they are.
// The list and the book's page both use this, so they send the same fields.
// suggestedChapters is for saving your own progress from the club's pages
async function withReaders(
    clubId: string,
    clubBooks: { shelf: Shelf; bookId: string; book: Book }[],
    yourId: string
) {
    const bookIds = clubBooks.map((clubBook) => clubBook.bookId);
    const readersOf = await getReaders(clubId, bookIds, yourId);
    const suggestedChapters = await getSuggestedChapters(bookIds);

    return clubBooks.map((clubBook) => ({
        ...toShelfBook(clubBook),
        readers: readersOf(clubBook.bookId),
        suggestedChapters: suggestedChapters(clubBook.bookId),
    }));
}

// GET /api/clubs/:id/books — all the books on the club's shelves
clubBooksRouter.get("/:id/books", async (req, res) => {
    const clubBooks = await prisma.clubBook.findMany({
        where: { clubId: req.params.id },
        orderBy: { addedAt: "asc" },
        include: { book: true },
    });

    res.json(await withReaders(req.params.id, clubBooks, req.user!.id));
});

// GET /api/clubs/:id/books/:bookId — one of the club's books, for the club's page of that book.
// The member check above protects this one too
clubBooksRouter.get("/:id/books/:bookId", async (req, res) => {
    const { id, bookId } = req.params;
    const clubBook = await prisma.clubBook.findUnique({
        where: { clubId_bookId: { clubId: id, bookId } },
        include: { book: true, club: { select: { name: true } } },
    });

    if (!clubBook) {
        res.status(404).json({ error: "Your club doesn't have this book." });
        return;
    }

    const [book] = await withReaders(id, [clubBook], req.user!.id);

    // Known chapters for your own total number of chapters, so the write box can fill them in
    const yourCopy = await prisma.userBook.findUnique({
        where: { userId_bookId: { userId: req.user!.id, bookId } },
        select: { totalChapters: true },
    });
    const known = (await getKnownChapters(bookId))(yourCopy?.totalChapters ?? null);
    const knownChapters = [...known]
        .map(([chapter, percent]) => ({ chapter, percent }))
        .sort((a, b) => a.chapter - b.chapter);

    res.json({ ...book, clubName: clubBook.club.name, knownChapters });
});

// POST /api/clubs/:id/books — add a book to the club
clubBooksRouter.post("/:id/books", async (req, res) => {
    const result = await readNewBook(req.body);
    if ("error" in result) {
        res.status(result.status).json({ error: result.error });
        return;
    }
    const { book, shelf } = result;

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

    if (!isShelf(shelf)) {
        res.status(400).json({ error: "Pick a shelf first." });
        return;
    }

    const clubBook = await prisma.clubBook.findUnique({
        where: { clubId_bookId: { clubId: id, bookId } },
    });

    if (!clubBook) {
        res.status(404).json({ error: "Your club doesn't have this book." });
        return;
    }

    const isFinishing = shelf === "FINISHED";
    const clubShelf = isFinishing ? "READING" : shelf;

    await prisma.clubBook.update({
        where: { id: clubBook.id },
        data: { shelf: clubShelf, addedAt: new Date() },
    });

    if (isFinishing) await finishBook(req.user!.id, bookId);
    // Only when the club's shelf changes. Otherwise a member who removed the book gets it back
    if (clubBook.shelf !== clubShelf) {
        await addToMemberShelves(await getMemberIds(id), bookId, clubShelf);
    }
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