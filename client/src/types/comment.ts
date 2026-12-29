import type { ProgressUnit } from "@/types/book";

// Where in the book a comment is about. Percent is always out of 100
export interface CommentPlace {
    unit: ProgressUnit;
    number: number;
    total: number;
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
}

// A comment in a club's discussion of a book. A hidden one (a spoiler you haven't
// reached) comes without its text and replies: the server leaves them out
export interface BookComment extends Omit<CommentReply, "text"> {
    place: CommentPlace | null;
    isHidden: boolean;
    replyCount: number;
    text?: string;
    replies?: CommentReply[];
}
