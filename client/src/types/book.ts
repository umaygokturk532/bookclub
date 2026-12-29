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
// A club that has this book, on the book's page. shelf is the club's shelf, not yours
export interface BookClub {
    id: string;
    name: string;
    shelf: ShelfName;
}

// My page for a book. Optional fields, so the page works if the server is older
export interface MyBookDetails extends MyBook {
    finishedAt?: string | null;
    clubs?: BookClub[];
}

// Where a chapter is in the book, from what members typed: chapter 12 is at 43%
export interface KnownChapter {
    chapter: number;
    percent: number;
}

// A club's page for a book
export interface ClubBookDetails extends MyBook {
    clubName?: string;
    // For your own total number of chapters. Optional, because an older server doesn't send it
    knownChapters?: KnownChapter[];
}
