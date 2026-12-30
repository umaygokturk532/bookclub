import { useState } from "react";
import { CalendarX, Check, MapPin, Pencil } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import GreenCheck from "@/components/meetings/GreenCheck";
import MeetingGoal from "@/components/meetings/MeetingGoal";
import { authClient } from "@/lib/auth-client";
import { describeDistance, formatMeetingTime } from "@/lib/meetings";
import type { Meeting, MeetingAnswer, MeetingPerson, MeetingSuggestion } from "@/types/meeting";

const MAX_AVATARS = 5;

// Quiet text buttons, like Edit and Cancel meeting
const textButton =
    "inline-flex min-h-8 cursor-pointer items-center rounded-md px-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";

// "Ada", "Ada and Sam", "Ada, Sam and Elif"
function joinNames(people: MeetingPerson[]) {
    const names = people.map((p) => p.name);
    if (names.length <= 1) return names.join("");
    return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}


// Up to 5 small overlapping pictures
function Avatars({ people }: { people: MeetingPerson[] }) {
    return (
        <div className="flex -space-x-1.5" aria-hidden="true">
            {people.slice(0, MAX_AVATARS).map((person) => (
                <div key={person.id} className="rounded-full ring-2 ring-card" title={person.name}>
                    <UserAvatar name={person.name} image={person.image} size="xs" />
                </div>
            ))}
        </div>
    );
}

// A button with a count, like Going or "Works for me". Yours has a primary border. Hovering
// shows the names, and screen readers hear them
function CountButton({
    label,
    people,
    isYours,
    small = false,
    onClick,
}: {
    label: string;
    people: MeetingPerson[];
    isYours: boolean;
    small?: boolean;
    onClick: () => void;
}) {
    const names = joinNames(people);
    return (
        <button
            type="button"
            aria-pressed={isYours}
            aria-label={`${label}, ${people.length} ${people.length === 1 ? "person" : "people"}${names ? `: ${names}` : ""}`}
            title={names || undefined}
            onClick={onClick}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                small ? "min-h-8 px-2 text-xs" : "min-h-9 flex-1 px-3 text-sm"
            } ${isYours ? "border-primary bg-primary/15 hover:bg-primary/25" : "border-border hover:bg-secondary"}`}
        >
            {label}
            <span className="text-muted-foreground" aria-hidden="true">
                {people.length}
            </span>
        </button>
    );
}

interface MeetingDetailsProps {
    meeting: Meeting;
    // Red lines for answers that couldn't be saved, for the meeting or a suggested time
    errors: Record<string, string>;
    onAnswer: (answer: MeetingAnswer) => void;
    onEdit: () => void;
    onCancel: () => void;
    onSuggest: () => void;
    onVote: (suggestion: MeetingSuggestion, vote: MeetingAnswer) => void;
    onRemoveSuggestion: (suggestion: MeetingSuggestion) => void;
    onUseSuggestion: (suggestion: MeetingSuggestion) => void;
}

// One meeting: when, where, how far to read, who's coming, and other times people suggested
function MeetingDetails({
    meeting,
    errors,
    onAnswer,
    onEdit,
    onCancel,
    onSuggest,
    onVote,
    onRemoveSuggestion,
    onUseSuggestion,
}: MeetingDetailsProps) {
    const { data: session } = authClient.useSession();
    const [showWho, setShowWho] = useState(false);
    // "Planned by Ada", "Planned by you", or "a former member" if they left or deleted their account
    const plannerName = !meeting.plannedBy
        ? "a former member"
        : meeting.plannedBy.id === session?.user.id
          ? "you"
          : meeting.plannedBy.name;
    // Only a web address becomes a link. Everything else is plain text
    const isLink = meeting.location !== null && /^https?:\/\//i.test(meeting.location);
    const readUpTo = meeting.readerPlace?.text;
    // ?? []: an older server doesn't send these
    const noAnswer = meeting.noAnswer ?? [];
    const suggestions = meeting.suggestions ?? [];
    const canSuggest = meeting.suggestions !== undefined && meeting.yourAnswer === "CANT";

    // "Going", "Can't make it" and "No answer yet", without the empty ones
    const groups = [
        { title: "Going", people: meeting.going },
        { title: "Can't make it", people: meeting.cant },
        { title: "No answer yet", people: noAnswer },
    ].filter((g) => g.people.length > 0);

    function renderSuggestion(suggestion: MeetingSuggestion) {
        const idea = suggestion.by.id === session?.user.id ? "Your idea" : `${suggestion.by.name}'s idea`;
        return (
            <li key={suggestion.id} className="border-t border-border py-2.5 first:border-t-0 first:pt-0">
                <p className="flex items-center gap-1.5 text-sm font-medium">
                    {suggestion.everyoneWorks && <GreenCheck className="h-4 w-4" />}
                    <time dateTime={suggestion.startsAt}>{formatMeetingTime(suggestion.startsAt)}</time>
                    {suggestion.everyoneWorks && <span className="sr-only">, works for everyone</span>}
                </p>
                <p className="text-xs text-muted-foreground">{idea}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <CountButton
                        small
                        label="Works for me"
                        people={suggestion.works}
                        isYours={suggestion.yourVote === "GOING"}
                        onClick={() => onVote(suggestion, "GOING")}
                    />
                    <CountButton
                        small
                        label="Doesn't work"
                        people={suggestion.doesnt}
                        isYours={suggestion.yourVote === "CANT"}
                        onClick={() => onVote(suggestion, "CANT")}
                    />
                </div>
                {errors[suggestion.id] && <p className="mt-1 text-xs text-destructive">{errors[suggestion.id]}</p>}
                {(meeting.canEdit || suggestion.canRemove) && (
                    <div className="mt-1 -ml-1.5 flex flex-wrap">
                        {meeting.canEdit && (
                            <button type="button" className={textButton} onClick={() => onUseSuggestion(suggestion)}>
                                Use this time
                            </button>
                        )}
                        {suggestion.canRemove && (
                            <button type="button" className={textButton} onClick={() => onRemoveSuggestion(suggestion)}>
                                Remove
                            </button>
                        )}
                    </div>
                )}
            </li>
        );
    }

    return (
        // Everyone's going: a soft green background and a green border. The text keeps its own colour
        <div className={meeting.everyoneGoing ? "-mx-3 rounded-xl border border-success/60 bg-success/10 p-3" : ""}>
            {meeting.everyoneGoing && (
                <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                    <GreenCheck />
                    Everyone's in!
                </p>
            )}

            <p className="font-medium">
                <time dateTime={meeting.startsAt}>{formatMeetingTime(meeting.startsAt)}</time>
            </p>
            {/* undefined: an older server, then we leave it out */}
            {meeting.plannedBy !== undefined && (
                <p className="text-xs text-muted-foreground">Planned by {plannerName}</p>
            )}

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

            {/* The reading goal block. An older server doesn't send goal: then the old short text */}
            {meeting.goal !== undefined && <MeetingGoal meeting={meeting} />}
            {meeting.goal === undefined && readUpTo && (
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
                <CountButton
                    label="Going"
                    people={meeting.going}
                    isYours={meeting.yourAnswer === "GOING"}
                    onClick={() => onAnswer("GOING")}
                />
                <CountButton
                    label="Can't"
                    people={meeting.cant}
                    isYours={meeting.yourAnswer === "CANT"}
                    onClick={() => onAnswer("CANT")}
                />
            </div>
            {errors[meeting.id] && <p className="mt-1.5 text-xs text-destructive">{errors[meeting.id]}</p>}

            {canSuggest && (
                <button type="button" className={`${textButton} mt-1 -ml-1.5`} onClick={onSuggest}>
                    Suggest another time
                </button>
            )}

            {/* Who's coming: a quiet row, and the full list in the same place */}
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                {meeting.going.length > 0 && !showWho && <Avatars people={meeting.going} />}
                <button
                    type="button"
                    className={`${textButton} -ml-1.5`}
                    aria-expanded={showWho}
                    onClick={() => setShowWho(!showWho)}
                >
                    {showWho ? "Hide the list" : "See who's coming"}
                </button>
            </div>
            {showWho && (
                <div className="mt-1 flex flex-col gap-3">
                    {/* Who can change it, for everyone who can't */}
                    {!meeting.canEdit && meeting.plannedBy !== undefined && (
                        <p className="text-xs text-muted-foreground">
                            {meeting.plannedBy
                                ? `Only ${meeting.plannedBy.name} or the club's owner can change this meeting.`
                                : "Only the club's owner can change this meeting."}
                        </p>
                    )}
                    {groups.map((group) => (
                        <div key={group.title}>
                            <p className="mb-1 text-xs font-semibold">
                                {group.title} <span className="font-normal text-muted-foreground">{group.people.length}</span>
                            </p>
                            <ul className="flex flex-col gap-1.5">
                                {group.people.map((person) => (
                                    <li key={person.id} className="flex items-center gap-2 text-sm">
                                        <span aria-hidden="true">
                                            <UserAvatar name={person.name} image={person.image} size="xs" />
                                        </span>
                                        <span className="min-w-0 truncate">{person.name}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
            )}

            {suggestions.length > 0 && (
                <div className="mt-3">
                    <p className="mb-1.5 text-xs font-semibold">Other times</p>
                    <ul>{suggestions.map(renderSuggestion)}</ul>
                </div>
            )}

            {/* Two small outline buttons, easy to see and tap. Only for the planner and the owner */}
            {meeting.canEdit && (
                <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={onEdit}>
                        <Pencil aria-hidden="true" />
                        Edit
                    </Button>
                    <Button size="sm" variant="outline" onClick={onCancel}>
                        <CalendarX aria-hidden="true" />
                        Cancel meeting
                    </Button>
                </div>
            )}
        </div>
    );
}

export default MeetingDetails;
