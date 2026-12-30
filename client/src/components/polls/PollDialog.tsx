import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import Modal from "@/components/Modal";
import UserAvatar from "@/components/UserAvatar";
import type { StartPlace } from "@/components/comments/CommentForm";
import GreenCheck from "@/components/meetings/GreenCheck";
import PollForm from "@/components/polls/PollForm";
import { Button } from "@/components/ui/button";
import { dayKey, formatTime } from "@/lib/calendar";
import { announce } from "@/lib/meeting-events";
import { formatMeetingTime, getCalendarMeetings, MEETING_LENGTH_MS } from "@/lib/meetings";
import { savePollAnswers, setPollTime, stopPoll, updatePoll } from "@/lib/polls";
import type { ProgressUnit } from "@/types/book";
import type { CalendarMeeting, Meeting, MeetingPerson } from "@/types/meeting";
import type { MeetingPoll, PollAnswer, PollOption } from "@/types/poll";

// The most the calendar gives at once, for "Close to Sunday Pages at 18:00"
const MAX_RANGE_MS = 62 * 24 * 60 * 60 * 1000;

// What the dialog shows. Questions and forms replace the list, and "Back" returns to it
type View =
    | { kind: "answers" }
    | { kind: "set"; option: PollOption }
    | { kind: "leave" }
    | { kind: "edit" }
    | { kind: "stop" };

// Small overlapping pictures of who can come. "If needed" looks paler. Names on hover and
// for screen readers
function WhoCanCome({ option }: { option: PollOption }) {
    const people: { person: MeetingPerson; maybe: boolean }[] = [
        ...option.works.map((person) => ({ person, maybe: false })),
        ...option.ifNeeded.map((person) => ({ person, maybe: true })),
    ];
    if (people.length === 0) return null;
    const names = [
        ...option.works.map((p) => p.name),
        ...option.ifNeeded.map((p) => `${p.name} (if needed)`),
    ].join(", ");
    return (
        <div className="flex -space-x-1.5" title={names}>
            {people.slice(0, 6).map(({ person, maybe }) => (
                <div key={person.id} className={`rounded-full ring-2 ring-card ${maybe ? "opacity-45" : ""}`} aria-hidden="true">
                    <UserAvatar name={person.name} image={person.image} size="xs" />
                </div>
            ))}
            <span className="sr-only">Can come: {names}</span>
        </div>
    );
}

interface PollDialogProps {
    clubId: string;
    bookId: string;
    poll: MeetingPoll;
    getStartPlace: (unit: ProgressUnit) => StartPlace;
    // After saving answers or changing the poll
    onPollChange: (poll: MeetingPoll | null) => void;
    // After a time was set: the new meeting
    onMeetingSet: (meeting: Meeting) => void;
    onClose: () => void;
}

// "Find a time": one row for each time, grouped by day, with Works and If needed. One button
// saves everything together. The planner (or anyone, for a time that works for everyone)
// can make a time the meeting
function PollDialog({ clubId, bookId, poll, getStartPlace, onPollChange, onMeetingSet, onClose }: PollDialogProps) {
    const [view, setView] = useState<View>(poll.allOver && poll.canEdit ? { kind: "edit" } : { kind: "answers" });
    // Your marks before saving: optionId → Works, If needed, or nothing
    const saved = Object.fromEntries(poll.options.map((o) => [o.id, o.yourAnswer]));
    const [draft, setDraft] = useState<Record<string, PollAnswer | null>>(saved);
    const [error, setError] = useState("");
    const [working, setWorking] = useState(false);
    // Your other meetings you're going to, for "Close to Sunday Pages at 18:00"
    const [myMeetings, setMyMeetings] = useState<CalendarMeeting[]>([]);

    const isChanged = poll.options.some((o) => (draft[o.id] ?? null) !== (o.yourAnswer ?? null)) || !poll.youAnswered;
    // Only ask about unsaved changes when there's something to lose
    const hasUnsaved = poll.options.some((o) => (draft[o.id] ?? null) !== (o.yourAnswer ?? null));

    useEffect(() => {
        if (poll.options.length === 0) return;
        const first = new Date(poll.options[0].startsAt).getTime() - MEETING_LENGTH_MS;
        const last = new Date(poll.options[poll.options.length - 1].startsAt).getTime() + MEETING_LENGTH_MS;
        getCalendarMeetings(new Date(first), new Date(Math.min(last, first + MAX_RANGE_MS)))
            .then((list) => setMyMeetings(list.filter((m) => m.yourAnswer === "GOING")))
            // Only a hint: without it, the rows just don't say it
            .catch(() => {});
    }, [poll.options]);

    function mark(optionId: string, answer: PollAnswer) {
        // Only one on at a time, and clicking it again takes it off
        setDraft((current) => ({ ...current, [optionId]: current[optionId] === answer ? null : answer }));
    }

    function markAll(answer: PollAnswer | null) {
        setDraft(Object.fromEntries(poll.options.map((o) => [o.id, answer])));
    }

    async function run(job: () => Promise<void>) {
        setError("");
        setWorking(true);
        try {
            await job();
        } catch (err) {
            setError((err as Error).message);
        }
        setWorking(false);
    }

    function handleSave() {
        run(async () => {
            const votes = poll.options
                .filter((o) => draft[o.id])
                .map((o) => ({ optionId: o.id, answer: draft[o.id] as PollAnswer }));
            const fresh = await savePollAnswers(clubId, bookId, votes);
            onPollChange(fresh);
            setDraft(Object.fromEntries(fresh.options.map((o) => [o.id, o.yourAnswer])));
            announce("meetings-changed");
        });
    }

    // Another meeting you're going to, less than 3 hours before or after this time
    function getCloseMeeting(option: PollOption) {
        const time = new Date(option.startsAt).getTime();
        return myMeetings.find((m) => Math.abs(new Date(m.startsAt).getTime() - time) < MEETING_LENGTH_MS);
    }

    // Grouped by day, in your own time zone
    const days: { key: string; options: PollOption[] }[] = [];
    for (const option of poll.options) {
        const key = dayKey(new Date(option.startsAt));
        const day = days.find((d) => d.key === key);
        if (day) day.options.push(option);
        else days.push({ key, options: [option] });
    }

    function renderOption(option: PollOption) {
        const answer = draft[option.id] ?? null;
        const isBest = option.id === poll.bestOptionId;
        const close = getCloseMeeting(option);
        const markButton = (value: PollAnswer, label: string) => (
            <button
                type="button"
                aria-pressed={answer === value}
                aria-label={`${label}, ${formatMeetingTime(option.startsAt)}`}
                onClick={() => mark(option.id, value)}
                className={`min-h-9 flex-1 cursor-pointer rounded-lg border px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring sm:flex-none ${
                    answer === value ? "border-primary bg-primary/15" : "border-border hover:bg-secondary"
                }`}
            >
                {label}
            </button>
        );

        return (
            <li
                key={option.id}
                className={`rounded-lg p-2.5 ${option.everyone ? "border border-success/60 bg-success/10" : ""}`}
            >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium">{formatTime(option.startsAt)}</span>
                    {option.everyone ? (
                        <span className="flex items-center gap-1 text-xs font-semibold">
                            <GreenCheck className="h-4 w-4" />
                            Works for everyone
                        </span>
                    ) : (
                        isBest && (
                            <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold">Best so far</span>
                        )
                    )}
                    <span className="ml-auto">
                        <WhoCanCome option={option} />
                    </span>
                </div>
                {close && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Close to {close.club.name} at {formatTime(close.startsAt)}
                    </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                    {markButton("WORKS", "Works")}
                    {markButton("IF_NEEDED", "If needed")}
                    {option.canSet && (
                        <Button
                            size="sm"
                            variant="ghost"
                            className="sm:ml-auto"
                            onClick={() => setView({ kind: "set", option })}
                        >
                            Set this time
                        </Button>
                    )}
                </div>
            </li>
        );
    }

    // Asks first: "Set Sun, 10 Jan at 19:00? 4 can come, 1 can't."
    function renderSet(option: PollOption) {
        const canCome = [...option.works, ...option.ifNeeded].map((p) => p.id);
        const cant = poll.answeredIds.filter((id) => !canCome.includes(id)).length;
        return (
            <div>
                <p className="text-sm">
                    Set {formatMeetingTime(option.startsAt)}? {canCome.length} can come, {cant} can't.
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                    It becomes a normal meeting and the other times are gone.
                </p>
                {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
                <div className="mt-5 flex justify-end gap-2">
                    <Button size="lg" variant="ghost" onClick={() => setView({ kind: "answers" })}>
                        Back
                    </Button>
                    <Button
                        size="lg"
                        disabled={working}
                        onClick={() =>
                            run(async () => {
                                onMeetingSet(await setPollTime(clubId, bookId, option.id));
                                announce("meetings-changed");
                                onClose();
                            })
                        }
                    >
                        Set this time
                    </Button>
                </div>
            </div>
        );
    }

    function renderAnswers() {
        if (poll.allOver) {
            return (
                <div>
                    <p className="text-sm">All these times are over.</p>
                    {poll.canEdit ? (
                        <Button size="lg" className="mt-4" onClick={() => setView({ kind: "edit" })}>
                            Pick new days
                        </Button>
                    ) : (
                        <p className="mt-1 text-sm text-muted-foreground">
                            {poll.createdBy?.name ?? "The club's owner"} can pick new days.
                        </p>
                    )}
                </div>
            );
        }

        return (
            <div>
                <p className="text-sm text-muted-foreground">Leave a time empty if you can't.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => markAll("WORKS")}>
                        All of them work
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => markAll(null)}>
                        None of them work
                    </Button>
                </div>

                <div className="mt-4 flex flex-col gap-4">
                    {days.map((day) => (
                        <section key={day.key} aria-label={formatMeetingTime(day.options[0].startsAt, false)}>
                            <h3 className="mb-1 text-sm font-semibold">{formatMeetingTime(day.options[0].startsAt, false)}</h3>
                            <ul className="flex flex-col gap-1">{day.options.map(renderOption)}</ul>
                        </section>
                    ))}
                </div>

                {error && <p className="mt-3 text-sm text-destructive">{error}</p>}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                    {poll.canEdit ? (
                        <div className="flex flex-wrap gap-1">
                            <Button size="sm" variant="ghost" onClick={() => setView({ kind: "edit" })}>
                                Change days and times
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setView({ kind: "stop" })}>
                                Stop finding a time
                            </Button>
                        </div>
                    ) : (
                        <span />
                    )}
                    <Button size="lg" disabled={working || !isChanged} onClick={handleSave}>
                        {working ? "Saving..." : "Save my answers"}
                    </Button>
                </div>
            </div>
        );
    }

    function renderQuestion(text: string, button: string, onYes: () => void, back: View) {
        return (
            <div>
                <p className="text-sm">{text}</p>
                {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
                <div className="mt-5 flex justify-end gap-2">
                    <Button size="lg" variant="ghost" onClick={() => setView(back)}>
                        Back
                    </Button>
                    <Button size="lg" variant="destructive" disabled={working} onClick={onYes}>
                        {button}
                    </Button>
                </div>
            </div>
        );
    }

    const titles: Record<View["kind"], string> = {
        answers: "Find a time",
        set: "Set this time?",
        leave: "Leave without saving?",
        edit: poll.allOver ? "Pick new days" : "Change the days and times",
        stop: "Stop finding a time?",
    };

    return (
        <Modal
            title={titles[view.kind]}
            // Closing with unsaved answers asks first, in the same Modal
            beforeClose={() => {
                if (view.kind === "answers" && hasUnsaved) {
                    setView({ kind: "leave" });
                    return false;
                }
                return true;
            }}
            onClose={onClose}
        >
            {view.kind === "answers" && renderAnswers()}
            {view.kind === "set" && renderSet(view.option)}
            {view.kind === "leave" &&
                renderQuestion("Your answers aren't saved yet.", "Leave without saving", onClose, { kind: "answers" })}
            {view.kind === "stop" &&
                renderQuestion(
                    "Nobody can answer any more, and the times are gone.",
                    "Stop finding a time",
                    () =>
                        run(async () => {
                            await stopPoll(clubId, bookId);
                            onPollChange(null);
                            announce("meetings-changed");
                            onClose();
                        }),
                    { kind: "answers" }
                )}
            {view.kind === "edit" && (
                <PollForm
                    bare
                    poll={poll}
                    getStartPlace={getStartPlace}
                    onSave={async (input) => {
                        const fresh = await updatePoll(clubId, bookId, input);
                        onPollChange(fresh);
                        setDraft(Object.fromEntries((fresh?.options ?? []).map((o) => [o.id, o.yourAnswer])));
                        announce("meetings-changed");
                        setView({ kind: "answers" });
                    }}
                    onClose={() => setView({ kind: "answers" })}
                />
            )}
        </Modal>
    );
}

export default PollDialog;
