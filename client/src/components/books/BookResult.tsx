import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FoundBook } from "@/types/book";

interface BookResultProps {
    book: FoundBook;
    isAdded: boolean;
    onAdd: () => Promise<void>;
}

function BookResult({ book, isAdded, onAdd }: BookResultProps) {
    const [adding, setAdding] = useState(false);
    const [error, setError] = useState("");

    // Leaves out the parts we don't know
    const details = [book.year, book.pageCount && `${book.pageCount} pages`]
        .filter(Boolean)
        .join(" · ");

    async function handleAdd() {
        setError("");
        setAdding(true);

        try {
            await onAdd();
        } catch (err) {
            setError((err as Error).message);
        }
        setAdding(false);
    }

    return (
        <li className="flex items-center gap-3 py-3">
            <div className="h-18 w-12 shrink-0 overflow-hidden rounded-sm bg-secondary shadow-sm">
                {book.coverUrl && (
                    // "-M" is a smaller picture than "-L", so the list loads faster
                    <img
                        src={book.coverUrl.replace("-L.jpg", "-M.jpg")}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                    />
                )}
            </div>

            <div className="min-w-0 flex-1">
                <p className="line-clamp-2 leading-snug font-semibold">{book.title}</p>
                <p className="truncate text-sm text-muted-foreground">{book.author}</p>
                <p className="text-xs text-muted-foreground">{details}</p>
                {error && <p className="mt-1 text-sm text-destructive">{error}</p>}
            </div>

            {isAdded ? (
                <p className="flex items-center gap-1 text-sm font-semibold text-muted-foreground">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Added
                </p>
            ) : (
                <Button
                    size="lg"
                    variant="outline"
                    disabled={adding}
                    aria-label={`Add ${book.title}`}
                    onClick={handleAdd}
                >
                    {adding ? "Adding..." : "Add"}
                </Button>
            )}
        </li>
    );
}

export default BookResult;