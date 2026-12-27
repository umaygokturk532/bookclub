import { Router } from "express";
import { searchBooks } from "../lib/hardcover.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const booksRouter = Router();

// Every book route needs a logged-in user
booksRouter.use(requireAuth);

// GET /api/books/search?q=emma — find books on Hardcover
booksRouter.get("/search", async (req, res) => {
    const { q } = req.query;

    if (typeof q !== "string" || q.trim() === "") {
        res.status(400).json({ error: "Type a title or an author first." });
        return;
    }

    let books;
    try {
        books = await searchBooks(q.trim());
    } catch (err) {
        console.error(err);
        res.status(502).json({ error: "Book search isn't working right now. Please try again." });
        return;
    }

    // Save the results, so adding one to a shelf doesn't need Hardcover again.
    // skipDuplicates: books we already have stay as they are
    await prisma.book.createMany({
        // We don't save the year
        data: books.map(({ year, ...book }) => book),
        skipDuplicates: true,
    });

    res.json(books);
});