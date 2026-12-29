import type { Comment } from "../generated/prisma/client.js";
import { getCommentPercent, getReaderPercent, type ChapterMap, type ReaderCopy } from "./places.js";

// Known chapters for the comment's total number of chapters, and for the reader's
export interface KnownChapters {
    forComment: ChapterMap;
    forReader: ChapterMap;
}

const noChapters: KnownChapters = { forComment: new Map(), forReader: new Map() };

// A comment with its place, for the rule below
type PlacedComment = Pick<Comment, "userId" | "placeUnit" | "placeNumber" | "placeTotal" | "placePercent">;

// THE SPOILER RULE. Can this reader see this comment? Every comment goes through here
// before the server sends it.
// - A comment without a place is open for everyone.
// - Your own comments are always open to you.
// - If your copy is on Finished, everything is open.
// - If it's on To be read, or not on your shelves at all, every comment with a place is hidden.
// - On Reading now: if the comment is about a chapter and you also save chapters, we compare
//   chapter with chapter.
// - Otherwise we compare percent with percent, worked out in lib/places.ts for both the comment
//   and you, so it always agrees with what the page shows. Nothing is rounded first. Two copies
//   can have different page counts, so page numbers are never compared directly. A chapter
//   comment uses the percent the writer typed, else the known one for that chapter, else
//   number / total. Your own chapter uses the known percent, else number / total.
// - If we can't work it out, for example because a total is missing, it stays hidden.
export function canSeeComment(
    comment: PlacedComment,
    readerId: string,
    copy: ReaderCopy | null,
    known: KnownChapters = noChapters
) {
    if (comment.userId === readerId) return true;
    return hasReachedComment(comment, copy, known);
}

// Has the reader reached the comment's place? The spoiler rule above without the exception for
// your own comments: your own comment further in the book is still ahead of you. The timeline on
// the progress bar uses it, so it always agrees with what's hidden
export function hasReachedComment(comment: PlacedComment, copy: ReaderCopy | null, known: KnownChapters = noChapters) {
    const { placeUnit, placeNumber, placeTotal } = comment;

    if (placeUnit === null || placeNumber === null) return true;
    if (!copy || copy.shelf === "TO_READ") return false;
    if (copy.shelf === "FINISHED") return true;

    if (placeUnit === "CHAPTERS" && copy.progressUnit === "CHAPTERS") {
        return copy.currentChapter >= placeNumber;
    }

    if (!placeTotal) return false;
    const place = { unit: placeUnit, number: placeNumber, total: placeTotal, percent: comment.placePercent };
    const commentPercent =
        getCommentPercent(place, known.forComment) ??
        // A chapter we don't know: number / total, as the rule always did
        (placeNumber * 100) / placeTotal;
    const readerPercent = getReaderPercent(copy, known.forReader);

    if (readerPercent === null) return false;
    return readerPercent >= commentPercent;
}
