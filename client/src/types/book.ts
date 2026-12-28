export interface ShelfBook {
    id: string;
    title: string;
    author: string;
    coverUrl: string | null;
    pageCount: number | null;
}

export type ShelfName = "TO_READ" | "READING" | "FINISHED";

// Do you count your progress in pages, chapters or percent?
export type ProgressUnit = "PAGES" | "CHAPTERS" | "PERCENT";

// Where someone is in a book. A total of null means we don't know it
export interface Progress {
    unit: ProgressUnit;
    currentPage: number;
    totalPages: number | null;
    currentChapter: number;
    totalChapters: number | null;
    // From 0 to 100. Optional, because an older server doesn't send it yet
    currentPercent?: number;
}

// A club member who has the book on their own shelves
export interface Reader {
    id: string;
    name: string;
    image: string | null;
    isYou: boolean;
    shelf: ShelfName;
    progress: Progress;
}

// A book on your own shelves, or on a club's shelves
export interface MyBook extends ShelfBook {
    externalId: string | null;
    shelf: ShelfName;
    // Only for your own shelves
    progress?: Progress;
    // The chapter count most readers saved for this book, or null. Only for your own shelves
    suggestedChapters?: number | null;
    // Only for a club's shelves
    readers?: Reader[];
}

// A book you find with the search
export interface FoundBook {
    externalId: string;
    title: string;
    author: string;
    year: number | null;
    pageCount: number | null;
    coverUrl: string | null;
}