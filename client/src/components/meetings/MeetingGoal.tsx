import { Check, Flag } from "lucide-react";
import { describeDistance } from "@/lib/meetings";
import type { Meeting, MeetingDistance } from "@/types/meeting";

const DAY_MS = 24 * 60 * 60 * 1000;

type NotReached = Extract<MeetingDistance, { reached: false }>;

// "about 6 pages a day", when the meeting is at least 2 days away. Rounded up. For percent and
// chapters it's left out when it's less than 1 a day. null when we leave it out
function describePerDay(distance: NotReached, startsAt: string) {
    const days = Math.floor((new Date(startsAt).getTime() - Date.now()) / DAY_MS);
    if (days < 2) return null;

    const perDay = distance.left / days;
    if (distance.unit !== "PAGES" && perDay < 1) return null;
    const amount = Math.ceil(perDay);
    if (distance.unit === "PERCENT") return `about ${amount}% a day`;
    const word = distance.unit === "PAGES" ? "page" : "chapter";
    return `about ${amount} ${word}${amount === 1 ? "" : "s"} a day`;
}

interface MeetingGoalProps {
    meeting: Meeting;
    // Without its own background, inside the Meetings card's wide row (no box in a box)
    bare?: boolean;
}

// A meeting's "read up to", shown as a goal: the place in big letters, a bar from the start of
// the book to the goal with your place in it, and how much is left. Green when you're there
function MeetingGoal({ meeting, bare = false }: MeetingGoalProps) {
    const place = meeting.readerPlace?.text;
    if (!place) return null;

    const { distance, goal } = meeting;
    const reached = distance?.reached === true;
    // Without your place (or the book on your shelves), only the goal shows, without the bar
    const progress = goal?.progress ?? null;

    return (
        <div
            className={
                bare
                    ? ""
                    : `mt-3 rounded-lg p-3 ${reached ? "border border-success/60 bg-success/10" : "bg-secondary/50"}`
            }
        >
            <p className="flex items-center gap-1.5 text-xs font-semibold">
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                Reading goal
            </p>
            <p className="mt-1 font-serif text-xl font-bold">{place}</p>

            {progress !== null && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                    <div
                        className={`h-full rounded-full ${reached ? "bg-success" : "bg-primary"}`}
                        style={{ width: `${Math.round(progress * 100)}%` }}
                    />
                </div>
            )}

            {reached ? (
                // Without a background, the Check and the text are green themselves
                <p className={`mt-2 flex items-center gap-1 text-sm font-medium ${bare ? "text-success" : ""}`}>
                    <Check className="h-4 w-4 text-success" strokeWidth={3} aria-hidden="true" />
                    You're there!
                </p>
            ) : (
                distance && (
                    <p className="mt-2 text-sm">
                        {describeDistance(distance)}
                        {describePerDay(distance, meeting.startsAt) && (
                            <span className="text-muted-foreground">, {describePerDay(distance, meeting.startsAt)}</span>
                        )}
                    </p>
                )
            )}
        </div>
    );
}

export default MeetingGoal;
