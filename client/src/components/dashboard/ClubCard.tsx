import { Link } from "react-router";
import { Heart, MessageCircle } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import { getBookStyle } from "@/components/dashboard/book-style";
import type { ClubSummary, CurrentBook } from "@/types/club";

const MAX_AVATARS = 3;

function formatMeeting(date: string) {
    return new Date(date).toLocaleDateString("en", {
        weekday: "short",
        month: "short",
        day: "numeric",
    });
}

// Who finished the book. Gives back null if nobody has, or everyone has
function getFinishers(book?: CurrentBook) {
    // ?? []: an older server doesn't send readers yet, and then we show nothing
    const readers = book?.readers ?? [];
    const finished = readers.filter((reader) => reader.shelf === "FINISHED");
    const stillReading = readers.length - finished.length;

    if (finished.length === 0 || stillReading === 0) return null;
    return finished;
}

interface ClubCardProps {
    club: ClubSummary;
    // How many new comments there are in this club's discussions
    newComments?: number;
    // How many new reactions others put on your comments
    newReactions?: number;
}

// "2 new comments and 1 new reaction", only with the parts that exist
function describeNew(comments: number, reactions: number) {
    const parts = [
        comments > 0 ? `${comments} new ${comments === 1 ? "comment" : "comments"}` : null,
        reactions > 0 ? `${reactions} new ${reactions === 1 ? "reaction" : "reactions"}` : null,
    ];
    return parts.filter(Boolean).join(" and ");
}

function ClubCard({ club, newComments = 0, newReactions = 0 }: ClubCardProps) {
    const { currentBooks, line, members, nextMeeting, yourPlace } = club;
    const book = currentBooks.at(0);
    const otherBooks = currentBooks.length - 1;
    const finishers = getFinishers(book);
    const otherMembers = members.length - MAX_AVATARS;
    // Both together in the bubble. 0 shows nothing
    const newTotal = newComments + newReactions;
    // A speech bubble with at least one new comment, a heart with only reactions
    const BubbleIcon = newComments > 0 ? MessageCircle : Heart;

    return (
        <Link
            to={`/clubs/${club.id}`}
            className="relative flex flex-col gap-4 rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-lg"
        >
            {/* A bubble like in a messaging app, half over the top right corner.
                The card stays one link: the club's page shows what's new on which book */}
            {newTotal > 0 && (
                <span className="absolute -top-2.5 -right-2.5 flex h-7 items-center gap-1 rounded-full bg-primary px-2.5 text-xs font-semibold text-primary-foreground shadow-md ring-2 ring-background">
                    <BubbleIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span aria-hidden="true">{newTotal > 9 ? "9+" : newTotal}</span>
                    <span className="sr-only">{describeNew(newComments, newReactions)}</span>
                </span>
            )}

            {/* pr-8 keeps a long name from going under the bubble */}
            <h3 className={`font-serif text-lg leading-tight font-semibold ${newTotal > 0 ? "pr-8" : ""}`}>
                {club.name}
            </h3>

            {/* Current book */}
            {book ? (
                <div className="flex items-center gap-3.5">
                    <div
                        className="h-24 w-16 shrink-0 overflow-hidden rounded-sm shadow-md"
                        style={{ backgroundColor: getBookStyle(book).color }}
                    >
                        {book.coverUrl && (
                            <img src={book.coverUrl} alt="" className="h-full w-full object-cover" />
                        )}
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">
                            Reading now{" "}
                            {otherBooks > 0 && (
                                <span className="font-semibold whitespace-nowrap text-card-foreground">
                                    +{otherBooks} more
                                </span>
                            )}
                        </p>
                        <p className="line-clamp-2 leading-snug font-semibold">{book.title}</p>
                        {yourPlace && (
                            <p className="mt-0.5 text-sm text-muted-foreground">You: {yourPlace}</p>
                        )}
                    </div>
                </div>
            ) : (
                <p className="text-sm text-muted-foreground">
                    No book yet. Pick one to start reading together.
                </p>
            )}

            {/* Who finished the book: the first one's picture, and how many more */}
            {finishers && (
                <div className="flex items-center gap-2 text-sm">
                    <span className="shrink-0" title={finishers[0].name} aria-hidden="true">
                        <UserAvatar name={finishers[0].name} image={finishers[0].image} size="xs" />
                    </span>
                    <p>
                        {/* The picture doesn't say who it is, so screen readers get the name */}
                        <span className="sr-only">{finishers[0].name} </span>
                        {finishers.length > 1 && `+ ${finishers.length - 1} more `}
                        finished the book
                    </p>
                </div>
            )}

            {/* Favourite highlight or last comment */}
            {line && (
                <div>
                    <p className="line-clamp-3 font-serif text-[15px] leading-7">
                        <span
                            className={`${line.type === "highlight" ? "bg-[#FFE38F]" : "bg-[#AEE3D0]"} box-decoration-clone rounded px-1.5 py-0.5 text-[#4A3F35]`}
                        >
                            {line.text}
                        </span>
                    </p>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                        {line.type === "highlight" ? "Favourite highlight" : "Last comment"}, from{" "}
                        {line.memberName}
                    </p>
                </div>
            )}

            {/* Members and next meeting. mt-auto keeps this at the bottom of the card */}
            <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-4">
                <div className="flex -space-x-1.5" title={members.map((m) => m.name).join(", ")}>
                    {members.slice(0, MAX_AVATARS).map((member) => (
                        <div key={member.id} className="rounded-full ring-2 ring-card">
                            <UserAvatar name={member.name} image={member.image} size="xs" />
                        </div>
                    ))}
                    {otherMembers > 0 && (
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-[11px] font-bold text-secondary-foreground ring-2 ring-card">
                            +{otherMembers}
                        </div>
                    )}
                </div>
                <p className="text-xs font-semibold whitespace-nowrap">
                    {nextMeeting ? formatMeeting(nextMeeting) : "No meeting yet"}
                </p>
            </div>
        </Link>
    );
}

export default ClubCard;