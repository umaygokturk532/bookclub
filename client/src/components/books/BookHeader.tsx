import { useState, type ReactNode } from "react";
import ReadingProgress from "@/components/books/ReadingProgress";
import { getBookStyle } from "@/components/dashboard/book-style";
import { Button } from "@/components/ui/button";
import { moveToShelf, saveProgress } from "@/lib/books";
import { describeProgress, getEmptyProgress } from "@/lib/progress";
import type { MyBook, Progress, ProgressUnit } from "@/types/book";

// "Page 144 of 320" becomes "You're on page 144 of 320", and "43%" becomes "You're at 43%"
function describeYourPlace(progress: Progress) {
    const { text } = describeProgress(progress);
    return progress.unit === "PERCENT" ? `You're at ${text}` : `You're on ${text.toLowerCase()}`;
}

// "28 December 2026"
function formatDate(date: string) {
    return new Date(date).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

interface BookHeaderProps {
    // The book itself: title, author, cover
    book: MyBook;
    // YOUR OWN copy, with your shelf and progress. null if it isn't on your own shelves
    yourCopy: MyBook | null;
    // Only known on your own page. Older servers don't send it
    finishedAt?: string | null;
    // After saving progress: the page shows the new numbers without loading everything again
    onProgress: (progress: Progress) => void;
    // After starting or finishing: the page loads the book again. finished is true after
    // finishing a book you were reading, so the page can celebrate
    onChange: (finished: boolean) => Promise<void>;
    // Only on a club's page: draws the bar with the comments on it (the timeline).
    // Gets the filled percent. Without it, or when it gives back null, the simple bar shows
    // It also gets the text next to the bar ("45%"), and puts it there itself, so the text stays
    // next to the bar when the timeline has space above or below it
    renderBar?: (percent: number, label: string) => ReactNode;
    // Only on a club's page: "Next meeting". On the right on wide screens, under the progress on phones
    aside?: ReactNode;
}

// The top card on both book pages. All its buttons change only YOUR OWN copy,
// so they use your own shelf routes, also on a club's page
function BookHeader({ book, yourCopy, finishedAt, onProgress, onChange, renderBar, aside }: BookHeaderProps) {
    const [isUpdating, setIsUpdating] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const { color } = getBookStyle(book);

    // Moves your copy, then lets the page load the book again
    async function move(shelf: "READING" | "FINISHED") {
        setError("");
        setBusy(true);

        try {
            await moveToShelf(book.id, shelf);
        } catch {
            setError(
                shelf === "FINISHED"
                    ? `We couldn't save that you finished "${book.title}". Please try again.`
                    : `We couldn't start "${book.title}". Please try again.`
            );
            setBusy(false);
            return;
        }

        // It's saved, but loading the new numbers can still fail
        try {
            await onChange(shelf === "FINISHED");
            setIsUpdating(false);
        } catch {
            setError("It's saved, but we couldn't load the newest numbers. Refresh the page.");
        }
        setBusy(false);
    }

    // ReadingProgress shows its own red text if this throws
    async function handleSave(unit: ProgressUnit, current: number, total: number) {
        const progress = await saveProgress(book.id, unit, current, total);
        onProgress(progress);
    }

    function renderProgress() {
        if (!yourCopy) {
            return <p className="text-sm text-muted-foreground">This book isn't on your own shelves.</p>;
        }

        if (yourCopy.shelf === "TO_READ") {
            return (
                <>
                    <p className="text-sm text-muted-foreground">You haven't started yet</p>
                    <Button size="lg" className="mt-4" disabled={busy} onClick={() => move("READING")}>
                        Start reading
                    </Button>
                </>
            );
        }

        // Reading now or Finished. Both draw the bar in the same place in the code, so on a club's
        // page the timeline stays the same and its bubbles can pop when you finish.
        // A finished book is always at 100%. We never show its old page, chapter or percent.
        // A book you've just added has no progress yet
        const isFinished = yourCopy.shelf === "FINISHED";
        const progress = yourCopy.progress ?? getEmptyProgress(book.pageCount);
        const percent = isFinished ? 100 : describeProgress(progress).percent;
        const label = isFinished ? `100% · Finished${finishedAt ? ` on ${formatDate(finishedAt)}` : ""}` : `${percent}%`;
        const timeline = renderBar?.(percent, label);

        return (
            <>
                {isFinished ? null : <p className="mb-2 text-sm">{describeYourPlace(progress)}</p>}
                {/* The text says the percent, so screen readers skip the bar. On a club's page the
                    timeline draws the bar and the text itself */}
                {timeline ?? (
                    <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                            <div
                                className="h-full rounded-full bg-primary transition-[width] duration-500"
                                style={{ width: `${percent}%` }}
                            />
                        </div>
                        <span className="text-sm text-muted-foreground">{label}</span>
                    </div>
                )}
                {isFinished ? null : (
                    <>
                        <div className="mt-4 flex flex-wrap gap-3">
                            <Button size="lg" aria-expanded={isUpdating} onClick={() => setIsUpdating(!isUpdating)}>
                                {isUpdating ? "Close" : "Update progress"}
                            </Button>
                            <Button size="lg" variant="outline" disabled={busy} onClick={() => move("FINISHED")}>
                                I finished it
                            </Button>
                        </div>
                        {/* It stays open after saving, because it can ask "Did you finish it?" */}
                        {isUpdating && (
                            <div className="mt-4 border-t border-border pt-2">
                                <ReadingProgress
                                    book={{ ...yourCopy, progress }}
                                    onSave={handleSave}
                                    onFinish={() => move("FINISHED")}
                                    inCard
                                />
                            </div>
                        )}
                    </>
                )}
            </>
        );
    }

    return (
        <section className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 text-card-foreground lg:flex-row">
            {/* On phones the cover sits next to the title, and the progress goes under both.
                On wide screens the cover takes up both rows, so the progress is under the title */}
            <div className="grid min-w-0 flex-1 grid-cols-[7rem_minmax(0,1fr)] items-start gap-5 sm:grid-cols-[9rem_minmax(0,1fr)]">
                <div
                    className="aspect-[2/3] overflow-hidden rounded-sm shadow-md sm:row-span-2"
                    style={{ backgroundColor: color }}
                >
                    {book.coverUrl ? (
                        <img src={book.coverUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                        // aria-hidden: the h1 already says the title
                        <p
                            className="p-3 font-serif text-sm leading-tight font-bold break-words text-white sm:text-base"
                            aria-hidden="true"
                        >
                            {book.title}
                        </p>
                    )}
                </div>

                <div className="min-w-0">
                    <h1 className="font-serif text-3xl font-bold break-words sm:text-4xl">{book.title}</h1>
                    <p className="mt-2 text-sm text-muted-foreground">
                        {book.author}
                        {book.pageCount && `, ${book.pageCount} pages`}
                    </p>
                </div>

                <div className="col-span-2 sm:col-span-1">
                    {renderProgress()}
                    {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
                </div>
            </div>

            {/* A thin line above it on phones, on its left on wide screens. The cover, title and bar
                keep the rest of the width */}
            {aside && (
                <div className="border-t border-border pt-5 lg:w-[220px] lg:shrink-0 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                    {aside}
                </div>
            )}
        </section>
    );
}

export default BookHeader;
