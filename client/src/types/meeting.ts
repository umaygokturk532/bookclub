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
}

// What the form sends
export interface MeetingInput {
    startsAt: string;
    location: string;
    place: CommentPlace | null;
}
