import { useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getFirstMeetingDate, readMeetingTime, toDateValue, toTimeValue } from "@/lib/meetings";

// The browser's own fields, easy to read in dark mode too (scheme-dark makes the picker dark)
const fieldClass = "h-9 scheme-light dark:scheme-dark";

interface SuggestTimeFormProps {
    // Throws if it didn't work. Then we show the error and keep what you typed
    onSave: (startsAt: string) => Promise<void>;
    onClose: () => void;
    // Only the form, without its own Modal (see MeetingForm)
    bare?: boolean;
}

// A small form with only a date and a time, for suggesting another time for a meeting.
// The same rules and red error texts as planning one
function SuggestTimeForm({ onSave, onClose, bare = false }: SuggestTimeFormProps) {
    const first = getFirstMeetingDate();
    const [date, setDate] = useState(toDateValue(first));
    const [time, setTime] = useState(toTimeValue(first));
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        const checked = readMeetingTime(date, time);
        if ("error" in checked) {
            setError(checked.error);
            return;
        }

        setSaving(true);
        try {
            await onSave(checked.startsAt.toISOString());
        } catch (err) {
            // Friendly errors from the server, like "Someone already suggested that time."
            setError((err as Error).message);
            setSaving(false);
        }
    }

    const form = (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="suggest-date">Date</Label>
                    <Input
                        id="suggest-date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className={fieldClass}
                    />
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="suggest-time">Time</Label>
                    <Input
                        id="suggest-time"
                        type="time"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        className={fieldClass}
                    />
                </div>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex justify-end gap-2">
                <Button type="button" size="lg" variant="ghost" onClick={onClose}>
                    Cancel
                </Button>
                <Button type="submit" size="lg" disabled={saving}>
                    {saving ? "Saving..." : "Suggest"}
                </Button>
            </div>
        </form>
    );

    if (bare) return form;
    return (
        <Modal title="Suggest another time" onClose={onClose}>
            {form}
        </Modal>
    );
}

export default SuggestTimeForm;
