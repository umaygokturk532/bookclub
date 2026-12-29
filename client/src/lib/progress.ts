import type { MyBook, Progress, ProgressUnit, Reader } from "@/types/book";

// Turns a Progress into numbers and a text like "Page 120 of 351", "Chapter 12 of 24" or "43%".
// Leave out unit to use the one the person saved. Give a unit to read the numbers saved for it
export function describeProgress(progress: Progress, unit = progress.unit) {
    if (unit === "PERCENT") {
        // ?? 0: an older server doesn't send currentPercent yet
        const current = progress.currentPercent ?? 0;
        return { current, total: 100, percent: current, text: `${current}%` };
    }

    const isPages = unit === "PAGES";
    const current = isPages ? progress.currentPage : progress.currentChapter;
    const total = isPages ? progress.totalPages : progress.totalChapters;
    const word = isPages ? "Page" : "Chapter";

    // Without a total we can't work out a percent, so the bar stays empty
    const percent = total ? Math.min(100, Math.round((current / total) * 100)) : 0;
    const text = total ? `${word} ${current} of ${total}` : `${word} ${current}`;

    return { current, total, percent, text };
}

// false for a book on "To read", or one you haven't read anything of yet.
// Check for "Finished" first: you can finish a book without saving any progress
export function hasStarted(reader: Reader) {
    return reader.shelf !== "TO_READ" && describeProgress(reader.progress).current > 0;
}

// What a book you've just added looks like, before you save any progress
export function getEmptyProgress(pageCount: number | null): Progress {
    return {
        unit: "PAGES",
        currentPage: 0,
        totalPages: pageCount,
        currentChapter: 0,
        totalChapters: null,
        currentPercent: 0,
    };
}

// Where your own copy is, in one unit, to fill in a comment's place or a meeting's "read up to".
// A finished book is at the end, whatever was saved before. Without having started, only the
// total is known. yourCopy is null if the book isn't on your shelves
export function getStartPlace(yourCopy: MyBook | null, pageCount: number | null, unit: ProgressUnit) {
    const progress = yourCopy?.progress ?? getEmptyProgress(pageCount);
    const { current, total } = describeProgress(progress, unit);
    if (yourCopy?.shelf === "FINISHED") return { number: total, total };
    if (yourCopy?.shelf === "READING") return { number: current, total };
    return { number: null, total };
}
