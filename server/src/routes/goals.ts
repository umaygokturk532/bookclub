import { Router } from "express";
import { GoalPeriod, GoalUnit } from "../generated/prisma/enums.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";

const MAX_TARGET = 100000;
const DAY = 24 * 60 * 60 * 1000;

export const goalsRouter = Router();

// Every goal route needs a logged-in user
goalsRouter.use(requireAuth);

function isGoalUnit(value: unknown): value is GoalUnit {
    return Object.values(GoalUnit).includes(value as GoalUnit);
}

function isGoalPeriod(value: unknown): value is GoalPeriod {
    return Object.values(GoalPeriod).includes(value as GoalPeriod);
}

// 8 days before January 1, so a week that started in the old year is included.
// We use the year of 14 hours ago: in some time zones it's still last year when it's
// already January 1 on the server, and those people still need all of last year
function getStartDate() {
    const year = new Date(Date.now() - 14 * 60 * 60 * 1000).getUTCFullYear();
    return new Date(Date.UTC(year, 0, 1) - 8 * DAY);
}

// GET /api/goals — your goals, and what you read since the start of the year.
// The client puts the amounts into days, weeks and months in your own time zone
goalsRouter.get("/", async (req, res) => {
    const userId = req.user!.id;
    const start = getStartDate();

    const goals = await prisma.readingGoal.findMany({
        where: { userId },
        select: { unit: true, period: true, target: true },
    });

    // Every saved page counts on its date. Going back to a lower page gives a negative amount
    const updates = await prisma.progressUpdate.findMany({
        where: { userId, createdAt: { gte: start } },
        select: { createdAt: true, fromPage: true, toPage: true },
    });

    // Only books finished from Reading now have a finishedAt date
    const finishedBooks = await prisma.userBook.findMany({
        where: { userId, finishedAt: { gte: start } },
        select: { finishedAt: true },
    });

    res.json({
        goals,
        pages: updates.map((update) => ({
            date: update.createdAt,
            amount: update.toPage - update.fromPage,
        })),
        finished: finishedBooks.map((userBook) => userBook.finishedAt),
    });
});

// PUT /api/goals — save a goal, or remove it with target: null
goalsRouter.put("/", async (req, res) => {
    const { unit, period, target } = req.body ?? {};

    if (!isGoalUnit(unit)) {
        res.status(400).json({ error: "Pick pages or books first." });
        return;
    }
    if (!isGoalPeriod(period)) {
        res.status(400).json({ error: "Pick a week, month or year first." });
        return;
    }

    const userId = req.user!.id;

    // null removes the goal. deleteMany doesn't fail if there was no goal
    if (target === null) {
        await prisma.readingGoal.deleteMany({ where: { userId, unit, period } });
        res.json({ unit, period, target: null });
        return;
    }

    if (!Number.isInteger(target) || target < 1 || target > MAX_TARGET) {
        res.status(400).json({ error: "Type a whole number from 1 to 100,000." });
        return;
    }

    // Changes your goal if you have one for this unit and period, or creates it
    const goal = await prisma.readingGoal.upsert({
        where: { userId_unit_period: { userId, unit, period } },
        create: { userId, unit, period, target },
        update: { target },
        select: { unit: true, period: true, target: true },
    });

    res.json(goal);
});
