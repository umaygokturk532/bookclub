import "dotenv/config";
import express from "express";
import { toNodeHandler, fromNodeHeaders } from "better-auth/node";
import { auth } from "./lib/auth.js";
import { prisma } from "./lib/prisma.js";

const app = express();
const PORT = process.env.PORT || 4000;

// 1. better-auth handles everything under /api/auth/
//    MUST come BEFORE express.json()
app.all("/api/auth/*splat", toNodeHandler(auth));

// 2. JSON body parsing for all of YOUR routes
app.use(express.json());

app.get("/api/health", (req, res) => {
    res.json({ status: "ok", message: "Hello from the Bookclub server 📚" });
});

// Who am I? Returns the logged-in user, or 401 if not logged in
app.get("/api/me", async (req, res) => {
    const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
        return res.status(401).json({ error: "Not logged in" });
    }

    res.json({ user: session.user });
});

app.get("/api/books", async (req, res) => {
    try {
        const books = await prisma.book.findMany({ orderBy: { createdAt: "desc" } });
        res.json(books);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Could not load books" });
    }
});

app.post("/api/books", async (req, res) => {
    const { title, author } = req.body;

    if (!title || !author) {
        return res.status(400).json({ error: "title and author are required" });
    }

    try {
        const book = await prisma.book.create({ data: { title, author } });
        res.status(201).json(book);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Could not create book" });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});