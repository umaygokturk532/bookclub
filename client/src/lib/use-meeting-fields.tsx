import { useId, useState } from "react";
import UnitSelect from "@/components/books/UnitSelect";
import type { StartPlace } from "@/components/comments/CommentForm";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProgressUnit } from "@/types/book";
import type { CommentPlace } from "@/types/comment";

const MAX_LOCATION_LENGTH = 200;

// "NONE" means no "read up to"
type PlaceUnit = ProgressUnit | "NONE";

const placeOptions: { value: PlaceUnit; name: string }[] = [
    { value: "NONE", name: "Nothing" },
    { value: "PAGES", name: "Page" },
    { value: "CHAPTERS", name: "Chapter" },
    { value: "PERCENT", name: "%" },
];

// "Where?" and "Read up to", the same in the meeting form and the "find a time" form.
// Gives back the fields to show, and read(): what to save, or a red error text.
// initial: what a meeting or poll already has, when you change it
export function useMeetingFields(
    initial: { location: string | null; place: CommentPlace | null } | undefined,
    getStartPlace: (unit: ProgressUnit) => StartPlace
) {
    const id = useId();
    const [location, setLocation] = useState(initial?.location ?? "");
    const [unit, setUnit] = useState<PlaceUnit>(initial?.place?.unit ?? "NONE");
    const [number, setNumber] = useState(initial?.place ? String(initial.place.number) : "");
    // Only used when we don't know the total and ask for it
    const [total, setTotal] = useState("");

    const word = unit === "PAGES" ? "page" : unit === "CHAPTERS" ? "chapter" : "percent";
    // The saved total when changing it, else the one from your own copy. null: we ask for it
    function getKnownTotal() {
        if (unit === "PERCENT") return 100;
        if (unit === "NONE") return null;
        if (unit === initial?.place?.unit) return initial.place.total;
        return getStartPlace(unit).total;
    }
    const knownTotal = getKnownTotal();

    function handleUnitChange(newUnit: PlaceUnit) {
        setUnit(newUnit);
        if (newUnit === "NONE" || newUnit === initial?.place?.unit) return;
        // Start with your own place, and the total from your own copy
        const start = getStartPlace(newUnit);
        setNumber(start.number === null ? "" : String(start.number));
    }

    // What to save, or an error. Number("abc") is NaN, and isInteger says no to that
    function read(): { location: string; place: CommentPlace | null } | { error: string } {
        if (location.trim().length > MAX_LOCATION_LENGTH) {
            return { error: `Keep the place to ${MAX_LOCATION_LENGTH} characters or less.` };
        }
        if (unit === "NONE") return { location: location.trim(), place: null };
        const totalNumber = unit === "PERCENT" ? 100 : Number(knownTotal ?? total);
        const placeNumber = Number(number);
        if (!Number.isInteger(totalNumber) || totalNumber < 1) return { error: `Type how many ${word}s your book has.` };
        if (!number.trim() || !Number.isInteger(placeNumber) || placeNumber < 0 || placeNumber > totalNumber) {
            return { error: `Type a ${word} from 0 to ${totalNumber}.` };
        }
        return { location: location.trim(), place: { unit, number: placeNumber, total: totalNumber } };
    }

    const fields = (
        <>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-location`}>Where? (optional)</Label>
                <Input
                    id={`${id}-location`}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="A place or a video call link"
                    autoComplete="off"
                    className="h-9"
                />
            </div>

            <div className="flex flex-col gap-1.5">
                <span id={`${id}-read`} className="text-sm font-medium">
                    Read up to (optional)
                </span>
                {/* The same dropdown and number fields as comments */}
                <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-labelledby={`${id}-read`}>
                    <UnitSelect
                        label="Read up to"
                        value={unit}
                        options={placeOptions}
                        onChange={handleUnitChange}
                        className="rounded-lg border-border"
                    />
                    {unit !== "NONE" && (
                        <Input
                            value={number}
                            onChange={(e) => setNumber(e.target.value)}
                            inputMode="numeric"
                            autoComplete="off"
                            aria-label={unit === "PERCENT" ? "Percent" : unit === "PAGES" ? "Page" : "Chapter"}
                            className="h-9 w-20 text-center"
                        />
                    )}
                    {unit !== "NONE" && unit !== "PERCENT" && !knownTotal && (
                        <>
                            <span aria-hidden="true">of</span>
                            <Input
                                value={total}
                                onChange={(e) => setTotal(e.target.value)}
                                inputMode="numeric"
                                autoComplete="off"
                                aria-label={unit === "PAGES" ? "Pages in your book" : "Chapters in your book"}
                                className="h-9 w-20 text-center"
                            />
                        </>
                    )}
                </div>
            </div>
        </>
    );

    return { fields, read };
}
