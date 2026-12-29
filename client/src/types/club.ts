import type { Reader, ShelfBook } from "@/types/book";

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
}

export type ClubRole = "OWNER" | "MEMBER";

// Everything the club page needs
export interface ClubDetails {
    id: string;
    name: string;
    description: string | null;
    inviteCode: string;
    members: (ClubMember & { role: ClubRole })[];
}

// What you see when you open an invite link
export interface ClubInvite {
    clubId: string;
    name: string;
    description: string | null;
    memberCount: number;
    isMember: boolean;
}
// New comments on one book in one club. Never their text or place
export interface BookActivity {
    clubId: string;
    bookId: string;
    title: string;
    coverUrl: string | null;
    count: number;
    latestAt: string;
    // Each person once, the most recent writer first
    writers: ClubMember[];
}
