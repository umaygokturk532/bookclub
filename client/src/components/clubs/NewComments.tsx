import { Link } from "react-router";
import UserAvatar from "@/components/UserAvatar";
import { getBookStyle } from "@/components/dashboard/book-style";
import DashboardSection from "@/components/dashboard/DashboardSection";
import { formatTimeAgo } from "@/lib/comments";
import type { BookActivity } from "@/types/club";

const MAX_AVATARS = 3;

// "Sam commented on", "3 new comments from Sam on", "5 new comments from Sam and Elif on",
// or "8 new comments from Sam and 2 others on". The title comes after it
function describeActivity({ count, writers }: BookActivity) {
    const [first, second] = writers;
    if (count === 1) return `${first.name} commented on`;

    let names = first.name;
    if (writers.length === 2) names = `${first.name} and ${second.name}`;
    if (writers.length > 2) names = `${first.name} and ${writers.length - 1} others`;
    return `${count} new comments from ${names} on`;
}

// The colour only depends on the title, so it matches the same book on the shelves
function getCoverColor({ bookId, title }: BookActivity) {
    return getBookStyle({ id: bookId, title, author: "", coverUrl: null, pageCount: null }).color;
}

interface NewCommentsProps {
    // Only this club's books with new comments
    activity: BookActivity[];
}

// New comments in a club's discussions. Hidden when there's nothing new
function NewComments({ activity }: NewCommentsProps) {
    // ?.length: skip a broken item from the server instead of crashing
    const items = activity.filter((item) => item.writers?.length > 0);
    if (items.length === 0) return null;

    return (
        <DashboardSection title="New comments">
            {/* The same cards as "Reading together" */}
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                    <li key={item.bookId}>
                        {/* The whole card is one link to the discussion on the book's page */}
                        <Link
                            to={`/clubs/${item.clubId}/books/${item.bookId}#discussion`}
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
                                {/* The text already says who wrote them, so screen readers skip the pictures */}
                                <div className="mb-2 flex -space-x-1.5" aria-hidden="true">
                                    {item.writers.slice(0, MAX_AVATARS).map((writer) => (
                                        <div key={writer.id} className="rounded-full ring-2 ring-card">
                                            <UserAvatar name={writer.name} image={writer.image} size="xs" />
                                        </div>
                                    ))}
                                </div>
                                <p className="text-sm leading-snug">
                                    {describeActivity(item)}{" "}
                                    <span className="font-semibold break-words">{item.title}</span>
                                </p>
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

export default NewComments;
