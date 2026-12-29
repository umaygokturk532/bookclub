import type { Book, UserBook } from "../generated/prisma/client.js";
import { ProgressUnit, Shelf } from "../generated/prisma/enums.js";
import { prisma } from "./prisma.js";

// Your own shelves and a club's shelves use these the same way

// The biggest numbers we accept, for progress and for a comment's place
export const MAX_PAGES = 20000;
export const MAX_CHAPTERS = 2000;

export function isShelf(value: unknown): value is Shelf {
    return Object.values(Shelf).includes(value as Shelf);
}

export function isProgressUnit(value: unknown): value is ProgressUnit {
    return Object.values(ProgressUnit).includes(value as ProgressUnit);
}

// Where someone is in a book. Your shelves and the club pages send it the same way.
// pageCount is the book's own page count, used when you haven't typed how many pages your copy has
export function toProgress(userBook: UserBook, pageCount: number | null) {
    return {
        unit: userBook.progressUnit,
        currentPage: userBook.currentPage,
        totalPages: userBook.totalPages ?? pageCount,
        currentChapter: userBook.currentChapter,
        totalChapters: userBook.totalChapters,
        currentPercent: userBook.currentPercent,
    };
}

// No website knows how many chapters a book has, so we learn it from readers.
// Gives back a function with the chapter count most readers saved for a book, or null.
// It only counts numbers, so nobody can see who typed them
export async function getSuggestedChapters(bookIds: string[]) {
    // One query for all the books: how many readers saved each chapter count for each book
    const counts = await prisma.userBook.groupBy({
        by: ["bookId", "totalChapters"],
        where: { bookId: { in: bookIds }, totalChapters: { not: null } },
        _count: { _all: true },
    });

    return (bookId: string) => {
        let best: { chapters: number | null; readers: number } = { chapters: null, readers: 0 };
        for (const row of counts) {
            if (row.bookId === bookId && row._count._all > best.readers) {
                best = { chapters: row.totalChapters, readers: row._count._all };
            }
        }
        return best.chapters;
    };
}

// What we send to the client for a book on a shelf
export function toShelfBook({ shelf, book }: { shelf: Shelf; book: Book }) {
    const { id, externalId, title, author, coverUrl, pageCount } = book;
    return { id, externalId, title, author, coverUrl, pageCount, shelf };
}

type NewBook = { status: number; error: string } | { book: Book; shelf: Shelf };

// Checks a request to add a book. Gives back an error, or the book and its shelf
export async function readNewBook(body: any): Promise<NewBook> {
    const { externalId, shelf } = body ?? {};

    if (typeof externalId !== "string") {
        return { status: 400, error: "Pick a book first." };
    }
    if (!isShelf(shelf)) {
        return { status: 400, error: "Pick a shelf first." };
    }

    // The search already saved this book
    const book = await prisma.book.findUnique({ where: { externalId } });
    if (!book) {
        return { status: 404, error: "We couldn't find this book." };
    }

    return { book, shelf };
}