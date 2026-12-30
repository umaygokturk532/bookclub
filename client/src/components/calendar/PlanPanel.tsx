import { useEffect, useState } from "react";
import MeetingForm from "@/components/meetings/MeetingForm";
import PlanChoice from "@/components/polls/PlanChoice";
import PollForm from "@/components/polls/PollForm";
import { Label } from "@/components/ui/label";
import type { PanelFrame } from "@/components/calendar/MeetingPanel";
import { getShelfBooks } from "@/lib/books";
import { getClubs } from "@/lib/clubs";
import { announce } from "@/lib/meeting-events";
import { createMeeting } from "@/lib/meetings";
import { createPoll } from "@/lib/polls";
import { getStartPlace } from "@/lib/progress";
import type { MyBook, ProgressUnit, ShelfName } from "@/types/book";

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
    // false on an older server without "find a time": then only the normal form
    canPoll?: boolean;
}

// Planning a meeting from the calendar: the same form as on the book's page, plus the book
// (and in "My meetings" first the club)
function PlanPanel({ clubId: fixedClubId, day, frame, onClose, canPoll = true }: PlanPanelProps) {
    // The two choices first, then the normal form or the "find a time" form
    const [mode, setMode] = useState<"choose" | "time" | "poll">(canPoll ? "choose" : "time");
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

    const startPlace = (unit: ProgressUnit) =>
        book ? getStartPlace(getYourCopy(book), book.pageCount, unit) : { number: null, total: null };

    // Shown in red by the forms, like their other errors
    function checkChoice() {
        if (!clubId) throw new Error("Choose a club first.");
        if (!bookId) throw new Error("Choose a book first.");
    }

    // First the two choices. Without polls (an older server) straight to the normal form
    if (mode === "choose") {
        return frame(
            "Plan a meeting",
            <PlanChoice onKnowTime={() => setMode("time")} onFindTime={() => setMode("poll")} />
        );
    }

    if (mode === "poll") {
        return frame(
            "Find a time together",
            <PollForm
                bare
                extraFields={fields}
                getStartPlace={startPlace}
                onSave={async (input) => {
                    checkChoice();
                    // If the club already finds a time for this book, the server says so in red
                    await createPoll(clubId, bookId, input);
                    announce("meetings-changed");
                    onClose();
                }}
                onClose={onClose}
            />
        );
    }

    return frame(
        "Plan a meeting",
        <MeetingForm
            bare
            initialDay={day}
            extraFields={fields}
            getStartPlace={startPlace}
            onSave={async (input) => {
                checkChoice();
                await createMeeting(clubId, bookId, input);
                announce("meetings-changed");
                onClose();
            }}
            onClose={onClose}
        />
    );
}

export default PlanPanel;
