import { CalendarSearch } from "lucide-react";
import GreenCheck from "@/components/meetings/GreenCheck";
import { Button } from "@/components/ui/button";
import { formatMeetingTime } from "@/lib/meetings";
import type { MeetingPoll } from "@/types/poll";

interface PollCardProps {
    poll: MeetingPoll;
    onOpen: () => void;
}

// "Find a time" in the narrow side of the top card: only the best time so far, how many answered,
// and one button to answer
function PollCard({ poll, onOpen }: PollCardProps) {
    const best = poll.options.find((o) => o.id === poll.bestOptionId) ?? null;
    const canCome = best ? best.works.length + best.ifNeeded.length : 0;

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
                {poll.allOver && poll.canEdit
                    ? "Pick new days"
                    : poll.youAnswered
                      ? "Change my answers"
                      : "Say when you're free"}
            </Button>
        </div>
    );
}

export default PollCard;
