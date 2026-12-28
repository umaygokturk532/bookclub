import { useCallback, useEffect, useState } from "react";
import AddBookModal from "@/components/books/AddBookModal";
import ReadingTogether from "@/components/clubs/ReadingTogether";
import Bookcase from "@/components/dashboard/Bookcase";
import DashboardSection from "@/components/dashboard/DashboardSection";
import SwipeRow from "@/components/dashboard/SwipeRow";
import ToggleGroup from "@/components/dashboard/ToggleGroup";
import { Button } from "@/components/ui/button";
import {
    addToShelf,
    getShelfBooks,
    moveToShelf,
    removeFromShelf,
    saveProgress,
} from "@/lib/books";
import { bookOrders, getSavedOrder, saveOrder, sortBooks, type BookOrder } from "@/lib/sort-books";
import type { FoundBook, MyBook, ProgressUnit, ShelfName } from "@/types/book";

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

interface BookshelvesSectionProps {
    title: string;
    // A line under the title
    note?: string;
    // Leave this out for your own shelves
    clubId?: string;
    // Runs after a book was added, moved or removed, or progress was saved,
    // so the dashboard can update the reading goal and the club cards
    onChange?: () => void;
}

function BookshelvesSection({ title, note, clubId, onChange }: BookshelvesSectionProps) {
    // null means we're still waiting for the server
    const [books, setBooks] = useState<MyBook[] | null>(null);
    const [hasError, setHasError] = useState(false);
    const [isAdding, setIsAdding] = useState(false);
    const [moveError, setMoveError] = useState("");
    const [order, setOrder] = useState(getSavedOrder);
    const [message, setMessage] = useState("");

    // useCallback keeps this the same function, so the effect below only runs again for another club
    const loadBooks = useCallback(() => {
        return getShelfBooks(clubId)
            .then((data) => {
                setBooks(data);
                setHasError(false);
            })
            .catch(() => setHasError(true));
    }, [clubId]);

    useEffect(() => {
        loadBooks();
    }, [loadBooks]);

    async function handleAdd(book: FoundBook, shelf: ShelfName) {
        // Show the book right away, without waiting for the server.
        // We don't know its real id yet, so use the Hardcover one for now
        const newBook: MyBook = { ...book, id: book.externalId, shelf };
        setBooks((current) => [...(current ?? []), newBook]);

        try {
            const { id } = await addToShelf(book.externalId, shelf, clubId);
            setBooks((current) =>
                current!.map((b) => (b.externalId === book.externalId ? { ...b, id } : b))
            );
            onChange?.();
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
        setMessage("");
        const booksBefore = books;
        // Move it right away, without waiting for the server. It goes to the end of its new shelf
        setBooks((current) => [...current!.filter((b) => b.id !== book.id), { ...book, shelf }]);

        try {
            const clubMove = await moveToShelf(book.id, shelf, clubId);

            if (clubMove && clubMove.waitingFor > 0) {
                const members = clubMove.waitingFor === 1 ? "1 member" : `${clubMove.waitingFor} members`;
                setMessage(
                    `"${book.title}" is on your own Finished shelf now. The club is still waiting for ${members}.`
                );
                setBooks((current) =>
                    current!.map((b) => (b.id === book.id ? { ...b, shelf: clubMove.shelf } : b))
                );
            }

            // Load the books again: in a club, "Reading together" shows who finished.
            // On your own shelves, finishing or starting over changes the progress on the server
            loadBooks();
            onChange?.();
        } catch {
            // It didn't work, so put it back where it was
            setBooks(booksBefore);
            setMoveError(`We couldn't move "${book.title}". Please try again.`);
        }
    }

    async function handleRemove(book: MyBook) {
        await removeFromShelf(book.id, clubId);
        setBooks((current) => current!.filter((b) => b.id !== book.id));
        onChange?.();
    }

    async function handleSaveProgress(
        book: MyBook,
        unit: ProgressUnit,
        current: number,
        total: number
    ) {
        // The server sends back what it saved, including the page it guessed for chapters
        const progress = await saveProgress(book.id, unit, current, total);
        setBooks((shelfBooks) =>
            shelfBooks!.map((b) => (b.id === book.id ? { ...b, progress } : b))
        );
        onChange?.();
    }

    function renderShelves() {
        if (hasError) {
            return (
                <div className="rounded-xl border border-border bg-card p-6 text-center">
                    <p className="mb-4">We couldn't load the bookshelves.</p>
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
                        onSaveProgress={clubId ? undefined : handleSaveProgress}
                    />
                ))}
            </SwipeRow>
        );
    }

    return (
        <DashboardSection
            title={title}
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
            {note && <p className="-mt-2 mb-5 text-sm text-muted-foreground">{note}</p>}
            {message && (
                <p role="status" className="mb-4 rounded-lg bg-secondary px-4 py-3 text-sm text-secondary-foreground">
                    {message}
                </p>
            )}
            {moveError && <p className="mb-4 text-sm text-destructive">{moveError}</p>}
            {clubId && books && <ReadingTogether books={books} />}
            {renderShelves()}
            {isAdding && books && (
                <AddBookModal
                    myBooks={books}
                    onAdd={handleAdd}
                    onClose={() => {
                        setIsAdding(false);
                        // The new books need their readers for "Reading together"
                        if (clubId) loadBooks();
                    }}
                />
            )}
        </DashboardSection>
    );
}

export default BookshelvesSection;