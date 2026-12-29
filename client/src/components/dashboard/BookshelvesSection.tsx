import { useCallback, useEffect, useState, type ReactNode } from "react";
import AddBookModal from "@/components/books/AddBookModal";
import FinishedModal from "@/components/books/FinishedModal";
import ReadingTogether from "@/components/clubs/ReadingTogether";
import Bookcase from "@/components/dashboard/Bookcase";
import DashboardSection from "@/components/dashboard/DashboardSection";
import SwipeRow from "@/components/dashboard/SwipeRow";
import ToggleGroup from "@/components/dashboard/ToggleGroup";
import { Button } from "@/components/ui/button";
import {
    addToShelf,
    getBookUrl,
    getShelfBooks,
    moveToShelf,
    removeFromShelf,
    saveProgress,
    shelfTitles,
} from "@/lib/books";
import { bookOrders, getSavedOrder, saveOrder, sortBooks, type BookOrder } from "@/lib/sort-books";
import type { FoundBook, MyBook, ProgressUnit, ShelfName } from "@/types/book";

const shelves: { shelf: ShelfName; emptyMessage: string }[] = [
    { shelf: "TO_READ", emptyMessage: "Books you want to read next will wait here." },
    { shelf: "READING", emptyMessage: "Books you start will show up here." },
    { shelf: "FINISHED", emptyMessage: "Every book you finish gets a place here." },
];

// The book you just finished, for the celebration. waitingFor is only for a club
interface FinishedBook {
    book: MyBook;
    waitingFor: number | null;
}

interface BookshelvesSectionProps {
    title: string;
    // A line under the title
    note?: string;
    // Leave this out for your own shelves. With a club, "Reading together" shows above the shelves
    clubId?: string;
    // For the celebration: "Everyone in [club name] finished it"
    clubName?: string;
    // Only on a club's page: shown after "Reading together" and before the bookshelves
    afterReadingTogether?: ReactNode;
    // Runs after a book was added, moved or removed, or progress was saved,
    // so the dashboard can update the reading goal and the club cards
    onChange?: () => void;
}

function BookshelvesSection({ title, note, clubId, clubName, afterReadingTogether, onChange }: BookshelvesSectionProps) {
    // null means we're still waiting for the server
    const [books, setBooks] = useState<MyBook[] | null>(null);
    const [hasError, setHasError] = useState(false);
    const [isAdding, setIsAdding] = useState(false);
    const [moveError, setMoveError] = useState("");
    const [order, setOrder] = useState(getSavedOrder);
    const [finished, setFinished] = useState<FinishedBook | null>(null);

    // useCallback keeps this the same function, so the effect below only runs again for another club.
    // Gives back the books, or undefined if they couldn't be loaded
    const loadBooks = useCallback(() => {
        return getShelfBooks(clubId)
            .then((data) => {
                setBooks(data);
                setHasError(false);
                return data;
            })
            .catch(() => {
                setHasError(true);
                return undefined;
            });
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
        const booksBefore = books;
        // Move it right away, without waiting for the server. It goes to the end of its new shelf
        setBooks((current) => [...current!.filter((b) => b.id !== book.id), { ...book, shelf }]);

        try {
            const clubMove = await moveToShelf(book.id, shelf, clubId);

            // A club's book waits on Reading now until every member has finished it
            if (clubMove && clubMove.waitingFor > 0) {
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

    // Always saves YOUR OWN copy, also from a club's shelves.
    // There's only one progress for each book and person, so everything shows the same
    async function handleSaveProgress(
        book: MyBook,
        unit: ProgressUnit,
        current: number,
        total: number
    ) {
        // The server sends back what it saved, including the page it guessed for chapters
        const progress = await saveProgress(book.id, unit, current, total);

        // On your shelves the progress is on the book. In a club it's on your row in the readers
        const withProgress = (b: MyBook): MyBook =>
            clubId
                ? { ...b, readers: b.readers?.map((r) => (r.isYou ? { ...r, progress } : r)) }
                : { ...b, progress };

        setBooks((shelfBooks) => shelfBooks!.map((b) => (b.id === book.id ? withProgress(b) : b)));
        onChange?.();
    }

    // Finishes YOUR OWN copy of a book that was on Reading now: with "Yes, I finished",
    // "Move to Finished", or "I finished it" in a club. Waits until the server has saved it.
    // Gives back a function that shows everything, to run after the open book is closed.
    // Gives back null if saving failed, so there's no celebration
    async function handleFinish(book: MyBook, viaClubButton: boolean) {
        try {
            // "I finished it" uses the club's route. Everything else uses your own shelf route.
            // On the server both finish your copy with the same function, so the goals count it
            await moveToShelf(book.id, "FINISHED", viaClubButton ? clubId : undefined);
        } catch {
            return null;
        }

        // Load the books now, but only show them after the open book is closed. Moving the
        // book to another shelf while it's open would close it without the animation
        const freshBooks = await getShelfBooks(clubId).catch(() => null);

        // In a club: how many members still haven't finished it
        const clubBook = freshBooks?.find((b) => b.id === book.id);
        const waitingFor = clubId && clubBook
            ? (clubBook.readers ?? []).filter((r) => r.shelf !== "FINISHED").length
            : null;

        return () => {
            // Everything changes at once: the shelves, your row in the members' list and
            // "Reading together". On the dashboard, onChange updates the goals and club cards
            if (freshBooks) setBooks(freshBooks);
            else loadBooks();
            onChange?.();
            setFinished({ book, waitingFor });
        };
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
                {shelves.map(({ shelf, emptyMessage }) => (
                    <Bookcase
                        key={shelf}
                        name={shelfTitles[shelf]}
                        books={sortBooks(books.filter((book) => book.shelf === shelf), order)}
                        emptyMessage={emptyMessage}
                        isClub={Boolean(clubId)}
                        getBookUrl={(book) => getBookUrl(book, clubId)}
                        onMove={handleMove}
                        onRemove={handleRemove}
                        onSaveProgress={handleSaveProgress}
                        onFinish={handleFinish}
                    />
                ))}
            </SwipeRow>
        );
    }

    // A fragment: in a club, "Reading together" is its own section above the bookshelves
    return (
        <>
            {clubId && books && <ReadingTogether books={books} clubId={clubId} />}
            {afterReadingTogether}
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
                {moveError && <p className="mb-4 text-sm text-destructive">{moveError}</p>}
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
                {finished && (
                    <FinishedModal
                        book={finished.book}
                        waitingFor={finished.waitingFor}
                        clubName={clubName}
                        onClose={() => setFinished(null)}
                    />
                )}
            </DashboardSection>
        </>
    );
}

export default BookshelvesSection;