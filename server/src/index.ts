import "dotenv/config";
import express, { type Request, type Response, type NextFunction } from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth.js";
import { requireAuth } from "./middleware/requireAuth.js";
import { booksRouter } from "./routes/books.js";
import { calendarRouter } from "./routes/calendar.js";
import { clubsRouter } from "./routes/clubs.js";
import { goalsRouter } from "./routes/goals.js";
import { shelfRouter } from "./routes/shelf.js";

const app = express();
const PORT = process.env.PORT || 4000;

// better-auth first, BEFORE express.json()
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

app.get("/api/health", (req, res) => {
    res.json({ status: "ok", message: "Hello from the Bookclub server 📚" });
});

// Who am I? (protected)
app.get("/api/me", requireAuth, (req, res) => {
    res.json({ user: req.user });
});

// Feature routers
app.use("/api/books", booksRouter);

app.use("/api/clubs", clubsRouter);

app.use("/api/shelf", shelfRouter);

app.use("/api/goals", goalsRouter);

// The calendar: the meetings of all your clubs
app.use("/api/meetings", calendarRouter);

// Error handler: catches any error thrown in a route (must be LAST)
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
});

// Locally: start a normal server. On Vercel: Vercel runs the exported app itself.
if (!process.env.VERCEL) {
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

export default app;