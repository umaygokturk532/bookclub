import type { ProgressUnit, UserBook } from "../generated/prisma/client.js";
import { prisma } from "./prisma.js";
import { isProgressUnit, MAX_CHAPTERS, MAX_PAGES } from "./shelf-books.js";

// ALL CONVERTING BETWEEN PAGES, CHAPTERS AND PERCENT IS HERE.
// Showing a place, sorting and the spoiler rule all use these functions, so they always agree.
// Percents are kept exact (not rounded) until we show them. We always multiply before dividing,
// so 29 of 100 pages is exactly 29, not 28.999...

// Where in the book a comment is about
export interface CommentPlace {
    unit: ProgressUnit;
    number: number;
    total: number;
    // Only for chapters: how far into the book the writer said that chapter is
    percent: number | null;
}

// The reader's own copy of the book, with the book's page count for when they didn't type their own
export type ReaderCopy = UserBook & { book: { pageCount: number | null } };

// Known chapters for one book and one total number of chapters: chapter number → percent
export type ChapterMap = Map<number, number>;

// The middle number. With an even count, halfway between the two middle ones
function median(numbers: number[]) {
    const sorted = [...numbers].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// We learn where chapters are from what members type with their chapter comments, in all clubs.
// Only the numbers are used, never who wrote them or in which club. Chapters are only compared
// with comments that have the same total number of chapters. Gives back a function:
// the known chapters for one total
export async function getKnownChapters(bookId: string) {
    return (await getKnownChaptersForBooks([bookId]))(bookId);
}

// The same for many books at once, with one query (for the calendar).
// Gives back a function: the known chapters of one book, for one total
export async function getKnownChaptersForBooks(bookIds: string[]) {
    const rows =
        bookIds.length === 0
            ? []
            : await prisma.comment.findMany({
                  where: { bookId: { in: bookIds }, placeUnit: "CHAPTERS", placePercent: { not: null } },
                  select: { bookId: true, placeNumber: true, placeTotal: true, placePercent: true },
              });

    return (bookId: string) =>
        (total: number | null): ChapterMap => {
            const answers = new Map<number, number[]>();
            for (const row of rows) {
                if (row.bookId !== bookId || row.placeTotal !== total) continue;
                if (row.placeNumber === null || row.placePercent === null) continue;
                answers.set(row.placeNumber, [...(answers.get(row.placeNumber) ?? []), row.placePercent]);
            }
            // More than one answer for a chapter: the middle one
            return new Map([...answers].map(([chapter, percents]) => [chapter, median(percents)]));
        };
}

// Your own copy of the book and the known chapters, for showing places in your own unit
export async function getReaderContext(userId: string, bookId: string) {
    const copy = await prisma.userBook.findUnique({
        where: { userId_bookId: { userId, bookId } },
        include: { book: { select: { pageCount: true } } },
    });
    const knownOf = await getKnownChapters(bookId);
    return { copy, knownOf };
}

// The page count of the reader's own copy, or the book's, or null
function getReaderPages(copy: ReaderCopy) {
    return copy.totalPages ?? copy.book.pageCount;
}

// A chapter as a percent: the comment's own percent, else the known one, else unknown (null)
function chapterToPercent(chapter: number, ownPercent: number | null, known: ChapterMap) {
    return ownPercent ?? known.get(chapter) ?? null;
}

// A percent as a chapter, only from known chapters. Exact if we know it. Otherwise we estimate
// between the closest known chapter below and above, but only if they're at most 3 chapters apart.
// We never pretend all chapters have the same length. Gives back null if we can't tell
export function percentToChapter(percent: number, known: ChapterMap) {
    let below: [number, number] | null = null;
    let above: [number, number] | null = null;

    for (const [chapter, chapterPercent] of known) {
        if (chapterPercent === percent) return chapter;
        if (chapterPercent < percent && (!below || chapterPercent > below[1])) below = [chapter, chapterPercent];
        if (chapterPercent > percent && (!above || chapterPercent < above[1])) above = [chapter, chapterPercent];
    }

    if (!below || !above || above[0] - below[0] > 3 || above[0] <= below[0]) return null;

    // In between, in proportion to the percents
    const share = (percent - below[1]) / (above[1] - below[1]);
    return Math.round(below[0] + share * (above[0] - below[0]));
}

// How far into the book a comment is, as an exact percent, or null if we don't know.
// known: the known chapters for the comment's own total number of chapters
export function getCommentPercent(place: CommentPlace, known: ChapterMap) {
    if (place.unit === "PERCENT") return place.number;
    if (place.unit === "PAGES") return (place.number * 100) / place.total;
    return chapterToPercent(place.number, place.percent, known);
}

// For sorting only: like getCommentPercent, but a chapter we don't know uses number / total
export function getSortPercent(place: CommentPlace, known: ChapterMap) {
    return getCommentPercent(place, known) ?? (place.number * 100) / place.total;
}

// How far the reader is, as an exact percent, or null if we don't know.
// known: the known chapters for the reader's own total number of chapters.
// A chapter we don't know uses number / total, like the spoiler rule always did
export function getReaderPercent(copy: ReaderCopy, known: ChapterMap) {
    if (copy.progressUnit === "PERCENT") return copy.currentPercent;
    if (copy.progressUnit === "PAGES") {
        const pages = getReaderPages(copy);
        return pages ? (copy.currentPage * 100) / pages : null;
    }
    if (!copy.totalChapters) return null;
    return known.get(copy.currentChapter) ?? (copy.currentChapter * 100) / copy.totalChapters;
}

// "Page 112", "Chapter 12" or "45%": a place as it was written
export function describeAsWritten(place: CommentPlace) {
    if (place.number >= place.total) return "The end";
    if (place.unit === "PERCENT") return `${place.number}%`;
    return `${place.unit === "PAGES" ? "Page" : "Chapter"} ${place.number}`;
}

// A place in the reader's own unit, for example "About page 112" or "Chapter 12 · 43%".
// isConverted is true when it isn't exactly as it was written, so the page can say how it was.
// commentKnown: known chapters for the comment's total. readerKnown: for the reader's total
export function describeForReader(
    place: CommentPlace,
    copy: ReaderCopy | null,
    commentKnown: ChapterMap,
    readerKnown: ChapterMap
) {
    const asWritten = { text: describeAsWritten(place), isConverted: false };

    // Without the book on your shelves, or on To be read, it shows as it was written.
    // The end of the book is always "The end"
    if (!copy || copy.shelf === "TO_READ" || place.number >= place.total) return asWritten;

    const percent = getCommentPercent(place, commentKnown);
    const pages = getReaderPages(copy);
    const converted = (text: string) => ({ text, isConverted: true });

    if (copy.progressUnit === "PAGES") {
        if (place.unit === "PAGES") {
            if (place.total === pages || !pages) return asWritten;
            // A page in a copy with another page count, turned into a page in yours
            return converted(`About page ${Math.round((place.number * pages) / place.total)}`);
        }
        if (place.unit === "PERCENT") {
            return pages ? converted(`About page ${Math.round((place.number * pages) / 100)}`) : asWritten;
        }
        // A chapter: the chapter, and the page in your copy if we know where it is
        if (percent === null || !pages) return asWritten;
        return converted(`Chapter ${place.number} · about page ${Math.round((percent * pages) / 100)}`);
    }

    if (copy.progressUnit === "PERCENT") {
        if (place.unit === "PERCENT") return asWritten;
        if (place.unit === "PAGES") return converted(`${Math.round(percent!)}%`);
        if (percent === null) return asWritten;
        return converted(`Chapter ${place.number} · ${Math.round(percent)}%`);
    }

    // You read by chapters
    if (place.unit === "CHAPTERS" && place.total === copy.totalChapters) return asWritten;
    if (percent === null) return asWritten;
    const chapter = percentToChapter(percent, readerKnown);
    return chapter === null ? asWritten : converted(`About chapter ${chapter}`);
}

// How far the reader still has to go to reach a place, in their own unit. For a meeting's
// "read up to": { reached: true }, or { left: 52, unit: "PAGES" }, or null if we can't tell.
// It uses the same converting as everything else, so it agrees with what the page shows
export function getDistanceForReader(
    place: CommentPlace,
    copy: ReaderCopy | null,
    commentKnown: ChapterMap,
    readerKnown: ChapterMap
): { reached: true } | { reached: false; left: number; unit: ProgressUnit } | null {
    if (!copy || copy.shelf === "TO_READ") return null;
    if (copy.shelf === "FINISHED") return { reached: true };

    const percent = getCommentPercent(place, commentKnown);
    const readerPercent = getReaderPercent(copy, readerKnown);
    if (percent !== null && readerPercent !== null && readerPercent >= percent) return { reached: true };

    // The place in the reader's own unit, then the difference
    let left: number | null = null;
    if (copy.progressUnit === "PAGES") {
        const pages = getReaderPages(copy);
        if (place.unit === "PAGES" && place.total === pages) left = place.number - copy.currentPage;
        else if (pages && percent !== null) left = Math.round((percent * pages) / 100) - copy.currentPage;
    } else if (copy.progressUnit === "PERCENT") {
        if (percent !== null) left = Math.ceil(percent - copy.currentPercent);
    } else if (place.unit === "CHAPTERS" && place.total === copy.totalChapters) {
        left = place.number - copy.currentChapter;
        if (left <= 0) return { reached: true };
    } else if (percent !== null) {
        const chapter = percentToChapter(percent, readerKnown);
        if (chapter !== null) left = chapter - copy.currentChapter;
    }

    // Rounding can make it 0 or less while it's not quite reached: then we don't say
    if (left === null || left <= 0) return null;
    return { reached: false, left, unit: copy.progressUnit };
}

// A place someone typed, after it was checked. null means no place
export type Place = {
    unit: "PAGES" | "CHAPTERS" | "PERCENT";
    number: number;
    total: number;
    percent: number | null;
} | null;

// Checks a place someone typed: a comment's place, or a meeting's "read up to".
// null or nothing means no place. Gives back an error, or the place
export function readPlace(place: any): { error: string } | { place: Place } {
    if (place == null) return { place: null };

    const { unit, number } = place;
    if (!isProgressUnit(unit)) return { error: "Pick page, chapter or percent." };

    // A percent is always out of 100
    const total = unit === "PERCENT" ? 100 : place.total;
    const word = unit === "PAGES" ? "page" : unit === "CHAPTERS" ? "chapter" : "percent";

    if (unit !== "PERCENT") {
        const max = unit === "PAGES" ? MAX_PAGES : MAX_CHAPTERS;
        if (!Number.isInteger(total) || total < 1 || total > max) {
            return { error: `Type how many ${word}s your book has.` };
        }
    }
    if (!Number.isInteger(number) || number < 0 || number > total) {
        return { error: `Type a ${word} from 0 to ${total}.` };
    }

    // Only for chapters: how far into the book the chapter is. Empty is fine
    let percent: number | null = null;
    if (unit === "CHAPTERS" && place.percent != null && place.percent !== "") {
        percent = place.percent;
        if (!Number.isInteger(percent) || percent! < 0 || percent! > 100) {
            return { error: "Type a percent from 0 to 100, or leave it empty." };
        }
    }

    return { place: { unit, number, total, percent } };
}
