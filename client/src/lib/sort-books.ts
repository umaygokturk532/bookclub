import type { MyBook } from "@/types/book";

export type BookOrder = "Date added" | "Author";

export const bookOrders: BookOrder[] = ["Date added", "Author"];

const STORAGE_KEY = "book-order";

// The order you picked last time, saved in this browser
export function getSavedOrder(): BookOrder {
    return localStorage.getItem(STORAGE_KEY) === "Author" ? "Author" : "Date added";
}

export function saveOrder(order: BookOrder) {
    localStorage.setItem(STORAGE_KEY, order);
}

// "Jane Austen" becomes "Austen Jane", so we sort by last name like a library
function lastNameFirst(author: string) {
    const names = author.trim().split(/\s+/);
    const lastName = names.pop();
    return [lastName, ...names].join(" ");
}

export function sortBooks(books: MyBook[], order: BookOrder) {
    // The books are already in the order you added or moved them
    if (order === "Date added") return books;

    // Same author: sort by title. The [...] makes a copy, because sort() changes the array
    return [...books].sort(
        (a, b) =>
            lastNameFirst(a.author).localeCompare(lastNameFirst(b.author)) ||
            a.title.localeCompare(b.title)
    );
}