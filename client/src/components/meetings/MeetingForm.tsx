import { useState, type FormEvent, type ReactNode } from "react";
import Modal from "@/components/Modal";
import type { StartPlace } from "@/components/comments/CommentForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProgressUnit } from "@/types/book";
import { getFirstMeetingDate, readMeetingTime, toDateValue, toTimeValue } from "@/lib/meetings";
import { useMeetingFields } from "@/lib/use-meeting-fields";
import type { Meeting, MeetingInput } from "@/types/meeting";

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
    // A new meeting on this day, at 19:00. Leave out for a week from today
    initialDay?: Date;
    // Extra fields at the top, for example choosing the club and the book in the calendar
    extraFields?: ReactNode;
    // Only the form, without its own Modal: the calendar shows it inside its own frame,
    // so a Modal never opens on top of another one
    bare?: boolean;
}

// The form for planning a meeting or changing one, in a Modal
function MeetingForm({ meeting, getStartPlace, onSave, onClose, initialDay, extraFields, bare = false }: MeetingFormProps) {
    const startDate = meeting ? new Date(meeting.startsAt) : getFirstMeetingDate(initialDay);
    const [date, setDate] = useState(toDateValue(startDate));
    const [time, setTime] = useState(toTimeValue(startDate));
    // "Where?" and "Read up to"
    const { fields, read } = useMeetingFields(meeting, getStartPlace);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    // A new date or time clears everyone's answers, so we say so before saving
    const timeChanged = meeting && (date !== toDateValue(startDate) || time !== toTimeValue(startDate));

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        // Changing a meeting without touching the time is fine, also when it has already started
        const checked = readMeetingTime(date, time);
        if ("error" in checked && (!meeting || timeChanged)) {
            setError(checked.error);
            return;
        }
        const result = read();
        if ("error" in result) {
            setError(result.error);
            return;
        }

        setSaving(true);
        try {
            // The same moment as before when the time didn't change, so the answers stay
            const sendAt =
                meeting && !timeChanged ? meeting.startsAt : "startsAt" in checked ? checked.startsAt.toISOString() : "";
            await onSave({ startsAt: sendAt, location: result.location, place: result.place });
        } catch (err) {
            // Keep what you typed, so you can try again
            setError((err as Error).message);
            setSaving(false);
        }
    }

    const form = (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {extraFields}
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

            {fields}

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
    );

    if (bare) return form;
    return (
        <Modal title={meeting ? "Change the meeting" : "Plan a meeting"} onClose={onClose}>
            {form}
        </Modal>
    );
}

export default MeetingForm;
