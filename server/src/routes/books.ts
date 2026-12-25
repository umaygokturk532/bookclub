import { Router } from "express";
import { searchBooks } from "../lib/open-library.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const booksRouter = Router();

// Every book route needs a logged-in user
booksRouter.use(requireAuth);

// GET /api/books/search?q=emma — find books on Open Library
booksRouter.get("/search", async (req, res) => {
    const { q } = req.query;

    if (typeof q !== "string" || q.trim() === "") {
        res.status(400).json({ error: "Type a title or an author first." });
        return;
    }

    try {
        res.json(await searchBooks(q.trim()));
    } catch (err) {
        console.error(err);
        res.status(502).json({ error: "Book search isn't working right now. Please try again." });
    }
});