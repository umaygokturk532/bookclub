import type { Comment, UserBook } from "../generated/prisma/client.js";

// The reader's own copy of the book, with the book's page count for when they didn't type their own
type ReaderCopy = UserBook & { book: { pageCount: number | null } };

// How far the reader is, as a fraction: number out of total, in the unit they saved.
// null if we don't know the total
function getReaderFraction(copy: ReaderCopy) {
    if (copy.progressUnit === "PERCENT") return { number: copy.currentPercent, total: 100 };
    if (copy.progressUnit === "CHAPTERS") {
        return copy.totalChapters ? { number: copy.currentChapter, total: copy.totalChapters } : null;
    }
    const pages = copy.totalPages ?? copy.book.pageCount;
    return pages ? { number: copy.currentPage, total: pages } : null;
}

// THE SPOILER RULE. Can this reader see this comment? Every comment goes through here
// before the server sends it.
// - A comment without a place is open for everyone.
// - Your own comments are always open to you.
// - If your copy is on Finished, everything is open.
// - If it's on To be read, or not on your shelves at all, every comment with a place is hidden.
// - On Reading now: if the comment is about a chapter and you also save chapters, we compare
//   chapter with chapter. Otherwise we compare how far each one is in the book (number / total),
//   because two copies can have different page counts.
// - If we can't work it out, for example because a total is missing, it stays hidden.
export function canSeeComment(
    comment: Pick<Comment, "userId" | "placeUnit" | "placeNumber" | "placeTotal">,
    readerId: string,
    copy: ReaderCopy | null
) {
    const { placeUnit, placeNumber, placeTotal } = comment;

    if (placeUnit === null || placeNumber === null) return true;
    if (comment.userId === readerId) return true;
    if (!copy || copy.shelf === "TO_READ") return false;
    if (copy.shelf === "FINISHED") return true;

    if (placeUnit === "CHAPTERS" && copy.progressUnit === "CHAPTERS") {
        return copy.currentChapter >= placeNumber;
    }

    const reader = getReaderFraction(copy);
    if (!reader || !placeTotal) return false;

    // reader.number / reader.total >= placeNumber / placeTotal, without dividing.
    // Multiplying both sides keeps the numbers exact, so nothing is rounded
    return reader.number * placeTotal >= placeNumber * reader.total;
}
