import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MyBook } from "@/types/book";

interface ReadingProgressProps {
    book: MyBook;
    onSave: (page: number, totalPages: number) => Promise<void>;
    onFinish: () => void;
}

function ReadingProgress({ book, onSave, onFinish }: ReadingProgressProps) {
    const savedPage = book.currentPage ?? 0;
    const savedTotal = book.totalPages ?? book.pageCount;

    // Inputs always hold text, so we turn it into numbers when you save
    const [page, setPage] = useState(savedPage ? String(savedPage) : "");
    const [total, setTotal] = useState(savedTotal ? String(savedTotal) : "");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [askFinished, setAskFinished] = useState(false);

    const percent = savedTotal ? Math.round((savedPage / savedTotal) * 100) : 0;

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        // Number("abc") is NaN, and isInteger says no to that
        const pageNumber = Number(page);
        const totalNumber = Number(total);

        if (!Number.isInteger(totalNumber) || totalNumber < 1) {
            setError("Type how many pages your book has.");
            return;
        }
        if (!page.trim()) {
            setError("Type the page you're on.");
            return;
        }
        if (!Number.isInteger(pageNumber) || pageNumber < 0 || pageNumber > totalNumber) {
            setError(`Type a page from 0 to ${totalNumber}.`);
            return;
        }

        setSaving(true);

        try {
            await onSave(pageNumber, totalNumber);
            setAskFinished(pageNumber === totalNumber);
        } catch (err) {
            setError((err as Error).message);
        }
        setSaving(false);
    }

    if (askFinished) {
        return (
            <div className="rounded-xl bg-card p-4 text-card-foreground">
                <p className="mb-3 font-semibold">You're on the last page! Did you finish it?</p>
                <div className="flex justify-center gap-3">
                    <Button size="lg" onClick={onFinish}>
                        Yes, I finished
                    </Button>
                    <Button size="lg" variant="outline" onClick={() => setAskFinished(false)}>
                        Not yet
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="rounded-xl bg-card p-4 text-card-foreground">
            <div className="flex items-center justify-center gap-2 text-sm">
                <label htmlFor="current-page">Page</label>
                <Input
                    id="current-page"
                    value={page}
                    onChange={(e) => setPage(e.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    className="h-9 w-16 text-center"
                />
                <label htmlFor="total-pages">of</label>
                <Input
                    id="total-pages"
                    value={total}
                    onChange={(e) => setTotal(e.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label="Pages in your book"
                    className="h-9 w-16 text-center"
                />
                <Button type="submit" size="lg" disabled={saving}>
                    {saving ? "Saving..." : "Save"}
                </Button>
            </div>

            {error && <p className="mt-2 text-sm text-destructive">{error}</p>}

            <div className="mt-3 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                    <div
                        className="h-full rounded-full bg-primary transition-[width] duration-500"
                        style={{ width: `${percent}%` }}
                    />
                </div>
                <span className="text-xs text-muted-foreground">{percent}% read</span>
            </div>
        </form>
    );
}

export default ReadingProgress;