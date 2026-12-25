import { useCallback, useEffect, useState } from "react";
import AddBookModal from "@/components/books/AddBookModal";
import Bookcase from "@/components/dashboard/Bookcase";
import DashboardSection from "@/components/dashboard/DashboardSection";
import SwipeRow from "@/components/dashboard/SwipeRow";
import { Button } from "@/components/ui/button";
import { addToShelf, getMyBooks } from "@/lib/books";
import type { FoundBook, MyBook, ShelfName } from "@/types/book";

const shelves: { shelf: ShelfName; name: string; emptyMessage: string }[] = [
    {
        shelf: "TO_READ",
        name: "To be read",
        emptyMessage: "Books you want to read next will wait here.",
    },
    {
        shelf: "READING",
        name: "Reading now",
        emptyMessage: "Books you start will show up here.",
    },
    {
        shelf: "FINISHED",
        name: "Finished",
        emptyMessage: "Every book you finish gets a place here.",
    },
];

function BookshelvesSection() {
    // null means we're still waiting for the server
    const [books, setBooks] = useState<MyBook[] | null>(null);
    const [hasError, setHasError] = useState(false);
    const [isAdding, setIsAdding] = useState(false);

    // useCallback keeps this the same function, so the effect below runs only once
    const loadBooks = useCallback(() => {
        return getMyBooks()
            .then((data) => {
                setBooks(data);
                setHasError(false);
            })
            .catch(() => setHasError(true));
    }, []);

    useEffect(() => {
        loadBooks();
    }, [loadBooks]);

    async function handleAdd(book: FoundBook, shelf: ShelfName) {
        // Show the book right away, without waiting for the server.
        // We don't know its real id yet, so use the Open Library one for now
        const newBook: MyBook = { ...book, id: book.externalId, shelf };
        setBooks((current) => [...(current ?? []), newBook]);

        try {
            const { id } = await addToShelf(book.externalId, shelf);
            setBooks((current) =>
                current!.map((b) => (b.externalId === book.externalId ? { ...b, id } : b))
            );
        } catch (err) {
            // It didn't work, so take the book off the shelf again
            setBooks((current) => current!.filter((b) => b.externalId !== book.externalId));
            throw err;
        }
    }

    function renderShelves() {
        if (hasError) {
            return (
                <div className="rounded-xl border border-border bg-card p-6 text-center">
                    <p className="mb-4">We couldn't load your bookshelves.</p>
                    <Button size="lg" variant="outline" onClick={loadBooks}>Try again</Button>
                </div>
            );
        }

        if (!books) {
            return <div className="h-96 animate-pulse rounded-xl bg-secondary/60" aria-label="Loading" />;
        }

        return (
            <SwipeRow className="items-start lg:grid-cols-3 lg:gap-7">
                {shelves.map(({ shelf, name, emptyMessage }) => (
                    <Bookcase
                        key={shelf}
                        name={name}
                        books={books.filter((book) => book.shelf === shelf)}
                        emptyMessage={emptyMessage}
                    />
                ))}
            </SwipeRow>
        );
    }

    return (
        <DashboardSection
            title="My bookshelves"
            action={
                <Button
                    size="lg"
                    variant="outline"
                    disabled={!books}
                    onClick={() => setIsAdding(true)}
                >
                    Add a book
                </Button>
            }
        >
            {renderShelves()}
            {isAdding && books && (
                <AddBookModal
                    myBooks={books}
                    onAdd={handleAdd}
                    onClose={() => setIsAdding(false)}
                />
            )}
        </DashboardSection>
    );
}

export default BookshelvesSection;