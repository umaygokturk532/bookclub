import { apiRequest } from "@/lib/api";
import type { GoalPeriod, GoalProgress, GoalUnit, ReadingGoals } from "@/types/goal";

// What the server sends. It uses capital letters, the client uses "pages" and "week"
interface GoalsResponse {
    goals: { unit: "PAGES" | "BOOKS"; period: "WEEK" | "MONTH" | "YEAR"; target: number }[];
    // One amount for every time you saved your page. It's negative if you went back
    pages: { date: string; amount: number }[];
    // The dates you finished books
    finished: string[];
}

// One bar in the chart: everything from start up to (not including) end
interface Bar {
    start: Date;
    end: Date;
}

// new Date(year, month, day) uses your own time zone, and it handles days past
// the end of a month for us: January 32 becomes February 1
function getBars(period: GoalPeriod, today: Date): Bar[] {
    const year = today.getFullYear();
    const month = today.getMonth();

    if (period === "week") {
        // getDay() is 0 on Sunday. This turns Monday into 0 and Sunday into 6
        const monday = today.getDate() - ((today.getDay() + 6) % 7);
        return [0, 1, 2, 3, 4, 5, 6].map((i) => ({
            start: new Date(year, month, monday + i),
            end: new Date(year, month, monday + i + 1),
        }));
    }

    if (period === "month") {
        // Day 0 of next month is the last day of this month
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const firstDays = [1, 8, 15, 22, 29].filter((day) => day <= daysInMonth);
        return firstDays.map((day, i) => ({
            start: new Date(year, month, day),
            // The last bar ends on the 1st of next month
            end: new Date(year, month, firstDays[i + 1] ?? daysInMonth + 1),
        }));
    }

    return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => ({
        start: new Date(year, i, 1),
        end: new Date(year, i + 1, 1),
    }));
}

interface Amount {
    date: Date;
    amount: number;
}

// Adds up the amounts in each bar. null for bars that haven't started yet
function fillBars(bars: Bar[], amounts: Amount[], now: Date) {
    return bars.map(({ start, end }) => {
        if (start > now) return null;

        const total = amounts
            .filter(({ date }) => date >= start && date < end)
            .reduce((sum, { amount }) => sum + amount, 0);

        // Going back a few pages can make a day negative, but a bar never goes below 0
        return Math.max(0, total);
    });
}

const periods: GoalPeriod[] = ["week", "month", "year"];

export async function getGoals(): Promise<ReadingGoals> {
    const data = await apiRequest<GoalsResponse>("/goals");
    const now = new Date();
    // Midnight today, in your own time zone
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const amounts: Record<GoalUnit, Amount[]> = {
        pages: data.pages.map(({ date, amount }) => ({ date: new Date(date), amount })),
        books: data.finished.map((date) => ({ date: new Date(date), amount: 1 })),
    };

    function getTarget(unit: GoalUnit, period: GoalPeriod) {
        const goal = data.goals.find(
            (g) => g.unit.toLowerCase() === unit && g.period.toLowerCase() === period
        );
        return goal?.target ?? null;
    }

    // Builds { week, month, year } for pages or books
    function getProgress(unit: GoalUnit) {
        const progress = {} as Record<GoalPeriod, GoalProgress>;
        for (const period of periods) {
            progress[period] = {
                target: getTarget(unit, period),
                values: fillBars(getBars(period, today), amounts[unit], now),
            };
        }
        return progress;
    }

    return { pages: getProgress("pages"), books: getProgress("books") };
}

// Saves a goal, or removes it when target is null
export function saveGoal(unit: GoalUnit, period: GoalPeriod, target: number | null) {
    return apiRequest("/goals", "PUT", {
        unit: unit.toUpperCase(),
        period: period.toUpperCase(),
        target,
    });
}
