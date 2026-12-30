import type { CommentPlace, ReaderPlace } from "@/types/comment";
import type { MeetingPerson } from "@/types/meeting";

export type PollAnswer = "WORKS" | "IF_NEEDED";

// One possible time in a "find a time" poll
export interface PollOption {
    id: string;
    startsAt: string;
    works: MeetingPerson[];
    ifNeeded: MeetingPerson[];
    yourAnswer: PollAnswer | null;
    // It works for every member (at least 2), counting "If needed" too
    everyone: boolean;
    // You may make this time the meeting
    canSet: boolean;
}

// "Find a time together" for one book in one club
export interface MeetingPoll {
    id: string;
    location: string | null;
    place: CommentPlace | null;
    readerPlace: ReaderPlace | null;
    // null if they left the club or deleted their account
    createdBy: MeetingPerson | null;
    // You started it, or you're the club's owner
    canEdit: boolean;
    youAnswered: boolean;
    answeredCount: number;
    memberCount: number;
    // The members who answered, for "can't" when a time is set
    answeredIds: string[];
    // All its times are over
    allOver: boolean;
    bestOptionId: string | null;
    options: PollOption[];
}

// A poll in the calendar's small rows
export interface CalendarPoll {
    id: string;
    club: { id: string; name: string };
    book: { id: string; title: string; coverUrl: string | null };
    youAnswered: boolean;
}

// What the poll form sends
export interface PollInput {
    startsAts: string[];
    location: string;
    place: CommentPlace | null;
}
