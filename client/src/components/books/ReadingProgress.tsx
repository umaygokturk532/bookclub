import { useState, type FormEvent } from "react";
import ToggleGroup from "@/components/dashboard/ToggleGroup";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeProgress, getEmptyProgress } from "@/lib/progress";
import type { MyBook, ProgressUnit } from "@/types/book";

// The names on the tabs, and what the server calls them
const unitNames: Record<string, ProgressUnit> = {
    Pages: "PAGES",
    Chapters: "CHAPTERS",
    "%": "PERCENT",
};

interface ReadingProgressProps {
    book: MyBook;
    onSave: (unit: ProgressUnit, current: number, total: number) => Promise<void>;
    onFinish: () => void;
}

// Inputs always hold text, so we turn the saved numbers into text for them
function toText(number: number | null) {
    return number ? String(number) : "";
}

function ReadingProgress({ book, onSave, onFinish }: ReadingProgressProps) {
    // A book you've just added has no progress yet
    const progress = book.progress ?? getEmptyProgress(book.pageCount);
    // ?? null: an older server doesn't send suggestedChapters yet
    const suggestedChapters = book.suggestedChapters ?? null;
    // Only suggest a chapter count if you haven't saved your own
    const showSuggestion = !progress.totalChapters && suggestedChapters !== null;

    // The numbers to put in the inputs for one unit
    const getInputs = (newUnit: ProgressUnit) => {
        const numbers = describeProgress(progress, newUnit);
        const total = newUnit === "CHAPTERS" && showSuggestion ? suggestedChapters : numbers.total;
        return { current: toText(numbers.current), total: toText(total) };
    };

    // It opens on the unit you saved last
    const [unit, setUnit] = useState<ProgressUnit>(progress.unit);
    const [current, setCurrent] = useState(() => getInputs(progress.unit).current);
    const [total, setTotal] = useState(() => getInputs(progress.unit).total);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [askFinished, setAskFinished] = useState(false);

    const saved = describeProgress(progress, unit);
    const isPercent = unit === "PERCENT";
    const word = unit === "PAGES" ? "page" : "chapter";
    const tabName = Object.keys(unitNames).find((name) => unitNames[name] === unit)!;

    // Switching shows the numbers saved for that unit
    function handleUnitChange(name: string) {
        const newUnit = unitNames[name];
        const inputs = getInputs(newUnit);
        setUnit(newUnit);
        setCurrent(inputs.current);
        setTotal(inputs.total);
        setError("");
    }

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        // Number("abc") is NaN, and isInteger says no to that.
        // A percent is always out of 100, so it has no second input
        const currentNumber = Number(current);
        const totalNumber = isPercent ? 100 : Number(total);

        if (isPercent) {
            if (!current.trim() || !Number.isInteger(currentNumber) || currentNumber < 0 || currentNumber > 100) {
                setError("Type a percent from 0 to 100.");
                return;
            }
        } else {
            if (!Number.isInteger(totalNumber) || totalNumber < 1) {
                setError(`Type how many ${word}s your book has.`);
                return;
            }
            if (!current.trim()) {
                setError(`Type the ${word} you're on.`);
                return;
            }
            if (!Number.isInteger(currentNumber) || currentNumber < 0 || currentNumber > totalNumber) {
                setError(`Type a ${word} from 0 to ${totalNumber}.`);
                return;
            }
        }

        setSaving(true);

        try {
            await onSave(unit, currentNumber, totalNumber);
            setAskFinished(currentNumber === totalNumber);
        } catch (err) {
            setError((err as Error).message);
        }
        setSaving(false);
    }

    if (askFinished) {
        return (
            <div className="rounded-xl bg-card p-4 text-card-foreground">
                <p className="mb-3 font-semibold">
                    {isPercent ? "You're at 100%!" : `You're on the last ${word}!`} Did you
                    finish it?
                </p>
                <div className="flex justify-center gap-3">
                    <Button size="lg" onClick={onFinish}>
                        Yes, I finished
                    </Button>
                    <Button size="lg" variant="outline" onClick={() => setAskFinished(false)}>
                        Not yet
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="rounded-xl bg-card p-4 text-card-foreground">
            <div className="mb-3 flex justify-center">
                <ToggleGroup
                    label="Track by"
                    options={Object.keys(unitNames)}
                    value={tabName}
                    onChange={handleUnitChange}
                />
            </div>

            <div className="flex items-center justify-center gap-2 text-sm">
                {isPercent ? (
                    <>
                        <Input
                            id="current-progress"
                            value={current}
                            onChange={(e) => setCurrent(e.target.value)}
                            inputMode="numeric"
                            autoComplete="off"
                            aria-label="Percent read"
                            className="h-9 w-16 text-center"
                        />
                        <span aria-hidden="true">%</span>
                    </>
                ) : (
                    <>
                        <label htmlFor="current-progress">{unit === "PAGES" ? "Page" : "Chapter"}</label>
                        <Input
                            id="current-progress"
                            value={current}
                            onChange={(e) => setCurrent(e.target.value)}
                            inputMode="numeric"
                            autoComplete="off"
                            className="h-9 w-16 text-center"
                        />
                        <label htmlFor="total-progress">of</label>
                        <Input
                            id="total-progress"
                            value={total}
                            onChange={(e) => setTotal(e.target.value)}
                            inputMode="numeric"
                            autoComplete="off"
                            aria-label={unit === "PAGES" ? "Pages in your book" : "Chapters in your book"}
                            className="h-9 w-16 text-center"
                        />
                    </>
                )}
                <Button type="submit" size="lg" disabled={saving}>
                    {saving ? "Saving..." : "Save"}
                </Button>
            </div>

            {unit === "CHAPTERS" && showSuggestion && (
                <p className="mt-2 text-xs text-muted-foreground">
                    Other readers say {suggestedChapters} chapters. Change it if yours is different.
                </p>
            )}
            {/* Without a page count we can't turn chapters or percent into pages for the goal */}
            {unit !== "PAGES" && !progress.totalPages && (
                <p className="mt-2 text-xs text-muted-foreground">
                    Add the page count under Pages, so this counts toward your reading goal.
                </p>
            )}

            {error && <p className="mt-2 text-sm text-destructive">{error}</p>}

            <div className="mt-3 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                    <div
                        className="h-full rounded-full bg-primary transition-[width] duration-500"
                        style={{ width: `${saved.percent}%` }}
                    />
                </div>
                <span className="text-xs text-muted-foreground">{saved.percent}% read</span>
            </div>
        </form>
    );
}

export default ReadingProgress;
