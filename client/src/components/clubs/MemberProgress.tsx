import UserAvatar from "@/components/UserAvatar";
import { describeProgress, hasStarted } from "@/lib/progress";
import type { Reader } from "@/types/book";

// The text and bar for one member
function getStatus(reader: Reader) {
    if (reader.shelf === "FINISHED") return { text: "Finished", percent: 100 };
    if (!hasStarted(reader)) return { text: "Not started", percent: 0 };

    return describeProgress(reader.progress);
}

interface MemberProgressListProps {
    readers: Reader[];
    className?: string;
}

// Only the list, so the club's page of a book can put it in its own card
export function MemberProgressList({
    readers,
    className = "flex flex-col gap-3",
}: MemberProgressListProps) {
    // Finished first, then the furthest along. Finished counts as 101, so it comes before
    // someone who is on the last page but hasn't said they finished yet
    const sorted = readers
        .map((reader) => ({ reader, status: getStatus(reader) }))
        .map((row) => ({ ...row, rank: row.reader.shelf === "FINISHED" ? 101 : row.status.percent }))
        .sort((a, b) => b.rank - a.rank);

    return (
        <ul className={className}>
            {sorted.map(({ reader, status }) => (
                <li key={reader.id} className="flex items-center gap-3">
                    <div className="shrink-0">
                        <UserAvatar name={reader.name} image={reader.image} size="xs" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                            <p className="truncate font-medium">
                                {reader.name}
                                {reader.isYou && (
                                    <span className="font-normal text-muted-foreground">
                                        {" "}
                                        (you)
                                    </span>
                                )}
                            </p>
                            <p className="shrink-0 text-xs text-muted-foreground">
                                {status.text}
                            </p>
                        </div>
                        {/* The text already says how far they are, so screen readers skip the bar */}
                        <div
                            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary"
                            aria-hidden="true"
                        >
                            <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${status.percent}%` }}
                            />
                        </div>
                    </div>
                </li>
            ))}
        </ul>
    );
}

interface MemberProgressProps {
    readers: Reader[];
    className?: string;
}

// How far every member is in a club's book. Shown next to the open book
function MemberProgress({ readers, className = "" }: MemberProgressProps) {
    return (
        <div className={`rounded-xl bg-card p-4 text-left text-card-foreground ${className}`}>
            <h3 className="mb-3 text-sm font-semibold">Members' progress</h3>
            <MemberProgressList readers={readers} />
        </div>
    );
}

export default MemberProgress;
