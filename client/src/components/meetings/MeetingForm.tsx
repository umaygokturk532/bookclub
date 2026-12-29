import { useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import UnitSelect from "@/components/books/UnitSelect";
import type { StartPlace } from "@/components/comments/CommentForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProgressUnit } from "@/types/book";
import type { CommentPlace } from "@/types/comment";
import type { Meeting, MeetingInput } from "@/types/meeting";

const MAX_LOCATION_LENGTH = 200;
const MAX_AHEAD_MS = 2 * 365 * 24 * 60 * 60 * 1000;

// "NONE" means no "read up to"
type PlaceUnit = ProgressUnit | "NONE";

const placeOptions: { value: PlaceUnit; name: string }[] = [
    { value: "NONE", name: "Nothing" },
    { value: "PAGES", name: "Page" },
    { value: "CHAPTERS", name: "Chapter" },
    { value: "PERCENT", name: "%" },
];

// The browser's date and time fields need "2027-01-10" and "19:00", in your own time zone
const pad = (n: number) => String(n).padStart(2, "0");
function toDateValue(date: Date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function toTimeValue(date: Date) {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// A new meeting starts a week from today at 19:00
function getFirstDate() {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    date.setHours(19, 0, 0, 0);
    return date;
}

// The browser's own fields, easy to read in dark mode too (scheme-dark makes the picker dark)
const fieldClass = "h-9 scheme-light dark:scheme-dark";

interface MeetingFormProps {
    // Leave out to plan a new meeting
    meeting?: Meeting;
    // The totals from your own copy, for "read up to"
    getStartPlace: (unit: ProgressUnit) => StartPlace;
    // Throws if it didn't work. Then we show the error and keep what you typed
    onSave: (input: MeetingInput) => Promise<void>;
    onClose: () => void;
}

// The form for planning a meeting or changing one, in a Modal
function MeetingForm({ meeting, getStartPlace, onSave, onClose }: MeetingFormProps) {
    const startDate = meeting ? new Date(meeting.startsAt) : getFirstDate();
    const [date, setDate] = useState(toDateValue(startDate));
    const [time, setTime] = useState(toTimeValue(startDate));
    const [location, setLocation] = useState(meeting?.location ?? "");
    const [unit, setUnit] = useState<PlaceUnit>(meeting?.place?.unit ?? "NONE");
    const [number, setNumber] = useState(meeting?.place ? String(meeting.place.number) : "");
    // Only used when we don't know the total and ask for it
    const [total, setTotal] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    // A new date or time clears everyone's answers, so we say so before saving
    const timeChanged = meeting && (date !== toDateValue(startDate) || time !== toTimeValue(startDate));
    const word = unit === "PAGES" ? "page" : unit === "CHAPTERS" ? "chapter" : "percent";
    // The meeting's own total when editing it, else the one from your own copy. null: we ask for it
    function getKnownTotal() {
        if (unit === "PERCENT") return 100;
        if (unit === "NONE") return null;
        if (unit === meeting?.place?.unit) return meeting.place.total;
        return getStartPlace(unit).total;
    }
    const knownTotal = getKnownTotal();

    function handleUnitChange(newUnit: PlaceUnit) {
        setUnit(newUnit);
        setError("");
        if (newUnit === "NONE" || newUnit === meeting?.place?.unit) return;
        // Start with your own place, and the total from your own copy
        const start = getStartPlace(newUnit);
        setNumber(start.number === null ? "" : String(start.number));
    }

    // The "read up to" place, or an error. Number("abc") is NaN, and isInteger says no to that
    function readPlace(): { place: CommentPlace | null } | { error: string } {
        if (unit === "NONE") return { place: null };
        const totalNumber = unit === "PERCENT" ? 100 : Number(knownTotal ?? total);
        const placeNumber = Number(number);
        if (!Number.isInteger(totalNumber) || totalNumber < 1) return { error: `Type how many ${word}s your book has.` };
        if (!number.trim() || !Number.isInteger(placeNumber) || placeNumber < 0 || placeNumber > totalNumber) {
            return { error: `Type a ${word} from 0 to ${totalNumber}.` };
        }
        return { place: { unit, number: placeNumber, total: totalNumber } };
    }

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        // "2027-01-10T19:00" is read in your own time zone
        const startsAt = new Date(`${date}T${time}`);
        if (!date || !time || Number.isNaN(startsAt.getTime())) {
            setError("Pick a date and a time.");
            return;
        }
        // Changing a meeting without touching the time is fine, also when it has already started
        if (!meeting || timeChanged) {
            if (startsAt.getTime() <= Date.now()) {
                setError("Pick a time in the future.");
                return;
            }
            if (startsAt.getTime() > Date.now() + MAX_AHEAD_MS) {
                setError("Pick a date within the next 2 years.");
                return;
            }
        }
        if (location.trim().length > MAX_LOCATION_LENGTH) {
            setError(`Keep the place to ${MAX_LOCATION_LENGTH} characters or less.`);
            return;
        }
        const result = readPlace();
        if ("error" in result) {
            setError(result.error);
            return;
        }

        setSaving(true);
        try {
            // The same moment as before when the time didn't change, so the answers stay
            const sendAt = meeting && !timeChanged ? meeting.startsAt : startsAt.toISOString();
            await onSave({ startsAt: sendAt, location: location.trim(), place: result.place });
        } catch (err) {
            // Keep what you typed, so you can try again
            setError((err as Error).message);
            setSaving(false);
        }
    }

    return (
        <Modal title={meeting ? "Change the meeting" : "Plan a meeting"} onClose={onClose}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="meeting-date">Date</Label>
                        <Input
                            id="meeting-date"
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            className={fieldClass}
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="meeting-time">Time</Label>
                        <Input
                            id="meeting-time"
                            type="time"
                            value={time}
                            onChange={(e) => setTime(e.target.value)}
                            className={fieldClass}
                        />
                    </div>
                </div>
                {timeChanged && (
                    <p className="-mt-2 text-xs text-muted-foreground">
                        A new date or time clears everyone's answers, because people may not be free any more.
                    </p>
                )}

                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="meeting-location">Where? (optional)</Label>
                    <Input
                        id="meeting-location"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="A place or a video call link"
                        autoComplete="off"
                        className="h-9"
                    />
                </div>

                <div className="flex flex-col gap-1.5">
                    <span id="meeting-read-label" className="text-sm font-medium">
                        Read up to (optional)
                    </span>
                    {/* The same dropdown and number fields as comments */}
                    <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-labelledby="meeting-read-label">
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

                {error && <p className="text-sm text-destructive">{error}</p>}

                <div className="flex justify-end gap-2">
                    <Button type="button" size="lg" variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" size="lg" disabled={saving}>
                        {saving ? "Saving..." : meeting ? "Save changes" : "Plan meeting"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export default MeetingForm;
