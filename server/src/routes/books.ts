import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const booksRouter = Router();

// GET /api/books — public
booksRouter.get("/", async (req, res) => {
    const books = await prisma.book.findMany({ orderBy: { createdAt: "desc" } });
    res.json(books);
});

// POST /api/books — must be logged in
booksRouter.post("/", requireAuth, async (req, res) => {
    const { title, author } = req.body;

    if (!title || !author) {
        res.status(400).json({ error: "title and author are required" });
        return;
    }

    const book = await prisma.book.create({ data: { title, author } });
    res.status(201).json(book);
});