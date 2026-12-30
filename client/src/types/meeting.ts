import type { ProgressUnit } from "@/types/book";
import type { CommentPlace, ReaderPlace } from "@/types/comment";

export type MeetingAnswer = "GOING" | "CANT";

// Never the email
export interface MeetingPerson {
    id: string;
    name: string;
    image: string | null;
}

// How far you still have to go to the "read up to" place, in your own unit
export type MeetingDistance = { reached: true } | { reached: false; left: number; unit: ProgressUnit };

// Another time someone suggested. works / doesnt: "Works for me" and "Doesn't work"
export interface MeetingSuggestion {
    id: string;
    startsAt: string;
    by: MeetingPerson;
    works: MeetingPerson[];
    doesnt: MeetingPerson[];
    yourVote: MeetingAnswer | null;
    // You suggested it, planned the meeting, or you're the club's owner
    canRemove: boolean;
    // It works for every current member (at least 2)
    everyoneWorks: boolean;
}

// A meeting about one book in one club
export interface Meeting {
    id: string;
    startsAt: string;
    // A place or a video call link
    location: string | null;
    // "Read up to" as it was written, for editing. The same kind of place as a comment's
    place: CommentPlace | null;
    // "Read up to" in your own unit
    readerPlace: ReaderPlace | null;
    // null if we can't tell
    distance: MeetingDistance | null;
    going: MeetingPerson[];
    cant: MeetingPerson[];
    yourAnswer: MeetingAnswer | null;
    // You made it, or you're the club's owner
    canEdit: boolean;
    // The ones below are optional, because an older server doesn't send them
    // Current members who haven't answered yet
    noAnswer?: MeetingPerson[];
    // Every current member is going, and the club has at least 2 members
    everyoneGoing?: boolean;
    // Other times, soonest first. Ones in the past aren't sent
    suggestions?: MeetingSuggestion[];
    // The reading goal: its exact percent in the book, and how far you are on the way to it
    // (0 to 1, null if we don't know where you are). null without a goal
    goal?: { percent: number; progress: number | null } | null;
    // Who planned it. null: they deleted their account or left the club
    plannedBy?: MeetingPerson | null;
}

// A meeting in the calendar: the same as on the book page, with its club and book
export interface CalendarMeeting extends Meeting {
    club: { id: string; name: string };
    book: { id: string; title: string; coverUrl: string | null };
}

// What the form sends
export interface MeetingInput {
    startsAt: string;
    location: string;
    place: CommentPlace | null;
}
