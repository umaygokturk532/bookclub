import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import BookHeader from "@/components/books/BookHeader";
import FinishedModal from "@/components/books/FinishedModal";
import { buttonVariants } from "@/components/ui/button";
import { getMyBook, shelfTitles } from "@/lib/books";
import type { BookClub, MyBookDetails } from "@/types/book";

// What we loaded, and for which book. When the address changes to another book,
// the old one doesn't match any more, so we never show it while the new one loads
interface Loaded {
    bookId: string;
    book?: MyBookDetails;
    error?: string;
}

// "Reading it with": your clubs that have this book. Each one opens that club's page for it
function ReadingItWith({ bookId, clubs }: { bookId: string; clubs: BookClub[] }) {
    return (
        <section className="rounded-xl border border-border bg-card p-5 text-card-foreground">
            <h2 className="mb-4 font-serif text-lg font-semibold">Reading it with</h2>
            {clubs.length === 0 ? (
                <p className="text-sm text-muted-foreground">You're reading this one on your own.</p>
            ) : (
                <ul className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
                    {clubs.map((club) => (
                        <li key={club.id} className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="truncate font-medium">{club.name}</p>
                                {/* The club's shelf, which can be different from yours */}
                                <p className="text-sm text-muted-foreground">{shelfTitles[club.shelf]}</p>
                            </div>
                            <Link
                                to={`/clubs/${club.id}/books/${bookId}`}
                                className={buttonVariants({ variant: "outline", size: "lg" })}
                            >
                                Open<span className="sr-only"> {club.name}'s page for this book</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

// My own page for a book: /books/:bookId. Only I can see it
function BookPage() {
    const { bookId } = useParams();
    const [loaded, setLoaded] = useState<Loaded | null>(null);
    const [celebrate, setCelebrate] = useState(false);

    // Only what belongs to the book in the address
    const current = loaded?.bookId === bookId ? loaded : null;
    const book = current?.book;

    useEffect(() => {
        // Start at the top, also when you come from a long dashboard
        window.scrollTo(0, 0);

        // If you go to another book before this one loads, we ignore the old answer
        let isCurrent = true;
        getMyBook(bookId!)
            .then((data) => isCurrent && setLoaded({ bookId: bookId!, book: data }))
            .catch((err: Error) => isCurrent && setLoaded({ bookId: bookId!, error: err.message }));
        return () => {
            isCurrent = false;
        };
    }, [bookId]);

    // Loads the book again after starting or finishing it. BookHeader shows an error if this throws
    async function reload(finished: boolean) {
        const data = await getMyBook(bookId!);
        setLoaded({ bookId: bookId!, book: data });
        if (finished) setCelebrate(true);
    }

    return (
        <div className="mx-auto max-w-6xl px-6 pt-8 pb-24">
            <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                My bookshelves
            </Link>

            {current?.error && <p className="py-20 text-center text-lg">{current.error}</p>}

            {!current && (
                <div className="mt-4 h-64 animate-pulse rounded-xl bg-secondary/60" aria-label="Loading" />
            )}

            {book && (
                <div className="mt-4 flex flex-col gap-6">
                    <BookHeader
                        book={book}
                        yourCopy={book}
                        finishedAt={book.finishedAt}
                        onProgress={(progress) =>
                            setLoaded({ bookId: bookId!, book: { ...book, progress } })
                        }
                        onChange={reload}
                    />
                    {/* ?? []: an older server doesn't send clubs yet */}
                    <ReadingItWith bookId={book.id} clubs={book.clubs ?? []} />
                </div>
            )}

            {book && celebrate && <FinishedModal book={book} onClose={() => setCelebrate(false)} />}
        </div>
    );
}

export default BookPage;
