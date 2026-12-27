import { Link } from "react-router";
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

// Gives back null if nobody has finished the book, or everyone has
function getFinishMessage({ finishedCount, waitingFor, finishedByYou }: CurrentBook) {
    if (finishedCount === 0 || waitingFor === 0) return null;

    if (finishedByYou) {
        return `You finished it! Waiting for ${waitingFor} more.`;
    }
    return `${finishedCount} ${finishedCount === 1 ? "member" : "members"} finished it. ${waitingFor} still reading.`;
}

interface ClubCardProps {
    club: ClubSummary;
}

function ClubCard({ club }: ClubCardProps) {
    const { currentBooks, line, members, nextMeeting, yourPlace } = club;
    const book = currentBooks.at(0);
    const otherBooks = currentBooks.length - 1;
    const finishMessage = book && getFinishMessage(book);
    const otherMembers = members.length - MAX_AVATARS;

    return (
        <Link
            to={`/clubs/${club.id}`}
            className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-lg"
        >
            <h3 className="font-serif text-lg leading-tight font-semibold">{club.name}</h3>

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

            {/* Who finished the book */}
            {finishMessage && (
                <p className="rounded-lg rounded-tl-none bg-secondary px-3 py-2 text-sm text-secondary-foreground">
                    {finishMessage}
                </p>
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