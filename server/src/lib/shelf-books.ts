import type { Book } from "../generated/prisma/client.js";
import { Shelf } from "../generated/prisma/enums.js";
import { prisma } from "./prisma.js";

// Your own shelves and a club's shelves use these the same way

export function isShelf(value: unknown): value is Shelf {
    return Object.values(Shelf).includes(value as Shelf);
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