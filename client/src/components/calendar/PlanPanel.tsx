import { useEffect, useState } from "react";
import MeetingForm from "@/components/meetings/MeetingForm";
import { Label } from "@/components/ui/label";
import type { PanelFrame } from "@/components/calendar/MeetingPanel";
import { getShelfBooks } from "@/lib/books";
import { getClubs } from "@/lib/clubs";
import { announce } from "@/lib/meeting-events";
import { createMeeting } from "@/lib/meetings";
import { getStartPlace } from "@/lib/progress";
import type { MyBook, ShelfName } from "@/types/book";

// Reading now first, then To be read, then Finished
const shelfOrder: Record<ShelfName, number> = { READING: 0, TO_READ: 1, FINISHED: 2 };

// The browser's own select, looking like our inputs, easy to read in dark mode too
const selectClass =
    "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none scheme-light focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30 dark:scheme-dark";

// YOUR OWN copy is your row in the club book's readers, for "read up to"
function getYourCopy(book: MyBook): MyBook | null {
    const you = book.readers?.find((reader) => reader.isYou);
    return you ? { ...book, shelf: you.shelf, progress: you.progress } : null;
}

interface PlanPanelProps {
    // On the club's page. Leave out in "My meetings": then you choose the club first
    clubId?: string;
    // The day you chose in the calendar, or nothing for a week from today
    day?: Date;
    frame: PanelFrame;
    onClose: () => void;
}

// Planning a meeting from the calendar: the same form as on the book's page, plus the book
// (and in "My meetings" first the club)
function PlanPanel({ clubId: fixedClubId, day, frame, onClose }: PlanPanelProps) {
    const [clubs, setClubs] = useState<{ id: string; name: string }[] | null>(fixedClubId ? [] : null);
    const [clubId, setClubId] = useState(fixedClubId ?? "");
    const [books, setBooks] = useState<MyBook[] | null>(null);
    const [bookId, setBookId] = useState("");
    const [loadError, setLoadError] = useState("");

    // "My meetings": your clubs, to choose one
    useEffect(() => {
        if (fixedClubId) return;
        getClubs()
            .then((list) => setClubs(list.map((c) => ({ id: c.id, name: c.name }))))
            .catch((err: Error) => setLoadError(err.message));
    }, [fixedClubId]);

    // The club's books, Reading now first. The first one is chosen
    useEffect(() => {
        if (!clubId) return;
        let isCurrent = true;
        getShelfBooks(clubId)
            .then((list) => {
                if (!isCurrent) return;
                const sorted = [...list].sort((a, b) => shelfOrder[a.shelf] - shelfOrder[b.shelf]);
                setBooks(sorted);
                setBookId(sorted[0]?.id ?? "");
            })
            .catch((err: Error) => isCurrent && setLoadError(err.message));
        return () => {
            isCurrent = false;
        };
    }, [clubId]);

    const book = books?.find((b) => b.id === bookId) ?? null;

    const fields = (
        <>
            {!fixedClubId && (
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="plan-club">Club</Label>
                    {clubs && clubs.length === 0 ? (
                        <p className="text-sm text-muted-foreground">You're not in a book club yet.</p>
                    ) : (
                        <select
                            id="plan-club"
                            value={clubId}
                            onChange={(e) => {
                                setClubId(e.target.value);
                                setBooks(null);
                                setBookId("");
                            }}
                            className={selectClass}
                        >
                            <option value="" className="bg-card text-card-foreground">
                                {clubs ? "Choose a club" : "Loading..."}
                            </option>
                            {clubs?.map((club) => (
                                <option key={club.id} value={club.id} className="bg-card text-card-foreground">
                                    {club.name}
                                </option>
                            ))}
                        </select>
                    )}
                </div>
            )}
            {clubId && (
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="plan-book">Book</Label>
                    {books && books.length === 0 ? (
                        <p className="text-sm text-muted-foreground">This club doesn't have any books yet.</p>
                    ) : (
                        <select
                            id="plan-book"
                            value={bookId}
                            onChange={(e) => setBookId(e.target.value)}
                            disabled={!books}
                            className={selectClass}
                        >
                            {!books && <option value="">Loading...</option>}
                            {books?.map((b) => (
                                <option key={b.id} value={b.id} className="bg-card text-card-foreground">
                                    {b.title}
                                </option>
                            ))}
                        </select>
                    )}
                </div>
            )}
            {loadError && <p className="text-sm text-destructive">{loadError}</p>}
        </>
    );

    return frame(
        "Plan a meeting",
        <MeetingForm
            bare
            initialDay={day}
            extraFields={fields}
            getStartPlace={(unit) =>
                book ? getStartPlace(getYourCopy(book), book.pageCount, unit) : { number: null, total: null }
            }
            onSave={async (input) => {
                // Shown in red by the form, like its other errors
                if (!clubId) throw new Error("Choose a club first.");
                if (!bookId) throw new Error("Choose a book first.");
                await createMeeting(clubId, bookId, input);
                announce("meetings-changed");
                onClose();
            }}
            onClose={onClose}
        />
    );
}

export default PlanPanel;
