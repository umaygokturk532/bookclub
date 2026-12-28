import { apiRequest } from "@/lib/api";
import type { FoundBook, MyBook, ShelfName } from "@/types/book";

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

export function saveProgress(bookId: string, page: number, totalPages: number) {
    return apiRequest(`/shelf/${bookId}/progress`, "PATCH", { page, totalPages });
}

// The shelf names on the buttons, and what the server calls them
export const shelfNames: Record<string, ShelfName> = {
    "To read": "TO_READ",
    "Reading now": "READING",
    Finished: "FINISHED",
};