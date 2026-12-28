import { useState, type FormEvent } from "react";
import BookResult from "@/components/books/BookResult";
import ToggleGroup from "@/components/dashboard/ToggleGroup";
import Modal from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { searchBooks } from "@/lib/books";
import type { FoundBook, MyBook, ShelfName } from "@/types/book";

// The shelf names on the switch, and what the server calls them
const shelfNames: Record<string, ShelfName> = {
    "To read": "TO_READ",
    "Reading now": "READING",
    Finished: "FINISHED",
};

interface AddBookModalProps {
    myBooks: MyBook[];
    onAdd: (book: FoundBook, shelf: ShelfName) => Promise<void>;
    onClose: () => void;
}

function AddBookModal({ myBooks, onAdd, onClose }: AddBookModalProps) {
    const [query, setQuery] = useState("");
    // null means you haven't searched yet
    const [results, setResults] = useState<FoundBook[] | null>(null);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState("");
    const [shelf, setShelf] = useState("To read");

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        if (!query.trim()) {
            setError("Type a title or an author first.");
            return;
        }

        setSearching(true);

        try {
            setResults(await searchBooks(query));
        } catch (err) {
            setError((err as Error).message);
        }
        setSearching(false);
    }

    return (
        <Modal title="Add a book" onClose={onClose}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                <Label htmlFor="book-search">Title, author or ISBN</Label>
                <div className="flex gap-2">
                    <Input
                        id="book-search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Pride and Prejudice"
                        autoComplete="off"
                        className="h-9"
                    />
                    <Button type="submit" size="lg" disabled={searching}>
                        {searching ? "Searching..." : "Search"}
                    </Button>
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
            </form>

            {results?.length === 0 && (
                <p className="mt-6 text-center text-sm text-muted-foreground">
                    No books found. Check the spelling, or try the author's name.
                </p>
            )}

            {results && results.length > 0 && (
                <>
                    <div className="mt-5 flex flex-col items-start gap-2">
                        <p className="text-sm font-medium">Which shelf?</p>
                        <ToggleGroup
                            label="Which shelf?"
                            options={Object.keys(shelfNames)}
                            value={shelf}
                            onChange={setShelf}
                        />
                    </div>

                    <ul className="mt-3 -mr-3 max-h-[45dvh] divide-y divide-border overflow-y-auto pr-3">
                        {results.map((book) => (
                            <BookResult
                                key={book.externalId}
                                book={book}
                                isAdded={myBooks.some((b) => b.externalId === book.externalId)}
                                onAdd={() => onAdd(book, shelfNames[shelf])}
                            />
                        ))}
                    </ul>

                    <p className="mt-3 text-xs text-muted-foreground">
                        Books and covers from{" "}
                        <a
                            href="https://hardcover.app"
                            target="_blank"
                            rel="noreferrer"
                            className="underline"
                        >
                            Hardcover
                        </a>
                    </p>
                </>
            )}
        </Modal>
    );
}

export default AddBookModal;