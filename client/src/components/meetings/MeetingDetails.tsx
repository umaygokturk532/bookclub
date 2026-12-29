import { Check, MapPin } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import { formatMeetingTime } from "@/lib/meetings";
import type { Meeting, MeetingAnswer, MeetingDistance, MeetingPerson } from "@/types/meeting";

const MAX_AVATARS = 5;

// Quiet text buttons for Edit and Cancel meeting
const textButton =
    "inline-flex min-h-8 cursor-pointer items-center rounded-md px-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";

// "Ada", "Ada and Sam", "Ada, Sam and Elif"
function joinNames(people: MeetingPerson[]) {
    const names = people.map((p) => p.name);
    if (names.length <= 1) return names.join("");
    return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

// "52 pages to go", "3 chapters to go" or "12% to go"
function describeDistance(distance: Extract<MeetingDistance, { reached: false }>) {
    if (distance.unit === "PERCENT") return `${distance.left}% to go`;
    const word = distance.unit === "PAGES" ? "page" : "chapter";
    return `${distance.left} ${word}${distance.left === 1 ? "" : "s"} to go`;
}

interface MeetingDetailsProps {
    meeting: Meeting;
    error?: string;
    onAnswer: (answer: MeetingAnswer) => void;
    onEdit: () => void;
    onCancel: () => void;
}

// One meeting: when, where, how far to read, and the Going / Can't buttons
function MeetingDetails({ meeting, error, onAnswer, onEdit, onCancel }: MeetingDetailsProps) {
    // Only a web address becomes a link. Everything else is plain text
    const isLink = meeting.location !== null && /^https?:\/\//i.test(meeting.location);
    const readUpTo = meeting.readerPlace?.text;

    function renderAnswer(answer: MeetingAnswer, label: string, people: MeetingPerson[]) {
        const isYours = meeting.yourAnswer === answer;
        const names = joinNames(people);
        return (
            <button
                type="button"
                aria-pressed={isYours}
                // Screen readers hear the names too, hovering shows them
                aria-label={`${label}, ${people.length} ${people.length === 1 ? "person" : "people"}${names ? `: ${names}` : ""}`}
                title={names || undefined}
                onClick={() => onAnswer(answer)}
                className={`inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                    isYours ? "border-primary bg-primary/15 hover:bg-primary/25" : "border-border hover:bg-secondary"
                }`}
            >
                {label}
                <span className="text-muted-foreground" aria-hidden="true">
                    {people.length}
                </span>
            </button>
        );
    }

    return (
        <div>
            <p className="font-medium">
                <time dateTime={meeting.startsAt}>{formatMeetingTime(meeting.startsAt)}</time>
            </p>

            {meeting.location && (
                <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {isLink ? (
                        <a
                            href={meeting.location}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-foreground underline underline-offset-2 hover:text-primary"
                        >
                            Open the link
                        </a>
                    ) : (
                        <span className="min-w-0 break-words">{meeting.location}</span>
                    )}
                </p>
            )}

            {readUpTo && (
                <div className="mt-2 text-sm">
                    {/* "About page 210" becomes "Read up to about page 210" */}
                    <p>Read up to {readUpTo.replace(/^./, (letter) => letter.toLowerCase())}</p>
                    {meeting.distance && (
                        <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            {meeting.distance.reached ? (
                                <>
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                    You're there!
                                </>
                            ) : (
                                describeDistance(meeting.distance)
                            )}
                        </p>
                    )}
                </div>
            )}

            <div className="mt-3 flex gap-2">
                {renderAnswer("GOING", "Going", meeting.going)}
                {renderAnswer("CANT", "Can't", meeting.cant)}
            </div>
            {error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}

            {/* Who's going. The Going button already says their names, so screen readers skip these */}
            {meeting.going.length > 0 && (
                <div className="mt-2 flex -space-x-1.5" aria-hidden="true">
                    {meeting.going.slice(0, MAX_AVATARS).map((person) => (
                        <div key={person.id} className="rounded-full ring-2 ring-card" title={person.name}>
                            <UserAvatar name={person.name} image={person.image} size="xs" />
                        </div>
                    ))}
                </div>
            )}

            {meeting.canEdit && (
                <div className="mt-2 -ml-1.5 flex flex-wrap">
                    <button type="button" className={textButton} onClick={onEdit}>
                        Edit
                    </button>
                    <button type="button" className={textButton} onClick={onCancel}>
                        Cancel meeting
                    </button>
                </div>
            )}
        </div>
    );
}

export default MeetingDetails;
