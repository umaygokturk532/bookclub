export type GoalUnit = "pages" | "books";
export type GoalPeriod = "week" | "month" | "year";

export interface GoalProgress {
    // null means no goal has been set
    target: number | null;
    // One number for each bar in the chart. null means that day, week or month hasn't come yet
    values: (number | null)[];
}

export type ReadingGoals = Record<GoalUnit, Record<GoalPeriod, GoalProgress>>;