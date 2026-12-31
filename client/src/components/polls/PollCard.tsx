import { CalendarSearch } from "lucide-react";
import GreenCheck from "@/components/meetings/GreenCheck";
import { Button } from "@/components/ui/button";
import { formatMeetingTime } from "@/lib/meetings";
import type { MeetingPoll } from "@/types/poll";

interface PollCardProps {
    poll: MeetingPoll;
    onOpen: () => void;
    // "row": one low row in the Meetings card. Leave out for the narrow look
    layout?: "stack" | "row";
}

// "Find a time": only the best time so far, how many answered, and one button to answer.
// A low row in the Meetings card, or a narrow block
function PollCard({ poll, onOpen, layout = "stack" }: PollCardProps) {
    const best = poll.options.find((o) => o.id === poll.bestOptionId) ?? null;
    const canCome = best ? best.works.length + best.ifNeeded.length : 0;
    const buttonText =
        poll.allOver && poll.canEdit ? "Pick new days" : poll.youAnswered ? "Change my answers" : "Say when you're free";

    // One low row: the title, the best time so far, how many answered, and the button on the
    // right. On phones they stand under each other
    if (layout === "row") {
        return (
            <div className="flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:flex-wrap sm:items-center">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                    <CalendarSearch className="h-4 w-4" aria-hidden="true" />
                    Find a time
                </h3>
                <p className="flex items-center gap-1.5 text-sm">
                    {poll.allOver ? (
                        <span className="text-muted-foreground">All these times are over.</span>
                    ) : best ? (
                        <>
                            {best.everyone && <GreenCheck className="h-4 w-4" />}
                            <span className="text-muted-foreground">
                                {best.everyone ? "Works for everyone:" : "Best so far:"}
                            </span>
                            <span className="font-medium">{formatMeetingTime(best.startsAt)}</span>
                        </>
                    ) : (
                        <span className="text-muted-foreground">No time works for anyone yet.</span>
                    )}
                </p>
                <p className="text-sm text-muted-foreground">
                    {poll.answeredCount} of {poll.memberCount} answered
                </p>
                {/* Filled until you answered, then outline */}
                <Button
                    size="lg"
                    variant={poll.youAnswered ? "outline" : "default"}
                    className="sm:ml-auto"
                    onClick={onOpen}
                >
                    {buttonText}
                </Button>
            </div>
        );
    }

    return (
        <div>
            <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <CalendarSearch className="h-4 w-4" aria-hidden="true" />
                Find a time
            </h2>

            {poll.allOver ? (
                <p className="text-sm text-muted-foreground">All these times are over.</p>
            ) : best ? (
                <div className="text-sm">
                    <p className="text-xs text-muted-foreground">Best so far</p>
                    <p className="flex items-center gap-1.5 font-medium">
                        {best.everyone && <GreenCheck className="h-4 w-4" />}
                        {formatMeetingTime(best.startsAt)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {best.everyone ? "Works for everyone" : `${canCome} can come`}
                    </p>
                </div>
            ) : (
                <p className="text-sm text-muted-foreground">No time works for anyone yet.</p>
            )}

            <p className="mt-2 text-xs text-muted-foreground">
                {poll.answeredCount} of {poll.memberCount} answered
            </p>

            {/* Filled until you answered, then outline */}
            <Button
                size="lg"
                variant={poll.youAnswered ? "outline" : "default"}
                className="mt-3 w-full"
                onClick={onOpen}
            >
                {buttonText}
            </Button>
        </div>
    );
}

export default PollCard;
