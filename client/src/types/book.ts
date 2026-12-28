export interface ShelfBook {
    id: string;
    title: string;
    author: string;
    coverUrl: string | null;
    pageCount: number | null;
}

export type ShelfName = "TO_READ" | "READING" | "FINISHED";

// A book on your own shelves, or on a club's shelves
export interface MyBook extends ShelfBook {
    externalId: string | null;
    shelf: ShelfName;
    // Only for your own shelves
    currentPage?: number;
    totalPages?: number | null;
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