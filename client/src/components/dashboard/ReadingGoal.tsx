import { useState } from "react";
import { Target } from "lucide-react";
import DashboardSection from "@/components/dashboard/DashboardSection";
import EmptyState from "@/components/dashboard/EmptyState";
import GoalChart from "@/components/dashboard/GoalChart";
import ToggleGroup from "@/components/dashboard/ToggleGroup";
import { Button } from "@/components/ui/button";
import type { GoalPeriod, GoalUnit, ReadingGoals } from "@/types/goal";

const units: GoalUnit[] = ["pages", "books"];
const periods: GoalPeriod[] = ["week", "month", "year"];

// 1 page, 2 pages, 1,250 pages
function formatAmount(amount: number, unit: GoalUnit) {
    const word = amount === 1 ? unit.slice(0, -1) : unit;
    return `${amount.toLocaleString("en")} ${word}`;
}

interface ReadingGoalProps {
    goals: ReadingGoals | null;
}

function ReadingGoal({ goals }: ReadingGoalProps) {
    const [unit, setUnit] = useState<GoalUnit>("pages");
    const [period, setPeriod] = useState<GoalPeriod>("week");

    if (!goals) {
        return (
            <DashboardSection title="Reading goal">
                <EmptyState
                    icon={Target}
                    title="Set your first reading goal"
                    description="Choose how many pages or books you want to read each week, month, or year."
                >
                    <Button size="lg" disabled>Set a goal</Button>
                </EmptyState>
            </DashboardSection>
        );
    }

    const { target, values } = goals[unit][period];
    const done = values.reduce<number>((total, value) => total + (value ?? 0), 0);
    const percent = target ? Math.min(100, Math.round((done / target) * 100)) : 0;
    const isReached = target !== null && done >= target;

    return (
        <DashboardSection
            title="Reading goal"
            action={
                <div className="flex flex-wrap gap-2 sm:gap-3">
                    <ToggleGroup label="Count" options={units} value={unit} onChange={setUnit} />
                    <ToggleGroup
                        label="Period"
                        options={periods}
                        value={period}
                        onChange={setPeriod}
                    />
                </div>
            }
        >
            <div className="grid grid-cols-1 items-center gap-x-14 gap-y-8 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-sm md:grid-cols-2">
                <div>
                    <p className="flex flex-wrap items-baseline gap-x-3">
                        <span className="font-serif text-5xl font-bold">
                            {done.toLocaleString("en")}
                        </span>
                        <span className="text-muted-foreground">
                            {target
                                ? `of ${formatAmount(target, unit)} this ${period}`
                                : `${done === 1 ? unit.slice(0, -1) : unit} this ${period}`}
                        </span>
                    </p>

                    {target && (
                        <div
                            role="progressbar"
                            aria-label="Reading goal"
                            aria-valuenow={percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className="mt-4 h-5 overflow-hidden rounded-lg bg-secondary"
                        >
                            <div
                                className="h-full rounded-lg bg-[#FFD866] transition-[width] duration-500"
                                style={{ width: `${percent}%` }}
                            />
                        </div>
                    )}

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <p className="font-medium">
                            {!target && `No goal for this ${period} yet`}
                            {isReached && "You reached your goal! 🎉"}
                            {target && !isReached && `${formatAmount(target - done, unit)} to go`}
                        </p>
                        <div className="flex gap-2">
                            <Button size="lg" variant="outline" disabled>Log reading</Button>
                            <Button size="lg" variant="ghost" disabled>
                                {target ? "Edit goal" : "Set a goal"}
                            </Button>
                        </div>
                    </div>
                </div>

                <GoalChart period={period} values={values} />
            </div>
        </DashboardSection>
    );
}

export default ReadingGoal;