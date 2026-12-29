import { Check } from "lucide-react";
import { getBookStyle } from "@/components/dashboard/book-style";
import { formatMeetingTime, getMeetingLook, isOver, lookNames } from "@/lib/meetings";
import type { CalendarMeeting } from "@/types/meeting";

interface MeetingListProps {
    // "Coming up", or the chosen day
    title: string;
    // null while loading
    meetings: CalendarMeeting[] | null;
    // "My meetings" also shows the club's name
    showClub: boolean;
    emptyText: string;
    onOpen: (meeting: CalendarMeeting) => void;
}

// The colour only depends on the title, so it matches the same book on the shelves
function getCoverColor(book: CalendarMeeting["book"]) {
    return getBookStyle({ id: book.id, title: book.title, author: "", coverUrl: null, pageCount: null }).color;
}

// The meetings of a chosen day, or the next ones ("Coming up"). Each row opens the meeting
function MeetingList({ title, meetings, showClub, emptyText, onOpen }: MeetingListProps) {
    return (
        <div>
            <h3 className="mb-3 font-serif text-lg font-semibold">{title}</h3>

            {!meetings ? (
                <div className="h-24 animate-pulse rounded-lg bg-secondary/60" aria-label="Loading meetings" />
            ) : meetings.length === 0 ? (
                <p className="text-sm text-muted-foreground">{emptyText}</p>
            ) : (
                <ul className="flex flex-col gap-1">
                    {meetings.map((meeting) => {
                        const look = getMeetingLook(meeting);
                        return (
                            <li key={meeting.id}>
                                <button
                                    type="button"
                                    onClick={() => onOpen(meeting)}
                                    className={`flex w-full cursor-pointer gap-3 rounded-lg p-2 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring ${
                                        isOver(meeting) ? "opacity-60" : ""
                                    }`}
                                >
                                    <span
                                        className="h-12 w-8 shrink-0 overflow-hidden rounded-sm shadow-sm"
                                        style={{ backgroundColor: getCoverColor(meeting.book) }}
                                        aria-hidden="true"
                                    >
                                        {meeting.book.coverUrl && (
                                            <img src={meeting.book.coverUrl} alt="" className="h-full w-full object-cover" />
                                        )}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-1 text-sm font-medium">
                                            {look === "everyone" && (
                                                <Check className="h-3.5 w-3.5 shrink-0 text-success" strokeWidth={3} aria-hidden="true" />
                                            )}
                                            <span className={look === "cant" ? "text-muted-foreground line-through" : ""}>
                                                {formatMeetingTime(meeting.startsAt)}
                                            </span>
                                        </span>
                                        <span className="block truncate text-sm">{meeting.book.title}</span>
                                        <span className="block truncate text-xs text-muted-foreground">
                                            {showClub && `${meeting.club.name} · `}
                                            {meeting.going.length} going
                                            {/* The look in words, for screen readers */}
                                            <span className="sr-only">. {lookNames[look]}{isOver(meeting) ? ", over" : ""}</span>
                                        </span>
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

export default MeetingList;
