import { useState } from "react";
import { Calendar } from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import Modal from "@/components/Modal";
import type { StartPlace } from "@/components/comments/CommentForm";
import MeetingDetails from "@/components/meetings/MeetingDetails";
import MeetingForm from "@/components/meetings/MeetingForm";
import { Button } from "@/components/ui/button";
import { cancelMeeting, createMeeting, formatMeetingTime, updateMeeting } from "@/lib/meetings";
import type { MeetingsState } from "@/lib/use-meetings";
import type { ProgressUnit } from "@/types/book";
import type { Meeting, MeetingInput } from "@/types/meeting";

// A small quiet text button
const textButton =
    "inline-flex min-h-8 cursor-pointer items-center rounded-md px-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";

interface NextMeetingProps {
    clubId: string;
    bookId: string;
    // From useMeetings
    state: MeetingsState;
    // The totals from your own copy, for "read up to"
    getStartPlace: (unit: ProgressUnit) => StartPlace;
}

// "Next meeting" in the top card of a club's book page, with the form, cancelling and the rest
function NextMeeting({ clubId, bookId, state, getStartPlace }: NextMeetingProps) {
    const { meetings, answerErrors, answer } = state;
    // The form: "new", a meeting to change, or closed
    const [editing, setEditing] = useState<Meeting | "new" | null>(null);
    const [cancelling, setCancelling] = useState<Meeting | null>(null);
    const [showAll, setShowAll] = useState(false);

    // Couldn't be loaded, or an older server: nothing at all
    if (!meetings) return null;

    const [next, ...more] = meetings;

    async function handleSave(input: MeetingInput) {
        const saved =
            editing === "new" || !editing
                ? await createMeeting(clubId, bookId, input)
                : await updateMeeting(clubId, bookId, editing.id, input);
        state.saveMeeting(saved);
        setEditing(null);
    }

    async function handleCancel() {
        if (!cancelling) return;
        await cancelMeeting(clubId, bookId, cancelling.id);
        state.removeMeeting(cancelling.id);
        setCancelling(null);
        // The list closes when there's nothing more in it
        if (more.length <= 1) setShowAll(false);
    }

    function renderDetails(meeting: Meeting) {
        return (
            <MeetingDetails
                meeting={meeting}
                error={answerErrors[meeting.id]}
                onAnswer={(choice) => answer(meeting, choice)}
                onEdit={() => setEditing(meeting)}
                onCancel={() => setCancelling(meeting)}
            />
        );
    }

    return (
        <div>
            <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <Calendar className="h-4 w-4" aria-hidden="true" />
                Next meeting
            </h2>

            {next ? (
                <>
                    {renderDetails(next)}
                    <div className="mt-1 -ml-1.5 flex flex-wrap">
                        {more.length > 0 && (
                            <button type="button" className={textButton} onClick={() => setShowAll(true)}>
                                {more.length === 1 ? "1 more meeting" : `${more.length} more meetings`}
                            </button>
                        )}
                        <button type="button" className={textButton} onClick={() => setEditing("new")}>
                            Add another
                        </button>
                    </div>
                </>
            ) : (
                <>
                    <p className="text-sm text-muted-foreground">No meeting planned</p>
                    <Button size="lg" variant="outline" className="mt-2" onClick={() => setEditing("new")}>
                        Plan a meeting
                    </Button>
                </>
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

            {cancelling && (
                <ConfirmModal
                    title="Cancel this meeting?"
                    description={`The meeting on ${formatMeetingTime(cancelling.startsAt)} will be cancelled for everyone in the club.`}
                    confirmLabel="Cancel meeting"
                    onConfirm={handleCancel}
                    onClose={() => setCancelling(null)}
                />
            )}
        </div>
    );
}

export default NextMeeting;
