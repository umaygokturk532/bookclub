import { useState, type FormEvent } from "react";
import UnitSelect from "@/components/books/UnitSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { describePlace } from "@/lib/comments";
import type { ProgressUnit } from "@/types/book";
import type { CommentPlace } from "@/types/comment";

const MAX_TEXT_LENGTH = 2000;

// "NONE" means no spoilers: everyone sees it right away
type PlaceUnit = ProgressUnit | "NONE";

const placeOptions: { value: PlaceUnit; name: string }[] = [
    { value: "NONE", name: "No spoilers" },
    { value: "PAGES", name: "Page" },
    { value: "CHAPTERS", name: "Chapter" },
    { value: "PERCENT", name: "%" },
];

// The number and total to start with for a unit. total is null if we don't know it
export interface StartPlace {
    number: number | null;
    total: number | null;
}

interface CommentFormProps {
    // The name screen readers say for the text box
    label: string;
    placeholder?: string;
    submitLabel: string;
    initialText?: string;
    // Leave out for replies, which have no place of their own. null starts on "No spoilers"
    initialPlace?: CommentPlace | null;
    // For a new comment: the unit to start on, filled in with getStartPlace
    startUnit?: ProgressUnit;
    // The numbers to fill in when you pick a unit, from your own copy
    getStartPlace?: (unit: ProgressUnit) => StartPlace;
    // A new comment's box empties after posting. Edit and reply boxes close instead
    clearAfterSubmit?: boolean;
    autoFocus?: boolean;
    // Throws if it didn't work. Then we show the error and keep what you typed
    onSubmit: (text: string, place: CommentPlace | null) => Promise<void>;
    onCancel?: () => void;
}

const numberClass = "h-9 w-16 px-1.5 text-center sm:px-2.5";

// The box for writing a comment, a reply, or editing one of them
function CommentForm({
    label,
    placeholder,
    submitLabel,
    initialText = "",
    initialPlace,
    startUnit,
    getStartPlace,
    clearAfterSubmit = false,
    autoFocus = false,
    onSubmit,
    onCancel,
}: CommentFormProps) {
    // Replies have no place, so they don't get the "About" line
    const withPlace = initialPlace !== undefined;

    // The numbers to fill in for a unit: the saved place when editing, or your own copy's
    function getNumbers(newUnit: ProgressUnit) {
        const start =
            initialPlace?.unit === newUnit
                ? initialPlace
                : (getStartPlace?.(newUnit) ?? { number: null, total: null });
        const newTotal = newUnit === "PERCENT" ? 100 : start.total;
        return {
            // Inputs always hold text, so we turn numbers into text for them
            number: start.number === null ? "" : String(start.number),
            total: newTotal ? String(newTotal) : "",
            // When we know the total, we don't ask for it. When we don't, we show "of [ ]"
            knowsTotal: Boolean(newTotal),
        };
    }

    const firstUnit: PlaceUnit = initialPlace?.unit ?? startUnit ?? "NONE";
    const first = firstUnit === "NONE" ? null : getNumbers(firstUnit);

    const [text, setText] = useState(initialText);
    const [unit, setUnit] = useState<PlaceUnit>(firstUnit);
    const [number, setNumber] = useState(first?.number ?? "");
    const [total, setTotal] = useState(first?.total ?? "");
    const [knowsTotal, setKnowsTotal] = useState(first?.knowsTotal ?? false);
    const [error, setError] = useState("");
    const [sending, setSending] = useState(false);

    const word = unit === "PAGES" ? "page" : unit === "CHAPTERS" ? "chapter" : "percent";

    // Picking a unit fills in its numbers
    function handleUnitChange(newUnit: PlaceUnit) {
        setUnit(newUnit);
        setError("");
        if (newUnit === "NONE") return;

        const numbers = getNumbers(newUnit);
        setNumber(numbers.number);
        setTotal(numbers.total);
        setKnowsTotal(numbers.knowsTotal);
    }

    // The place you picked, or an error. Number("abc") is NaN, and isInteger says no to that
    function readPlace(): { place: CommentPlace | null } | { error: string } {
        if (!withPlace || unit === "NONE") return { place: null };

        const totalNumber = unit === "PERCENT" ? 100 : Number(total);
        const placeNumber = Number(number);

        if (!Number.isInteger(totalNumber) || totalNumber < 1) {
            return { error: `Type how many ${word}s your book has.` };
        }
        if (!number.trim() || !Number.isInteger(placeNumber) || placeNumber < 0 || placeNumber > totalNumber) {
            return { error: `Type a ${word} from 0 to ${totalNumber}.` };
        }
        return { place: { unit, number: placeNumber, total: totalNumber } };
    }

    // The small line that explains the choice
    function getPlaceNote() {
        if (unit === "NONE") return "Everyone sees this right away, so don't give anything away.";
        const result = readPlace();
        const where = "place" in result && result.place ? describePlace(result.place) : "that part";
        return `Hidden for members who haven't reached ${where}.`;
    }

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        if (!text.trim()) {
            setError("Write something first.");
            return;
        }
        if (text.trim().length > MAX_TEXT_LENGTH) {
            setError(`A comment can be up to ${MAX_TEXT_LENGTH.toLocaleString("en")} characters.`);
            return;
        }
        const result = readPlace();
        if ("error" in result) {
            setError(result.error);
            return;
        }

        setSending(true);
        try {
            await onSubmit(text.trim(), result.place);
            if (clearAfterSubmit) setText("");
        } catch (err) {
            // Keep what you typed, so you can try again
            setError((err as Error).message);
        }
        setSending(false);
    }

    const buttons = (
        <div className="ml-auto flex gap-2">
            {onCancel && (
                <Button type="button" size="lg" variant="outline" onClick={onCancel}>
                    Cancel
                </Button>
            )}
            <Button type="submit" size="lg" disabled={sending}>
                {sending ? "Saving..." : submitLabel}
            </Button>
        </div>
    );

    return (
        <form onSubmit={handleSubmit}>
            <Textarea
                aria-label={label}
                placeholder={placeholder}
                value={text}
                onChange={(e) => setText(e.target.value)}
                autoFocus={autoFocus}
                // About 2 lines high to start with. It can still be scrolled
                rows={2}
                className="min-h-16"
            />

            {withPlace ? (
                <>
                    {/* "About [Page v] [144] (of [320])" and the button. It may wrap on phones */}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                        <span aria-hidden="true">About</span>
                        <UnitSelect
                            label="What part of the book is it about?"
                            value={unit}
                            options={placeOptions}
                            onChange={handleUnitChange}
                        />
                        {unit !== "NONE" && (
                            <Input
                                value={number}
                                onChange={(e) => setNumber(e.target.value)}
                                inputMode="numeric"
                                autoComplete="off"
                                aria-label={
                                    unit === "PERCENT"
                                        ? "Percent it's about"
                                        : unit === "PAGES"
                                          ? "Page it's about"
                                          : "Chapter it's about"
                                }
                                className={numberClass}
                            />
                        )}
                        {unit !== "NONE" && unit !== "PERCENT" && !knowsTotal && (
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
                        {buttons}
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">{getPlaceNote()}</p>
                </>
            ) : (
                <div className="mt-2 flex">{buttons}</div>
            )}

            {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
        </form>
    );
}

export default CommentForm;
