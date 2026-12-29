import { apiRequest } from "@/lib/api";
import type {
    ClubBookDetails,
    FoundBook,
    MyBook,
    MyBookDetails,
    Progress,
    ProgressUnit,
    ShelfName,
} from "@/types/book";

export function searchBooks(query: string) {
    return apiRequest<FoundBook[]>(`/books/search?q=${encodeURIComponent(query)}`);
}

// Your own shelves and a club's shelves work the same way, only the address is different.
// Without a clubId, these functions use your own shelves
function shelfPath(clubId?: string) {
    return clubId ? `/clubs/${clubId}/books` : "/shelf";
}

export function getShelfBooks(clubId?: string) {
    return apiRequest<MyBook[]>(shelfPath(clubId));
}

// One book on your own shelves, for its page
export function getMyBook(bookId: string) {
    return apiRequest<MyBookDetails>(`/shelf/${bookId}`);
}

// One of a club's books, for the club's page of that book
export function getClubBook(clubId: string, bookId: string) {
    return apiRequest<ClubBookDetails>(`/clubs/${clubId}/books/${bookId}`);
}

// The address of a book's page: your own, or a club's.
// null while a book you just added still has its temporary id (the Hardcover one)
export function getBookUrl(book: MyBook, clubId?: string) {
    if (book.id === book.externalId) return null;
    return clubId ? `/clubs/${clubId}/books/${book.id}` : `/books/${book.id}`;
}

export function addToShelf(externalId: string, shelf: ShelfName, clubId?: string) {
    return apiRequest<{ id: string }>(shelfPath(clubId), "POST", { externalId, shelf });
}

// A club's book can end up on another shelf than you asked for,
// because it waits for every member to finish it
interface ClubMove {
    shelf: ShelfName;
    waitingFor: number;
}

// Gives back null for your own shelves
export function moveToShelf(bookId: string, shelf: ShelfName, clubId?: string) {
    return apiRequest<ClubMove | null>(`${shelfPath(clubId)}/${bookId}`, "PATCH", { shelf });
}

export function removeFromShelf(bookId: string, clubId?: string) {
    return apiRequest(`${shelfPath(clubId)}/${bookId}`, "DELETE");
}

// Gives back the progress the server saved. With chapters, it also guesses your page
export function saveProgress(bookId: string, unit: ProgressUnit, current: number, total: number) {
    return apiRequest<Progress>(`/shelf/${bookId}/progress`, "PATCH", { unit, current, total });
}

// The names of the shelves, the same on the bookcases and on the open book's buttons
export const shelfTitles: Record<ShelfName, string> = {
    TO_READ: "To be read",
    READING: "Reading now",
    FINISHED: "Finished",
};