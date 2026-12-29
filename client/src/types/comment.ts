import type { ProgressUnit } from "@/types/book";

// Where in the book a comment is about. Percent is always out of 100
export interface CommentPlace {
    unit: ProgressUnit;
    number: number;
    total: number;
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
    // A reply in the chain is new. Also sent for hidden comments, without saying anything else
    hasNewReplies?: boolean;
    text?: string;
    replies?: CommentReply[];
}
