import type { ProgressUnit } from "@/types/book";

// Where in the book a comment is about. Percent is always out of 100
export interface CommentPlace {
    unit: ProgressUnit;
    number: number;
    total: number;
    // Only for chapters: how far into the book the writer said it is, 0 to 100. Optional
    percent?: number | null;
}

// A place in the reader's own unit, for example "About page 112". isConverted is true when it
// isn't exactly how it was written, so we can show how it was
export interface ReaderPlace {
    text: string;
    isConverted: boolean;
}

// The five emoji: ❤️ 😂 😮 😢 🤔
export type ReactionEmoji = "HEART" | "LAUGH" | "WOW" | "SAD" | "THINK";

// One emoji on a comment: how many, if you used it, and who (names, never emails)
export interface Reaction {
    emoji: ReactionEmoji;
    count: number;
    isYours: boolean;
    names: string[];
    // A new reaction from someone else on your own comment. Optional for older servers
    isNew?: boolean;
}

// Never the email
export interface CommentWriter {
    id: string;
    name: string;
    image: string | null;
}

// A reply. It has no place of its own, it follows its comment
export interface CommentReply {
    id: string;
    writer: CommentWriter;
    isYours: boolean;
    canDelete: boolean;
    createdAt: string;
    editedAt: string | null;
    text: string;
    // The reply it answers, or null (or missing, from an older server) for the comment at the top
    replyToId?: string | null;
    // Someone else wrote it after you last looked. Optional, because an older server doesn't send it
    isNew?: boolean;
    // Only for open comments. Optional, because an older server doesn't send them
    reactions?: Reaction[];
}

// A comment in a club's discussion of a book. A hidden one (a spoiler you haven't
// reached) comes without its text and replies: the server leaves them out
export interface BookComment extends Omit<CommentReply, "text" | "replyToId"> {
    place: CommentPlace | null;
    isHidden: boolean;
    replyCount: number;
    // The newest time in the whole chain, also replies you can't see
    latestAt?: string;
    // The place in your own unit. Optional, because an older server doesn't send it
    readerPlace?: ReaderPlace | null;
    // How far into the book it is, as an exact percent, only for sorting
    sortPercent?: number | null;
    // You've reached its place (or it's behind you). For the timeline on your progress bar.
    // Optional, because an older server doesn't send it: then the bar shows no marks
    hasReached?: boolean;
    // A reply in the chain is new. Also sent for hidden comments, without saying anything else
    hasNewReplies?: boolean;
    text?: string;
    replies?: CommentReply[];
}
