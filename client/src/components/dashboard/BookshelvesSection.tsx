import { useCallback, useEffect, useState } from "react";
import AddBookModal from "@/components/books/AddBookModal";
import Bookcase from "@/components/dashboard/Bookcase";
import DashboardSection from "@/components/dashboard/DashboardSection";
import SwipeRow from "@/components/dashboard/SwipeRow";
import { Button } from "@/components/ui/button";
import { addToShelf, getMyBooks, moveToShelf, removeFromShelf } from "@/lib/books";
import type { FoundBook, MyBook, ShelfName } from "@/types/book";
import ToggleGroup from "@/components/dashboard/ToggleGroup";
import { bookOrders, getSavedOrder, saveOrder, sortBooks, type BookOrder } from "@/lib/sort-books";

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
    const [moveError, setMoveError] = useState("");
    const [order, setOrder] = useState(getSavedOrder);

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


    function handleOrderChange(newOrder: BookOrder) {
        setOrder(newOrder);
        saveOrder(newOrder);
    }

    async function handleMove(book: MyBook, shelf: ShelfName) {
        setMoveError("");
        const booksBefore = books;
        // Move it right away, without waiting for the server. It goes to the end of its new shelf
        setBooks((current) => [...current!.filter((b) => b.id !== book.id), { ...book, shelf }]);

        try {
            await moveToShelf(book.id, shelf);
        } catch {
            // It didn't work, so put it back where it was
            setBooks(booksBefore);
            setMoveError(`We couldn't move "${book.title}". Please try again.`);
        }
    }

    async function handleRemove(book: MyBook) {
        await removeFromShelf(book.id);
        setBooks((current) => current!.filter((b) => b.id !== book.id));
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
                        books={sortBooks(books.filter((book) => book.shelf === shelf), order)}
                        emptyMessage={emptyMessage}
                        onMove={handleMove}
                        onRemove={handleRemove}
                    />
                ))}
            </SwipeRow>
        );
    }

    return (
        <DashboardSection
            title="My bookshelves"
            action={
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">Sort by</span>
                        <ToggleGroup
                            label="Sort books by"
                            options={bookOrders}
                            value={order}
                            onChange={handleOrderChange}
                        />
                    </div>
                    <Button
                        size="lg"
                        variant="outline"
                        disabled={!books}
                        onClick={() => setIsAdding(true)}
                    >
                        Add a book
                    </Button>
                </div>
            }
        >
            {moveError && <p className="mb-4 text-sm text-destructive">{moveError}</p>}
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