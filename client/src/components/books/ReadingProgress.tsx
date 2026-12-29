import { useState, type FormEvent } from "react";
import UnitSelect from "@/components/books/UnitSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeProgress, getEmptyProgress } from "@/lib/progress";
import type { MyBook, ProgressUnit } from "@/types/book";

// The words in the dropdown, and what the server calls them
const unitNames: { value: ProgressUnit; name: string }[] = [
    { value: "PAGES", name: "Page" },
    { value: "CHAPTERS", name: "Chapter" },
    { value: "PERCENT", name: "%" },
];

// Narrower on phones with less padding, so a 4-digit page number still fits on one line
const numberClass = "h-9 w-14 px-1.5 text-center sm:w-16 sm:px-2.5";

interface ReadingProgressProps {
    book: MyBook;
    onSave: (unit: ProgressUnit, current: number, total: number) => Promise<void>;
    onFinish: () => void;
    // On the book pages the card around it already has a progress bar and padding,
    // so the box leaves out its own
    inCard?: boolean;
}

// Inputs always hold text, so we turn the saved numbers into text for them
function toText(number: number | null) {
    return number ? String(number) : "";
}

function ReadingProgress({ book, onSave, onFinish, inCard = false }: ReadingProgressProps) {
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
    const boxClass = inCard ? "pt-2" : "rounded-xl bg-card p-4 text-card-foreground";

    // Switching shows the numbers saved for that unit. Nothing is saved until you press Save
    function handleUnitChange(newUnit: ProgressUnit) {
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
            <div className={boxClass}>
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
        <form onSubmit={handleSubmit} className={boxClass}>
            {/* One line: [Page v] [144] of [320] [Save]. Smaller gaps on phones, so it fits */}
            <div className="flex items-center justify-center gap-1 text-sm sm:gap-2">
                <UnitSelect
                    label="Track by"
                    value={unit}
                    options={unitNames}
                    onChange={handleUnitChange}
                />
                <Input
                    value={current}
                    onChange={(e) => setCurrent(e.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label={
                        isPercent ? "Percent read" : unit === "PAGES" ? "Page you're on" : "Chapter you're on"
                    }
                    className={numberClass}
                />
                {!isPercent && (
                    <>
                        <span aria-hidden="true">of</span>
                        <Input
                            value={total}
                            onChange={(e) => setTotal(e.target.value)}
                            inputMode="numeric"
                            autoComplete="off"
                            aria-label={unit === "PAGES" ? "Pages in your book" : "Chapters in your book"}
                            className={numberClass}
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
                    Pick Page and add the page count, so this counts toward your reading goal.
                </p>
            )}

            {error && <p className="mt-2 text-sm text-destructive">{error}</p>}

            {!inCard && (
                <div className="mt-3 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                        <div
                            className="h-full rounded-full bg-primary transition-[width] duration-500"
                            style={{ width: `${saved.percent}%` }}
                        />
                    </div>
                    <span className="text-xs text-muted-foreground">{saved.percent}% read</span>
                </div>
            )}
        </form>
    );
}

export default ReadingProgress;
