import { useState } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import Modal from "@/components/Modal";
import type { StartPlace } from "@/components/comments/CommentForm";
import MeetingDetails from "@/components/meetings/MeetingDetails";
import MeetingForm from "@/components/meetings/MeetingForm";
import SuggestTimeForm from "@/components/meetings/SuggestTimeForm";
import PlanChoice from "@/components/polls/PlanChoice";
import PollCard from "@/components/polls/PollCard";
import PollDialog from "@/components/polls/PollDialog";
import PollForm from "@/components/polls/PollForm";
import { announce } from "@/lib/meeting-events";
import { createPoll } from "@/lib/polls";
import type { PollState } from "@/lib/use-poll";
import { Button } from "@/components/ui/button";
import {
    cancelMeeting,
    createMeeting,
    formatMeetingTime,
    moveToSuggestedTime,
    removeSuggestion,
    suggestTime,
    updateMeeting,
} from "@/lib/meetings";
import type { MeetingsState } from "@/lib/use-meetings";
import type { ProgressUnit } from "@/types/book";
import type { Meeting, MeetingInput, MeetingSuggestion } from "@/types/meeting";

// A small quiet text button
const textButton =
    "inline-flex min-h-8 cursor-pointer items-center rounded-md px-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";

interface MeetingsCardProps {
    clubId: string;
    bookId: string;
    // From useMeetings
    state: MeetingsState;
    // The totals from your own copy, for "read up to"
    getStartPlace: (unit: ProgressUnit) => StartPlace;
    // "Find a time together", from usePoll. Leave out to only plan the normal way
    pollState?: PollState;
    // Coming from "What's new" (#find-a-time): the poll opens right away
    openPollAtStart?: boolean;
}

// The Meetings card on a club's book page: the next meeting as one wide row, the open poll,
// "Plan a meeting", and all the forms and questions that go with them
function MeetingsCard({ clubId, bookId, state, getStartPlace, pollState, openPollAtStart = false }: MeetingsCardProps) {
    const { meetings, answerErrors, answer, vote } = state;
    // The form: "new", a meeting to change, or closed
    const [editing, setEditing] = useState<Meeting | "new" | null>(null);
    const [cancelling, setCancelling] = useState<Meeting | null>(null);
    const [showAll, setShowAll] = useState(false);
    // The meeting you suggest another time for
    const [suggestingFor, setSuggestingFor] = useState<Meeting | null>(null);
    // A suggested time to move the meeting to, or to remove. Both ask first
    const [using, setUsing] = useState<{ meeting: Meeting; suggestion: MeetingSuggestion } | null>(null);
    const [removing, setRemoving] = useState<{ meeting: Meeting; suggestion: MeetingSuggestion } | null>(null);
    // Planning: first the two choices, then the normal form or the "find a time" form
    const [planning, setPlanning] = useState<"choose" | "time" | "poll" | null>(null);
    // The poll's answers. It opens by itself when you come from "What's new"
    const [pollOpen, setPollOpen] = useState(openPollAtStart);
    const poll = pollState?.poll ?? null;
    // An older server without polls: only the normal way
    const canPoll = pollState?.supported ?? false;

    // Couldn't be loaded, or an older server: nothing at all
    if (!meetings) return null;

    const [next, ...more] = meetings;

    async function handleSave(input: MeetingInput) {
        const saved =
            editing === "new" || !editing
                ? await createMeeting(clubId, bookId, input)
                : await updateMeeting(clubId, bookId, editing.id, input);
        state.saveMeeting(saved);
        state.changed();
        setEditing(null);
        setPlanning(null);
    }

    // "Plan a meeting": the two choices, or straight to the form without polls
    function startPlanning() {
        if (canPoll) setPlanning("choose");
        else setEditing("new");
    }

    // "Find a time together": there's at most one, so an open one opens instead
    function findTime() {
        if (poll) {
            setPlanning(null);
            setPollOpen(true);
        } else {
            setPlanning("poll");
        }
    }

    async function handleCancel() {
        if (!cancelling) return;
        await cancelMeeting(clubId, bookId, cancelling.id);
        state.removeMeeting(cancelling.id);
        state.changed();
        setCancelling(null);
        // The list closes when there's nothing more in it
        if (more.length <= 1) setShowAll(false);
    }

    async function handleSuggest(startsAt: string) {
        if (!suggestingFor) return;
        state.saveMeeting(await suggestTime(clubId, bookId, suggestingFor.id, startsAt));
        state.changed();
        setSuggestingFor(null);
    }

    async function handleUse() {
        if (!using) return;
        state.saveMeeting(await moveToSuggestedTime(clubId, bookId, using.meeting.id, using.suggestion.id));
        state.changed();
        setUsing(null);
    }

    async function handleRemove() {
        if (!removing) return;
        state.saveMeeting(await removeSuggestion(clubId, bookId, removing.meeting.id, removing.suggestion.id));
        state.changed();
        setRemoving(null);
    }

    // layout "row": the wide row in this card. The "More meetings" pop-up keeps the narrow look
    function renderDetails(meeting: Meeting, layout: "row" | "stack" = "stack") {
        return (
            <MeetingDetails
                meeting={meeting}
                layout={layout}
                errors={answerErrors}
                onAnswer={(choice) => answer(meeting, choice)}
                onEdit={() => setEditing(meeting)}
                onCancel={() => setCancelling(meeting)}
                onSuggest={() => setSuggestingFor(meeting)}
                onVote={(suggestion, choice) => vote(meeting, suggestion, choice)}
                onRemoveSuggestion={(suggestion) => setRemoving({ meeting, suggestion })}
                onUseSuggestion={(suggestion) => setUsing({ meeting, suggestion })}
            />
        );
    }

    return (
        // Its own full-width card under the top card. id="meetings": links from "What's new" scroll here
        <section id="meetings" className="scroll-mt-6 rounded-xl border border-border bg-card p-5 text-card-foreground">
            {/* The top line: the title, and on the right "1 more meeting" and "Plan a meeting".
                With no meeting and no poll, "No meeting planned" stands in this line too */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h2 className="font-serif text-lg font-semibold">Meetings</h2>
                {!next && !poll && <p className="text-sm text-muted-foreground">No meeting planned</p>}
                <div className="ml-auto flex flex-wrap items-center gap-2">
                    {more.length > 0 && (
                        <button type="button" className={textButton} onClick={() => setShowAll(true)}>
                            {more.length === 1 ? "1 more meeting" : `${more.length} more meetings`}
                        </button>
                    )}
                    <Button size="lg" variant="outline" onClick={startPlanning}>
                        Plan a meeting
                    </Button>
                </div>
            </div>

            {next && <div className="mt-4">{renderDetails(next, "row")}</div>}

            {/* The open poll: one low row under the meeting, or the first row without one */}
            {poll && (
                <div className={next ? "mt-4 border-t border-border pt-4" : "mt-4"}>
                    <PollCard poll={poll} layout="row" onOpen={() => setPollOpen(true)} />
                </div>
            )}

            {planning && (
                <Modal
                    title={planning === "poll" ? "Find a time together" : "Plan a meeting"}
                    onClose={() => setPlanning(null)}
                >
                    {planning === "choose" && <PlanChoice onKnowTime={() => setPlanning("time")} onFindTime={findTime} />}
                    {planning === "time" && (
                        <MeetingForm bare getStartPlace={getStartPlace} onSave={handleSave} onClose={() => setPlanning(null)} />
                    )}
                    {planning === "poll" && (
                        <PollForm
                            bare
                            getStartPlace={getStartPlace}
                            onSave={async (input) => {
                                pollState?.setPoll(await createPoll(clubId, bookId, input));
                                announce("meetings-changed");
                                setPlanning(null);
                            }}
                            onClose={() => setPlanning(null)}
                        />
                    )}
                </Modal>
            )}

            {pollOpen && poll && (
                <PollDialog
                    clubId={clubId}
                    bookId={bookId}
                    poll={poll}
                    getStartPlace={getStartPlace}
                    onPollChange={(fresh) => pollState?.setPoll(fresh)}
                    onMeetingSet={(meeting) => {
                        state.saveMeeting(meeting);
                        pollState?.setPoll(null);
                    }}
                    onClose={() => setPollOpen(false)}
                />
            )}

            {showAll && more.length > 0 && (
                <Modal title="More meetings" onClose={() => setShowAll(false)}>
                    <ul className="flex flex-col">
                        {more.map((meeting) => (
                            <li key={meeting.id} className="border-t border-border py-4 first:border-t-0 first:pt-0">
                                {renderDetails(meeting)}
                            </li>
                        ))}
                    </ul>
                </Modal>
            )}

            {editing && (
                <MeetingForm
                    meeting={editing === "new" ? undefined : editing}
                    getStartPlace={getStartPlace}
                    onSave={handleSave}
                    onClose={() => setEditing(null)}
                />
            )}

            {suggestingFor && <SuggestTimeForm onSave={handleSuggest} onClose={() => setSuggestingFor(null)} />}

            {using && (
                <ConfirmModal
                    title="Use this time?"
                    description={`The meeting moves to ${formatMeetingTime(using.suggestion.startsAt)}. Everyone who said it works is now Going, everyone who said it doesn't is now Can't, and the other times are gone.`}
                    confirmLabel="Use this time"
                    onConfirm={handleUse}
                    onClose={() => setUsing(null)}
                />
            )}

            {removing && (
                <ConfirmModal
                    title="Remove this time?"
                    description={`${formatMeetingTime(removing.suggestion.startsAt)} will be taken off the other times for everyone.`}
                    confirmLabel="Remove"
                    onConfirm={handleRemove}
                    onClose={() => setRemoving(null)}
                />
            )}

            {cancelling && (
                <ConfirmModal
                    title="Cancel this meeting?"
                    description={`The meeting on ${formatMeetingTime(cancelling.startsAt)} will be cancelled for everyone in the club.`}
                    confirmLabel="Cancel meeting"
                    onConfirm={handleCancel}
                    onClose={() => setCancelling(null)}
                />
            )}
        </section>
    );
}

export default MeetingsCard;
