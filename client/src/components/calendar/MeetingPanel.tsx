import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { BookOpen, Clock } from "lucide-react";
import MeetingDetails from "@/components/meetings/MeetingDetails";
import MeetingForm from "@/components/meetings/MeetingForm";
import SuggestTimeForm from "@/components/meetings/SuggestTimeForm";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { formatTime } from "@/lib/calendar";
import { announce } from "@/lib/meeting-events";
import {
    answerMeeting,
    cancelMeeting,
    formatMeetingTime,
    markMeetingSeen,
    MEETING_LENGTH_MS,
    moveToSuggestedTime,
    removeSuggestion,
    suggestTime,
    updateMeeting,
    voteOnTime,
    withAnswer,
    withVote,
} from "@/lib/meetings";
import type { CalendarMeeting, Meeting, MeetingAnswer, MeetingSuggestion } from "@/types/meeting";

// Draws a view: in a Modal on the club's page, or in place of the calendar in "My meetings".
// So a Modal never opens on top of another one
export type PanelFrame = (title: string, body: ReactNode) => ReactNode;

// What the panel shows. The forms and questions replace the details, and closing them goes back
type View =
    | { kind: "details" }
    | { kind: "edit" }
    | { kind: "suggest" }
    | { kind: "cancel" }
    | { kind: "use"; suggestion: MeetingSuggestion }
    | { kind: "remove"; suggestion: MeetingSuggestion };

interface MeetingPanelProps {
    meeting: CalendarMeeting;
    // The other loaded meetings, to warn about one close to this one
    others: CalendarMeeting[];
    frame: PanelFrame;
    onClose: () => void;
    // "Go to the book" also leaves "My meetings"
    onGoToBook?: () => void;
}

// The question for cancelling, using a suggested time, or removing one
function getQuestion(view: Extract<View, { kind: "cancel" | "use" | "remove" }>, meeting: Meeting) {
    if (view.kind === "cancel") {
        return {
            title: "Cancel this meeting?",
            text: `The meeting on ${formatMeetingTime(meeting.startsAt)} will be cancelled for everyone in the club.`,
            button: "Cancel meeting",
        };
    }
    if (view.kind === "use") {
        return {
            title: "Use this time?",
            text: `The meeting moves to ${formatMeetingTime(view.suggestion.startsAt)}. Everyone who said it works is now Going, everyone who said it doesn't is now Can't, and the other times are gone.`,
            button: "Use this time",
        };
    }
    return {
        title: "Remove this time?",
        text: `${formatMeetingTime(view.suggestion.startsAt)} will be taken off the other times for everyone.`,
        button: "Remove",
    };
}

// One meeting from the calendar: the club and the book, then the same details as on the
// book's page, with answering, who's coming, other times, and changing it if you're allowed
function MeetingPanel({ meeting: first, others, frame, onClose, onGoToBook }: MeetingPanelProps) {
    const { data: session } = authClient.useSession();
    const [meeting, setMeeting] = useState(first);
    const [view, setView] = useState<View>({ kind: "details" });
    const [errors, setErrors] = useState<Record<string, string>>({});
    // The red text of a question (cancel, use this time, remove)
    const [questionError, setQuestionError] = useState("");
    const [working, setWorking] = useState(false);
    const { club, book } = meeting;

    // Opening a meeting marks its alerts as seen, then the alert dot loads again
    useEffect(() => {
        markMeetingSeen(first.id)
            .then(() => announce("meeting-news-seen"))
            .catch(() => {});
    }, [first.id]);

    // A meeting from the server doesn't have the club and book, so we keep ours
    function keep(saved: Meeting) {
        setMeeting({ ...saved, club, book });
        announce("meetings-changed");
    }

    function setError(key: string, message: string | null) {
        setErrors((current) => {
            const rest = { ...current };
            if (message) rest[key] = message;
            else delete rest[key];
            return rest;
        });
    }

    function getMe() {
        const you = session?.user;
        return you ? { id: you.id, name: you.name, image: you.image ?? null } : null;
    }

    // Your answer shows right away, and goes back with red text if saving fails
    async function handleAnswer(choice: MeetingAnswer) {
        const me = getMe();
        if (!me) return;
        const before = meeting;
        const changed = withAnswer(meeting, me, choice);
        setError(meeting.id, null);
        setMeeting(changed);
        try {
            keep(await answerMeeting(club.id, book.id, meeting.id, changed.yourAnswer));
        } catch {
            setMeeting(before);
            setError(meeting.id, "We couldn't save your answer. Please try again.");
        }
    }

    async function handleVote(suggestion: MeetingSuggestion, choice: MeetingAnswer) {
        const me = getMe();
        if (!me) return;
        const before = meeting;
        setError(suggestion.id, null);
        setMeeting(withVote(meeting, suggestion, me, choice));
        try {
            const newVote = suggestion.yourVote === choice ? null : choice;
            keep(await voteOnTime(club.id, book.id, meeting.id, suggestion.id, newVote));
        } catch {
            setMeeting(before);
            setError(suggestion.id, "We couldn't save your answer. Please try again.");
        }
    }

    // The questions: cancel the meeting, use a suggested time, or remove one
    async function handleQuestion() {
        setQuestionError("");
        setWorking(true);
        try {
            if (view.kind === "cancel") {
                await cancelMeeting(club.id, book.id, meeting.id);
                announce("meetings-changed");
                onClose();
                return;
            }
            if (view.kind === "use") keep(await moveToSuggestedTime(club.id, book.id, meeting.id, view.suggestion.id));
            if (view.kind === "remove") keep(await removeSuggestion(club.id, book.id, meeting.id, view.suggestion.id));
            setView({ kind: "details" });
        } catch (err) {
            setQuestionError((err as Error).message);
        }
        setWorking(false);
    }

    const back = () => {
        setQuestionError("");
        setView({ kind: "details" });
    };

    // Another meeting you're going to, less than 3 hours before or after this one
    const close = others.find(
        (m) =>
            m.id !== meeting.id &&
            m.yourAnswer === "GOING" &&
            Math.abs(new Date(m.startsAt).getTime() - new Date(meeting.startsAt).getTime()) < MEETING_LENGTH_MS
    );

    if (view.kind === "edit") {
        return frame(
            "Change the meeting",
            <MeetingForm
                bare
                meeting={meeting}
                // We don't have your own copy here: the meeting's own totals are used
                getStartPlace={() => ({ number: null, total: null })}
                onSave={async (input) => {
                    keep(await updateMeeting(club.id, book.id, meeting.id, input));
                    setView({ kind: "details" });
                }}
                onClose={back}
            />
        );
    }

    if (view.kind === "suggest") {
        return frame(
            "Suggest another time",
            <SuggestTimeForm
                bare
                onSave={async (startsAt) => {
                    keep(await suggestTime(club.id, book.id, meeting.id, startsAt));
                    setView({ kind: "details" });
                }}
                onClose={back}
            />
        );
    }

    if (view.kind !== "details") {
        const question = getQuestion(view, meeting);
        return frame(
            question.title,
            <div>
                <p className="text-sm text-muted-foreground">{question.text}</p>
                {questionError && <p className="mt-3 text-sm text-destructive">{questionError}</p>}
                <div className="mt-5 flex justify-end gap-2">
                    <Button size="lg" variant="ghost" onClick={back}>
                        Back
                    </Button>
                    <Button
                        size="lg"
                        variant={view.kind === "use" ? "default" : "destructive"}
                        disabled={working}
                        onClick={handleQuestion}
                    >
                        {question.button}
                    </Button>
                </div>
            </div>
        );
    }

    return frame(
        formatMeetingTime(meeting.startsAt),
        <div>
            <p className="text-sm text-muted-foreground">
                {club.name} · <span className="font-medium text-foreground">{book.title}</span>
            </p>
            {close && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Close to another meeting: {close.club.name} at {formatTime(close.startsAt)}.
                </p>
            )}

            <div className="mt-4">
                <MeetingDetails
                    meeting={meeting}
                    errors={errors}
                    onAnswer={handleAnswer}
                    onEdit={() => setView({ kind: "edit" })}
                    onCancel={() => setView({ kind: "cancel" })}
                    onSuggest={() => setView({ kind: "suggest" })}
                    onVote={handleVote}
                    onRemoveSuggestion={(suggestion) => setView({ kind: "remove", suggestion })}
                    onUseSuggestion={(suggestion) => setView({ kind: "use", suggestion })}
                />
            </div>

            <Link
                to={`/clubs/${club.id}/books/${book.id}`}
                onClick={() => {
                    onClose();
                    onGoToBook?.();
                }}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Go to the book
            </Link>
        </div>
    );
}

export default MeetingPanel;
