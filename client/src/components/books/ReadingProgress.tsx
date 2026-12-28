import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeProgress, getEmptyProgress } from "@/lib/progress";
import type { MyBook, ProgressUnit } from "@/types/book";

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

    const [unit, setUnit] = useState<ProgressUnit>(progress.unit);
    const saved = describeProgress(progress, unit);
    const [current, setCurrent] = useState(toText(saved.current));
    const [total, setTotal] = useState(toText(saved.total));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [askFinished, setAskFinished] = useState(false);

    const isPages = unit === "PAGES";
    const word = isPages ? "page" : "chapter";

    // Switching fills in the numbers you saved before for the other unit
    function switchUnit() {
        const newUnit = isPages ? "CHAPTERS" : "PAGES";
        const numbers = describeProgress(progress, newUnit);
        setUnit(newUnit);
        setCurrent(toText(numbers.current));
        setTotal(toText(numbers.total));
        setError("");
    }

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        // Number("abc") is NaN, and isInteger says no to that
        const currentNumber = Number(current);
        const totalNumber = Number(total);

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
                    You're on the last {word}! Did you finish it?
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
            <div className="flex items-center justify-center gap-2 text-sm">
                <label htmlFor="current-progress">{isPages ? "Page" : "Chapter"}</label>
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
                    aria-label={isPages ? "Pages in your book" : "Chapters in your book"}
                    className="h-9 w-16 text-center"
                />
                <Button type="submit" size="lg" disabled={saving}>
                    {saving ? "Saving..." : "Save"}
                </Button>
            </div>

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

            <button
                type="button"
                className="mt-2 cursor-pointer text-xs text-muted-foreground underline hover:text-foreground"
                onClick={switchUnit}
            >
                {isPages ? "Track by chapters instead" : "Track by pages instead"}
            </button>
        </form>
    );
}

export default ReadingProgress;
