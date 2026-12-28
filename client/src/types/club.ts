import type { ShelfBook } from "@/types/book";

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
    // How many members finished it, and how many the club is still waiting for
    finishedCount: number;
    waitingFor: number;
    finishedByYou: boolean;
    yourPage: number;
    // null means your copy has as many pages as the book itself
    yourTotalPages: number | null;
}

export interface ClubSummary {
    id: string;
    name: string;
    description: string | null;
    // Every book the club is reading, the most recently active one first
    currentBooks: CurrentBook[];
    // Where you are in the first book, for example "page 120 of 448"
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