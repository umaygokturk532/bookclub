import { useRef, useState } from "react";
import { getBookStyle } from "@/components/dashboard/book-style";
import OpenBook from "@/components/dashboard/OpenBook";
import SpineFace from "@/components/dashboard/SpineFace";
import type { MyBook, ProgressUnit, ShelfName } from "@/types/book";

const LEAN_ANGLE = -6;

interface BookOnShelfProps {
    book: MyBook;
    leaning: boolean;
    isClub: boolean;
    // The book's page, or null while the book still has its temporary id
    bookUrl: string | null;
    onMove: (shelf: ShelfName) => void;
    onRemove: () => Promise<void>;
    onSaveProgress: (unit: ProgressUnit, current: number, total: number) => Promise<void>;
    onFinish: (viaClubButton: boolean) => Promise<(() => void) | null>;
}

function BookOnShelf({
    book,
    leaning,
    isClub,
    bookUrl,
    onMove,
    onRemove,
    onSaveProgress,
    onFinish,
}: BookOnShelfProps) {
    const spineRef = useRef<HTMLButtonElement>(null);
    const [isOut, setIsOut] = useState(false);
    const { thickness, height } = getBookStyle(book);

    return (
        <div
            className="book-place"
            style={{
                width: `${thickness}cqw`,
                height: `${height}cqw`,
                // A leaning book needs some space for its top to tip into
                marginLeft: leaning ? `${height * 0.105}cqw` : undefined,
                rotate: leaning ? `${LEAN_ANGLE}deg` : undefined,
            }}
        >
            <button
                ref={spineRef}
                type="button"
                className={isOut ? "book-spine book-spine-out" : "book-spine"}
                aria-label={`${book.title} by ${book.author}`}
                onClick={() => setIsOut(true)}
            >
                <SpineFace book={book} />
            </button>

            {isOut && (
                <OpenBook
                    book={book}
                    spineRef={spineRef}
                    angle={leaning ? LEAN_ANGLE : 0}
                    onPutBack={() => setIsOut(false)}
                    isClub={isClub}
                    bookUrl={bookUrl}
                    onMove={onMove}
                    onRemove={onRemove}
                    onSaveProgress={onSaveProgress}
                    onFinish={onFinish}
                />
            )}
        </div>
    );
}

export default BookOnShelf;