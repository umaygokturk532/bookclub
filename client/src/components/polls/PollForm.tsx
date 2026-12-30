import { useState, type FormEvent, type ReactNode } from "react";
import { Plus, X } from "lucide-react";
import Modal from "@/components/Modal";
import type { StartPlace } from "@/components/comments/CommentForm";
import DayPicker from "@/components/polls/DayPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dayKey } from "@/lib/calendar";
import { toTimeValue } from "@/lib/meetings";
import { useMeetingFields } from "@/lib/use-meeting-fields";
import type { ProgressUnit } from "@/types/book";
import type { MeetingPoll, PollInput } from "@/types/poll";

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 15;
const MAX_TIMES = 3;

// The browser's own fields, easy to read in dark mode too (scheme-dark makes the picker dark)
const fieldClass = "h-9 w-32 scheme-light dark:scheme-dark";

interface PollFormProps {
    // Leave out to start a new poll
    poll?: MeetingPoll;
    // The totals from your own copy, for "read up to"
    getStartPlace: (unit: ProgressUnit) => StartPlace;
    // Throws if it didn't work. Then we show the error and keep what you chose
    onSave: (input: PollInput) => Promise<void>;
    onClose: () => void;
    // Extra fields at the top, like choosing the club and the book in the calendar
    extraFields?: ReactNode;
    // Only the form, without its own Modal (see MeetingForm)
    bare?: boolean;
}

// "Find a time together": pick some days and one to three times. Every time counts for every day
function PollForm({ poll, getStartPlace, onSave, onClose, extraFields, bare = false }: PollFormProps) {
    // When changing a poll, start with its days and times
    const [days, setDays] = useState<string[]>(() =>
        poll ? [...new Set(poll.options.map((o) => dayKey(new Date(o.startsAt))))] : []
    );
    const [times, setTimes] = useState<string[]>(() =>
        poll ? [...new Set(poll.options.map((o) => toTimeValue(new Date(o.startsAt))))].slice(0, MAX_TIMES) : ["19:00"]
    );
    const { fields, read } = useMeetingFields(poll, getStartPlace);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    // Every day with every time, in your own time zone. Times that are already over are left out.
    // "Now" is taken once when the form opens, so the count doesn't jump while you choose
    const [now] = useState(() => Date.now());
    const options = [
        ...new Set(
            days.flatMap((day) =>
                times
                    .filter(Boolean)
                    .map((time) => new Date(`${day}T${time}`))
                    .filter((date) => !Number.isNaN(date.getTime()) && date.getTime() > now)
                    .map((date) => date.toISOString())
            )
        ),
    ].sort();
    const validTimes = times.filter(Boolean).length;

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        if (days.length === 0) {
            setError("Tap the days that could work.");
            return;
        }
        if (options.length < MIN_OPTIONS) {
            setError(`Pick at least ${MIN_OPTIONS} times to choose from, for example 2 days.`);
            return;
        }
        if (options.length > MAX_OPTIONS) {
            setError(`That's a lot to answer. Pick at most ${MAX_OPTIONS} options, with fewer days or times.`);
            return;
        }
        const result = read();
        if ("error" in result) {
            setError(result.error);
            return;
        }

        setSaving(true);
        try {
            await onSave({ startsAts: options, location: result.location, place: result.place });
        } catch (err) {
            // Keep what you chose, so you can try again
            setError((err as Error).message);
            setSaving(false);
        }
    }

    const form = (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {extraFields}

            <div>
                <p className="mb-1.5 text-sm font-medium">Which days?</p>
                <DayPicker selected={days} onChange={setDays} />
            </div>

            <div>
                <p className="mb-1.5 text-sm font-medium" id="poll-times">
                    What time?
                </p>
                <div className="flex flex-col gap-2" role="group" aria-labelledby="poll-times">
                    {times.map((time, i) => (
                        <div key={i} className="flex items-center gap-2">
                            <Input
                                type="time"
                                value={time}
                                aria-label={`Time ${i + 1}`}
                                onChange={(e) => setTimes(times.map((t, j) => (j === i ? e.target.value : t)))}
                                className={fieldClass}
                            />
                            {times.length > 1 && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Remove time ${i + 1}`}
                                    onClick={() => setTimes(times.filter((_, j) => j !== i))}
                                >
                                    <X />
                                </Button>
                            )}
                        </div>
                    ))}
                    {times.length < MAX_TIMES && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="self-start"
                            onClick={() => setTimes([...times, "19:00"])}
                        >
                            <Plus aria-hidden="true" />
                            Add another time
                        </Button>
                    )}
                </div>
            </div>

            {/* "4 days × 2 times = 8 options" */}
            <p
                className={`text-sm ${options.length > MAX_OPTIONS ? "text-destructive" : "text-muted-foreground"}`}
                aria-live="polite"
            >
                {days.length} {days.length === 1 ? "day" : "days"} × {validTimes} {validTimes === 1 ? "time" : "times"} ={" "}
                {options.length} {options.length === 1 ? "option" : "options"}
                {options.length > MAX_OPTIONS && ` · at most ${MAX_OPTIONS}, please`}
            </p>

            {fields}

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex justify-end gap-2">
                <Button type="button" size="lg" variant="ghost" onClick={onClose}>
                    Cancel
                </Button>
                <Button type="submit" size="lg" disabled={saving}>
                    {saving ? "Saving..." : poll ? "Save changes" : "Ask the club"}
                </Button>
            </div>
        </form>
    );

    if (bare) return form;
    return (
        <Modal title={poll ? "Change the days and times" : "Find a time together"} onClose={onClose}>
            {form}
        </Modal>
    );
}

export default PollForm;
