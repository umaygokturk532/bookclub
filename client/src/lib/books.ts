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