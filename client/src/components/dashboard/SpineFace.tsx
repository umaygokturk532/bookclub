import type { CSSProperties } from "react";
import type { ShelfBook } from "@/types/book";
import { getBookStyle } from "@/components/dashboard/book-style";

interface SpineFaceProps {
    book: ShelfBook;
}

function SpineFace({ book }: SpineFaceProps) {
    const { color } = getBookStyle(book);
    const lastName = book.author.split(" ").at(-1) ?? "";
    const isLongTitle = book.title.length > 20;

    return (
        <span className="spine-face" style={{ backgroundColor: color }}>
            {book.coverUrl && (
                // Stretch the left edge of the cover over the spine
                <span
                    className="spine-image"
                    style={{ backgroundImage: `url("${book.coverUrl}")` }}
                />
            )}
            <span
                className={isLongTitle ? "spine-title spine-title-long" : "spine-title"}
                style={{ "--letters": book.title.length } as CSSProperties}
            >
                {book.title}
            </span>
            <span
                className="spine-author"
                style={{ "--letters": lastName.length } as CSSProperties}
            >
                {lastName}
            </span>
        </span>
    );
}

export default SpineFace;