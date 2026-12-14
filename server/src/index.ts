import "dotenv/config";
import express from "express";
import { prisma } from "./lib/prisma.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());

app.get("/api/health", (req, res) => {
    res.json({ status: "ok", message: "Hello from the Bookclub server" });
});

// GET all books from the database
app.get("/api/books", async (req, res) => {
    try {
        const books = await prisma.book.findMany({ orderBy: { createdAt: "desc" } });
        res.json(books);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Could not load books" });
    }
});

// POST a new book
app.post("/api/books", async (req, res) => {
    const { title, author } = req.body;

    if (!title || !author) {
        return res.status(400).json({ error: "title and author are required" });
    }

    try {
        const book = await prisma.book.create({
            data: { title, author },
        });
        res.status(201).json(book);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Could not create book" });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});