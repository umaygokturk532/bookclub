import { useCallback, useEffect, useState } from "react";
import { Target } from "lucide-react";
import DashboardSection from "@/components/dashboard/DashboardSection";
import EmptyState from "@/components/dashboard/EmptyState";
import GoalChart from "@/components/dashboard/GoalChart";
import GoalModal from "@/components/dashboard/GoalModal";
import ToggleGroup from "@/components/dashboard/ToggleGroup";
import { Button } from "@/components/ui/button";
import { getGoals, saveGoal } from "@/lib/goals";
import type { GoalPeriod, GoalUnit, ReadingGoals } from "@/types/goal";

const units: GoalUnit[] = ["pages", "books"];
const periods: GoalPeriod[] = ["week", "month", "year"];

// 1 page, 2 pages, 1,250 pages
function formatAmount(amount: number, unit: GoalUnit) {
    const word = amount === 1 ? unit.slice(0, -1) : unit;
    return `${amount.toLocaleString("en")} ${word}`;
}

// No goals at all, and nothing read this year
function isEmpty(goals: ReadingGoals) {
    return units.every(
        (unit) =>
            periods.every((period) => goals[unit][period].target === null) &&
            goals[unit].year.values.every((value) => !value)
    );
}

interface ReadingGoalProps {
    // The dashboard changes this number after you change your books, so we load the goals again
    refreshKey: number;
}

function ReadingGoal({ refreshKey }: ReadingGoalProps) {
    const [unit, setUnit] = useState<GoalUnit>("pages");
    const [period, setPeriod] = useState<GoalPeriod>("week");
    // null means we're still waiting for the server
    const [goals, setGoals] = useState<ReadingGoals | null>(null);
    const [hasError, setHasError] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    // Loading again keeps the old goals on the screen until the new ones arrive, so nothing flickers
    const loadGoals = useCallback(() => {
        return getGoals()
            .then((data) => {
                setGoals(data);
                setHasError(false);
            })
            .catch(() => setHasError(true));
    }, []);

    useEffect(() => {
        loadGoals();
    }, [loadGoals, refreshKey]);

    async function handleSave(newTarget: number | null) {
        // If this fails, the modal shows the error and stays open
        await saveGoal(unit, period, newTarget);
        await loadGoals();
        setIsEditing(false);
    }

    const modal = isEditing && goals && (
        <GoalModal
            unit={unit}
            period={period}
            target={goals[unit][period].target}
            onSave={handleSave}
            onClose={() => setIsEditing(false)}
        />
    );

    if (hasError) {
        return (
            <DashboardSection title="Reading goal">
                <div className="rounded-xl border border-border bg-card p-6 text-center">
                    <p className="mb-4">We couldn't load your reading goal.</p>
                    <Button size="lg" variant="outline" onClick={loadGoals}>Try again</Button>
                </div>
            </DashboardSection>
        );
    }

    if (!goals) {
        return (
            <DashboardSection title="Reading goal">
                <div className="h-64 animate-pulse rounded-xl bg-secondary/60" aria-label="Loading" />
            </DashboardSection>
        );
    }

    if (isEmpty(goals)) {
        return (
            <DashboardSection title="Reading goal">
                <EmptyState
                    icon={Target}
                    title="Set your first reading goal"
                    description="Choose how many pages or books you want to read each week, month, or year."
                >
                    <Button size="lg" onClick={() => setIsEditing(true)}>Set a goal</Button>
                </EmptyState>
                {modal}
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
                        <Button size="lg" variant="ghost" onClick={() => setIsEditing(true)}>
                            {target ? "Edit goal" : "Set a goal"}
                        </Button>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                        Counts by itself from the progress you save on your books.
                    </p>
                </div>

                <GoalChart period={period} values={values} />
            </div>
            {modal}
        </DashboardSection>
    );
}

export default ReadingGoal;