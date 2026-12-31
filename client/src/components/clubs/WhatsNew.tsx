import { Link } from "react-router";
import { Calendar, CalendarSearch } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import { getBookStyle } from "@/components/dashboard/book-style";
import DashboardSection from "@/components/dashboard/DashboardSection";
import { formatTimeAgo } from "@/lib/comments";
import { formatMeetingTime } from "@/lib/meetings";
import { toGlyphs } from "@/lib/reactions";
import type { BookActivity, ClubMember, MeetingNotice, ReactionActivity } from "@/types/club";

const MAX_AVATARS = 3;
// At most this many meeting lines on one card, then "and 2 more"
const MAX_MEETING_LINES = 3;

// "Sam", "Sam and Elif", or "Sam and 2 others"
function describePeople(people: ClubMember[]) {
    const [first, second] = people;
    if (people.length === 1) return first.name;
    if (people.length === 2) return `${first.name} and ${second.name}`;
    return `${first.name} and ${people.length - 1} others`;
}

// "Sam commented on", "3 new comments from Sam on", "5 new comments from Sam and Elif on",
// or "8 new comments from Sam and 2 others on". The title comes after it
function describeComments({ count, writers }: BookActivity) {
    if (count === 1) return `${writers[0].name} commented on`;
    return `${count} new comments from ${describePeople(writers)} on`;
}

// "Ada reacted ❤️ to your comment", or "Ada and Sam reacted ❤️ 😂 to your comments"
function describeReactions({ people, emoji, commentCount }: ReactionActivity) {
    const what = commentCount === 1 ? "your comment" : "your comments";
    return `${describePeople(people)} reacted ${toGlyphs(emoji)} to ${what}`;
}

// The meeting alerts as lines, newest first. Answers of the same kind become one line:
// "Ada and Sam are going". The time is in your own time zone
function describeMeetingNotices(notices: MeetingNotice[]) {
    const lines: string[] = [];
    const going = notices.filter((n) => n.type === "GOING").map((n) => n.person);
    const cant = notices.filter((n) => n.type === "CANT").map((n) => n.person);
    let saidGoing = false;
    let saidCant = false;

    for (const notice of notices) {
        const name = notice.person.name;
        const when = formatMeetingTime(notice.startsAt);
        if (notice.type === "PLANNED") lines.push(`${name} planned a meeting for ${when}`);
        if (notice.type === "MOVED") lines.push(`${name} moved the meeting to ${when}`);
        if (notice.type === "CANCELLED") lines.push(`${name} cancelled the meeting on ${when}`);
        if (notice.type === "SUGGESTED") lines.push(`${name} suggested another time: ${when}`);
        if (notice.type === "GOING" && !saidGoing) {
            saidGoing = true;
            lines.push(`${describePeople(going)} ${going.length === 1 ? "is" : "are"} going`);
        }
        if (notice.type === "CANT" && !saidCant) {
            saidCant = true;
            lines.push(`${describePeople(cant)} can't make it`);
        }
    }
    return lines;
}

// The colour only depends on the title, so it matches the same book on the shelves
function getCoverColor({ bookId, title }: BookActivity) {
    return getBookStyle({ id: bookId, title, author: "", coverUrl: null, pageCount: null }).color;
}

// Everyone in the card, each person once: the writers, the people who reacted, and the
// people in the meeting alerts
function getEveryone({ writers, reactions, meetings }: BookActivity) {
    const all = [...writers, ...(reactions?.people ?? []), ...(meetings?.notices ?? []).map((n) => n.person)];
    return all.filter((person, index) => all.findIndex((p) => p.id === person.id) === index);
}

interface WhatsNewProps {
    // Only this club's books with something new
    activity: BookActivity[];
}

// New comments, and new reactions to your comments, in a club's discussions.
// Hidden when there's nothing new
function WhatsNew({ activity }: WhatsNewProps) {
    // ?.: skip a broken item from the server instead of crashing. An older server sends no reactions
    const items = activity
        .map((item) => ({
            ...item,
            hasComments: item.count > 0 && item.writers?.length > 0,
            hasReactions: (item.reactions?.count ?? 0) > 0 && (item.reactions?.people?.length ?? 0) > 0,
            meetingLines: describeMeetingNotices(item.meetings?.notices ?? []),
            poll: item.poll ?? null,
        }))
        .filter((item) => item.hasComments || item.hasReactions || item.meetingLines.length > 0 || item.poll);
    if (items.length === 0) return null;

    return (
        <DashboardSection title="What's new">
            {/* The same cards as "Reading together" */}
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                    <li key={item.bookId}>
                        {/* The whole card is one link to the book's page: the poll opens, or it scrolls to
                            the discussion, or to the Meetings card when there's only meeting news */}
                        <Link
                            to={`/clubs/${item.clubId}/books/${item.bookId}${
                                item.poll
                                    ? "#find-a-time"
                                    : item.hasComments || item.hasReactions
                                      ? "#discussion"
                                      : "#meetings"
                            }`}
                            className="flex h-full gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground transition hover:border-primary"
                        >
                            <div
                                className="h-16 w-11 shrink-0 overflow-hidden rounded-sm shadow-md"
                                style={{ backgroundColor: getCoverColor(item) }}
                            >
                                {item.coverUrl && (
                                    <img src={item.coverUrl} alt="" className="h-full w-full object-cover" />
                                )}
                            </div>
                            <div className="min-w-0 flex-1">
                                {/* The text already says who it was, so screen readers skip the pictures */}
                                <div className="mb-2 flex -space-x-1.5" aria-hidden="true">
                                    {getEveryone(item)
                                        .slice(0, MAX_AVATARS)
                                        .map((person) => (
                                            <div key={person.id} className="rounded-full ring-2 ring-card">
                                                <UserAvatar name={person.name} image={person.image} size="xs" />
                                            </div>
                                        ))}
                                </div>
                                {item.hasComments && (
                                    <p className="text-sm leading-snug">
                                        {describeComments(item)}{" "}
                                        <span className="font-semibold break-words">{item.title}</span>
                                    </p>
                                )}
                                {/* With comments too, the title is already in the line above */}
                                {item.hasReactions && (
                                    <p className={`text-sm leading-snug ${item.hasComments ? "mt-1" : ""}`}>
                                        {describeReactions(item.reactions!)}
                                        {!item.hasComments && (
                                            <>
                                                {" "}
                                                on <span className="font-semibold break-words">{item.title}</span>
                                            </>
                                        )}
                                    </p>
                                )}
                                {/* A poll that needs you. The card then opens the book's page with it open */}
                                {item.poll && (
                                    <p
                                        className={`flex gap-1.5 text-sm leading-snug ${
                                            item.hasComments || item.hasReactions ? "mt-1" : ""
                                        }`}
                                    >
                                        <CalendarSearch
                                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                                            aria-hidden="true"
                                        />
                                        <span className="min-w-0">
                                            {item.poll.readyToSet ? (
                                                <>
                                                    Everyone answered. Set the meeting for{" "}
                                                    <span className="font-semibold break-words">{item.title}</span>.
                                                </>
                                            ) : (
                                                <>
                                                    {item.poll.createdBy?.name ?? "Someone"} wants to find a time for{" "}
                                                    <span className="font-semibold break-words">{item.title}</span>. When
                                                    are you free?
                                                </>
                                            )}
                                        </span>
                                    </p>
                                )}
                                {item.meetingLines.length > 0 && (
                                    <ul
                                        className={`flex flex-col gap-0.5 text-sm leading-snug ${
                                            item.hasComments || item.hasReactions ? "mt-1" : ""
                                        }`}
                                    >
                                        {item.meetingLines.slice(0, MAX_MEETING_LINES).map((line, i) => (
                                            <li key={i} className="flex gap-1.5">
                                                <Calendar
                                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                                                    aria-hidden="true"
                                                />
                                                <span className="min-w-0">
                                                    {line}
                                                    {/* Without other news, the title isn't on the card yet */}
                                                    {i === 0 && !item.hasComments && !item.hasReactions && !item.poll && (
                                                        <>
                                                            {" "}
                                                            · <span className="font-semibold break-words">{item.title}</span>
                                                        </>
                                                    )}
                                                </span>
                                            </li>
                                        ))}
                                        {item.meetingLines.length > MAX_MEETING_LINES && (
                                            <li className="pl-5 text-xs text-muted-foreground">
                                                and {item.meetingLines.length - MAX_MEETING_LINES} more
                                            </li>
                                        )}
                                    </ul>
                                )}
                                <p className="mt-1 text-xs text-muted-foreground">
                                    <time dateTime={item.latestAt}>{formatTimeAgo(item.latestAt)}</time>
                                </p>
                            </div>
                        </Link>
                    </li>
                ))}
            </ul>
        </DashboardSection>
    );
}

export default WhatsNew;
