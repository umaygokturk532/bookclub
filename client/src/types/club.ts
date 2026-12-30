import type { Reader, ShelfBook } from "@/types/book";
import type { ReactionEmoji } from "@/types/comment";

export interface ClubMember {
    id: string;
    name: string;
    image: string | null;
}

// The one line shown on a card: a favourite highlight or the last comment
export interface ClubLine {
    type: "highlight" | "comment";
    text: string;
    memberName: string;
}

// A book the club is reading now
export interface CurrentBook extends ShelfBook {
    // Optional, because an older server doesn't send it yet
    readers?: Reader[];
}

export interface ClubSummary {
    id: string;
    name: string;
    description: string | null;
    // Every book the club is reading, the most recently active one first
    currentBooks: CurrentBook[];
    // Where you are in the first book, for example "Page 120 of 448"
    yourPlace: string | null;
    line: ClubLine | null;
    members: ClubMember[];
    nextMeeting: string | null;
    // Every member is going to it
    nextMeetingEveryoneGoing: boolean;
}

export type ClubRole = "OWNER" | "MEMBER";

// Everything the club page needs
export interface ClubDetails {
    id: string;
    name: string;
    description: string | null;
    inviteCode: string;
    members: (ClubMember & { role: ClubRole })[];
    // The soonest coming meeting, with its book. Optional, because an older server doesn't send it
    nextMeeting?: { startsAt: string; bookId: string; title: string; everyoneGoing?: boolean } | null;
}

// What you see when you open an invite link
export interface ClubInvite {
    clubId: string;
    name: string;
    description: string | null;
    memberCount: number;
    isMember: boolean;
}
// New reactions from others on your own comments and replies in one book
export interface ReactionActivity {
    count: number;
    // How many of your comments and replies got them
    commentCount: number;
    // The different emoji, in the usual order
    emoji: ReactionEmoji[];
    // Each person once, the most recent first
    people: ClubMember[];
}

// A meeting alert: who did what, and the meeting's (or the suggested) time
export interface MeetingNotice {
    type: "PLANNED" | "MOVED" | "CANCELLED" | "GOING" | "CANT" | "SUGGESTED";
    person: ClubMember;
    startsAt: string;
    createdAt: string;
}

// What's new on one book in one club. Never the comments' text or place
export interface BookActivity {
    clubId: string;
    bookId: string;
    title: string;
    coverUrl: string | null;
    // New comments. 0 if there are only new reactions
    count: number;
    // The newest comment or reaction
    latestAt: string;
    // Each person once, the most recent writer first
    writers: ClubMember[];
    // null without new reactions. Optional, because an older server doesn't send it
    reactions?: ReactionActivity | null;
    // Unseen meeting alerts, newest first. null without any. Optional for older servers
    meetings?: { count: number; notices: MeetingNotice[] } | null;
    // An open "find a time" poll that needs you: answer it, or (planner and owner) set the
    // meeting. It stays until you answer or the time is set. null without. Optional for older servers
    poll?: { needsYourAnswer: boolean; readyToSet: boolean; createdBy: { name: string } | null } | null;
}
