import { apiRequest } from "@/lib/api";
import type { FoundBook, MyBook, ShelfName } from "@/types/book";

export function searchBooks(query: string) {
    return apiRequest<FoundBook[]>(`/books/search?q=${encodeURIComponent(query)}`);
}

export function getMyBooks() {
    return apiRequest<MyBook[]>("/shelf");
}

export function addToShelf(externalId: string, shelf: ShelfName) {
    return apiRequest<{ id: string }>("/shelf", "POST", { externalId, shelf });
}

export function moveToShelf(bookId: string, shelf: ShelfName) {
    return apiRequest(`/shelf/${bookId}`, "PATCH", { shelf });
}

export function removeFromShelf(bookId: string) {
    return apiRequest(`/shelf/${bookId}`, "DELETE");
}

// The shelf names on the buttons, and what the server calls them
export const shelfNames: Record<string, ShelfName> = {
    "To read": "TO_READ",
    "Reading now": "READING",
    Finished: "FINISHED",
};