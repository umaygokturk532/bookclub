import { getBookStyle } from "@/components/dashboard/book-style";
import BookOnShelf from "@/components/dashboard/BookOnShelf";
import type { MyBook, ProgressUnit, ShelfName } from "@/types/book";
import "./bookcase.css";

const SHELF_WIDTH = 100;
const MIN_SHELVES = 2;

interface Shelf {
    books: MyBook[];
    usedWidth: number;
}

// Put books on a shelf until the next one doesn't fit, then start a new shelf
function fillShelves(books: MyBook[]) {
    const shelves: Shelf[] = [{ books: [], usedWidth: 0 }];

    for (const book of books) {
        const { thickness } = getBookStyle(book);
        let shelf = shelves[shelves.length - 1];

        if (shelf.usedWidth + thickness > SHELF_WIDTH) {
            shelf = { books: [], usedWidth: 0 };
            shelves.push(shelf);
        }
        shelf.books.push(book);
        shelf.usedWidth += thickness;
    }

    while (shelves.length < MIN_SHELVES) {
        shelves.push({ books: [], usedWidth: 0 });
    }
    return shelves;
}

// The last book leans on the others when there's space next to it
function isLeaning(shelf: Shelf, index: number) {
    const isLast = index === shelf.books.length - 1;
    return isLast && shelf.books.length >= 3 && shelf.usedWidth < 85;
}

interface BookcaseProps {
    name: string;
    books: MyBook[];
    emptyMessage: string;
    onMove: (book: MyBook, shelf: ShelfName) => void;
    onRemove: (book: MyBook) => Promise<void>;
    // Saves YOUR OWN progress, also on a club's shelves
    onSaveProgress: (
        book: MyBook,
        unit: ProgressUnit,
        current: number,
        total: number
    ) => Promise<void>;
    // Finishing your own copy of a book you were reading. See handleFinish in BookshelvesSection
    onFinish: (book: MyBook, viaClubButton: boolean) => Promise<(() => void) | null>;
    // A club's shelves show other button texts in the open book
    isClub: boolean;
    // The address of a book's page, or null if it can't be opened yet
    getBookUrl: (book: MyBook) => string | null;
}

function Bookcase({
    name,
    books,
    emptyMessage,
    onMove,
    onRemove,
    onSaveProgress,
    onFinish,
    isClub,
    getBookUrl,
}: BookcaseProps) {
    return (
        <div>
            <h3 className="mb-3 font-serif text-lg font-semibold">
                {name}{" "}
                <span className="font-sans text-sm font-medium text-muted-foreground">
                    {books.length}
                </span>
            </h3>

            <div className="bookcase isolate">
                <div className="bookcase-top" />
                <div className="bookcase-body">
                    {fillShelves(books).map((shelf, shelfIndex) => (
                        <div key={shelfIndex} className="bookcase-row">
                            <div className="bookcase-books">
                                {shelf.books.map((book, index) => (
                                    <BookOnShelf
                                        key={book.id}
                                        book={book}
                                        leaning={isLeaning(shelf, index)}
                                        isClub={isClub}
                                        bookUrl={getBookUrl(book)}
                                        onMove={(newShelf) => onMove(book, newShelf)}
                                        onRemove={() => onRemove(book)}
                                        onSaveProgress={(unit, current, total) =>
                                            onSaveProgress(book, unit, current, total)
                                        }
                                        onFinish={(viaClubButton) => onFinish(book, viaClubButton)}
                                    />
                                ))}
                            </div>
                            <div className="bookcase-shelf" />
                            <div className="bookcase-edge" />

                            {books.length === 0 && shelfIndex === 0 && (
                                <div className="absolute inset-0 z-10 flex items-center justify-center p-6">
                                    <p className="-rotate-2 rounded-sm bg-card px-4 py-3 text-center text-sm text-card-foreground shadow-md">
                                        {emptyMessage}
                                    </p>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
                <div className="bookcase-base" />
            </div>
        </div>
    );
}

export default Bookcase;