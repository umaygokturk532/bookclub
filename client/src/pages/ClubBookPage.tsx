import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import BookHeader from "@/components/books/BookHeader";
import FinishedModal from "@/components/books/FinishedModal";
import { MemberProgressList } from "@/components/clubs/MemberProgress";
import Discussion from "@/components/comments/Discussion";
import ProgressTimeline, { type TimelineGoal } from "@/components/comments/ProgressTimeline";
import MeetingsCard from "@/components/meetings/MeetingsCard";
import { getClubBook } from "@/lib/books";
import { describeDistance, formatShortDay } from "@/lib/meetings";
import { getStartPlace } from "@/lib/progress";
import { useDiscussion } from "@/lib/use-discussion";
import { useMeetings } from "@/lib/use-meetings";
import { usePoll } from "@/lib/use-poll";
import type { ClubBookDetails, MyBook, Progress } from "@/types/book";

// What we loaded, and for which club and book. When the address changes,
// the old one doesn't match any more, so we never show it while the new one loads
interface Loaded {
    key: string;
    book?: ClubBookDetails;
    error?: string;
}

// "About page 721" becomes "Page 721", and "Chapter 12 · about page 151" becomes "Chapter 12"
function shortenPlace(place: string) {
    const short = place.split(" · ")[0].replace(/^About /, "");
    return short.charAt(0).toUpperCase() + short.slice(1);
}

// YOUR OWN copy is your row in the readers, or null if it isn't on your own shelves
function getYourCopy(book: ClubBookDetails): MyBook | null {
    const you = book.readers?.find((reader) => reader.isYou);
    return you ? { ...book, shelf: you.shelf, progress: you.progress } : null;
}

// A club's page for a book: /clubs/:id/books/:bookId. Only the club's members can see it
function ClubBookPage() {
    const { id, bookId } = useParams();
    const { hash } = useLocation();
    const key = `${id}/${bookId}`;
    const [loaded, setLoaded] = useState<Loaded | null>(null);
    // The celebration. waitingFor is how many members the club is still waiting for
    const [finished, setFinished] = useState<{ waitingFor: number } | null>(null);
    // The celebration waits while the bubbles you passed pop on the progress bar
    const [celebrateAfterShow, setCelebrateAfterShow] = useState<{ waitingFor: number } | null>(null);
    // Goes up when your progress changes, so the discussion loads again and opens
    // the comments you've now reached
    const [refreshKey, setRefreshKey] = useState(0);
    // The comments, loaded once and shared by the discussion and the timeline on the bar
    const discussion = useDiscussion(id!, bookId!, refreshKey);
    // The coming meetings. They load again after you save progress, for "52 pages to go"
    const meetings = useMeetings(id!, bookId!, refreshKey);
    // The open "find a time" poll, if there is one
    const pollState = usePoll(id!, bookId!);

    // Only what belongs to the club and book in the address
    const current = loaded?.key === key ? loaded : null;
    const book = current?.book;

    useEffect(() => {
        // Start at the top, also when you come from a long club page
        window.scrollTo(0, 0);

        // If you go to another book before this one loads, we ignore the old answer
        let isCurrent = true;
        const loadKey = `${id}/${bookId}`;
        getClubBook(id!, bookId!)
            .then((data) => isCurrent && setLoaded({ key: loadKey, book: data }))
            .catch((err: Error) => isCurrent && setLoaded({ key: loadKey, error: err.message }));
        return () => {
            isCurrent = false;
        };
    }, [id, bookId]);

    // A link ending in #discussion (from "New comments") scrolls to the Discussion card,
    // but only once the page has loaded, so the card is there. isLoaded is true or false,
    // so saving progress later doesn't scroll again
    const isLoaded = Boolean(book);
    useEffect(() => {
        if (isLoaded && hash === "#discussion") {
            document.getElementById("discussion")?.scrollIntoView();
        }
    }, [isLoaded, hash, key]);

    // A link ending in #meetings (meeting news in "What's new") scrolls to the Meetings card,
    // once the meetings have loaded and the card is there
    const meetingsLoaded = Boolean(book) && meetings.meetings !== null;
    useEffect(() => {
        if (meetingsLoaded && hash === "#meetings") {
            document.getElementById("meetings")?.scrollIntoView();
        }
    }, [meetingsLoaded, hash, key]);

    // Loads the book again after starting or finishing it, so the members' list is right too.
    // BookHeader shows an error if this throws
    async function reload(isFinished: boolean) {
        const data = await getClubBook(id!, bookId!);
        setLoaded({ key, book: data });
        setRefreshKey((n) => n + 1);

        if (isFinished) {
            const waitingFor = (data.readers ?? []).filter((r) => r.shelf !== "FINISHED").length;
            // With the timeline on the bar, the bubbles that were left pop first. Without it,
            // FinishedModal opens right away
            if (getTimeline()) setCelebrateAfterShow({ waitingFor });
            else setFinished({ waitingFor });
        }
    }

    // After the show on the bar (or right away when no bubble pops), the celebration opens
    function handleShowEnd() {
        if (!celebrateAfterShow) return;
        setFinished(celebrateAfterShow);
        setCelebrateAfterShow(null);
    }

    // Just in case the show never ends, for example when the comments can't be loaded:
    // the celebration never waits longer than 5 seconds
    useEffect(() => {
        if (!celebrateAfterShow) return;
        const timer = setTimeout(() => {
            setFinished(celebrateAfterShow);
            setCelebrateAfterShow(null);
        }, 5000);
        return () => clearTimeout(timer);
    }, [celebrateAfterShow]);

    // Your new progress goes on your row in the readers, so the card and the list both change
    function handleProgress(progress: Progress) {
        if (!book) return;
        const readers = book.readers?.map((r) => (r.isYou ? { ...r, progress } : r));
        setLoaded({ key, book: { ...book, readers } });
        setRefreshKey((n) => n + 1);
    }

    const yourCopy = book ? getYourCopy(book) : null;

    // The comments on your progress bar, like a timeline. Only once you've started, and only
    // when the comments have loaded and have marks. An older server doesn't send hasReached:
    // then there are no marks, and the simple bar shows
    // The next meeting's reading goal, for the finish flag under the bar. null without one, or
    // when an older server doesn't send the goal
    function getGoal(): TimelineGoal | null {
        const next = meetings.meetings?.find((m) => m.goal && m.readerPlace);
        if (!next?.goal || !next.readerPlace) return null;

        const place = next.readerPlace.text;
        const day = new Date(next.startsAt).toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
        });
        const reached = next.distance?.reached === true;
        const left = next.distance && !next.distance.reached ? `, ${describeDistance(next.distance)}` : "";
        return {
            percent: next.goal.percent,
            reached,
            // Short: "Page 721 · 6 Jan". Without "About", and only the first part of "Chapter 12 · about page 151"
            text: `${shortenPlace(place)} · ${formatShortDay(next.startsAt)}`,
            // "Reading goal for Sunday, 10 January: page 210, 52 pages to go."
            srText: `Reading goal for ${day}: ${place.replace(/^./, (l) => l.toLowerCase())}${reached ? ", you're there" : left}.`,
        };
    }

    // The comments and the reading goal on your progress bar, like a timeline. Only once you've
    // started, and only when there are comment marks or a goal. An older server doesn't send
    // hasReached or the goal: then the simple bar shows
    function getTimeline() {
        if (!yourCopy || yourCopy.shelf === "TO_READ") return undefined;
        const comments = discussion.comments ?? [];
        const hasMarks = comments.some((c) => c.place && c.sortPercent != null && c.hasReached !== undefined);
        const goal = getGoal();
        if (!hasMarks && !goal) return undefined;

        return (percent: number, label: string) => (
            <ProgressTimeline
                percent={percent}
                finished={yourCopy.shelf === "FINISHED"}
                comments={comments}
                newIds={discussion.newIds}
                revealed={discussion.revealed}
                onJump={(commentId) => discussion.showComment(commentId, true)}
                // A save, start or finish on this page puts on a show, once the new comments are here
                showKey={refreshKey}
                isWaiting={discussion.loadedRefreshKey !== refreshKey}
                onShowEnd={handleShowEnd}
                label={label}
                goal={goal}
            />
        );
    }

    // ?? "": until the book has loaded we don't know the club's name
    const clubName = book?.clubName ?? "";

    return (
        <div className="mx-auto max-w-6xl px-6 pt-8 pb-24">
            <Link
                to={`/clubs/${id}`}
                className="inline-flex items-center gap-1.5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {clubName || "Back to the club"}
            </Link>

            {current?.error && <p className="py-20 text-center text-lg">{current.error}</p>}

            {!current && (
                <div className="mt-4 h-64 animate-pulse rounded-xl bg-secondary/60" aria-label="Loading" />
            )}

            {book && (
                <div className="mt-4 flex flex-col gap-6">
                    <BookHeader
                        book={book}
                        yourCopy={yourCopy}
                        onProgress={handleProgress}
                        onChange={reload}
                        renderBar={getTimeline()}
                    />
                    {/* Meetings get their own full-width card under the top card. It doesn't show
                        when the meetings can't be loaded, or an older server doesn't have them */}
                    {meetings.meetings && (
                        <MeetingsCard
                            clubId={id!}
                            bookId={book.id}
                            state={meetings}
                            getStartPlace={(unit) => getStartPlace(yourCopy, book.pageCount, unit)}
                            pollState={pollState}
                            // From "What's new": the poll opens right away
                            openPollAtStart={hash === "#find-a-time"}
                        />
                    )}
                    {/* Wide screens: Discussion on the left (2 of 3 columns), Members' progress on
                        the right. Phones: Members' progress first, so it comes first in the code too,
                        and lg:row-start-1 puts both in the same row */}
                    <div className="grid items-start gap-6 lg:grid-cols-3">
                        <section className="rounded-xl border border-border bg-card p-5 text-card-foreground lg:col-start-3 lg:row-start-1">
                            <h2 className="mb-4 font-serif text-lg font-semibold">Members' progress</h2>
                            {/* ?? []: an older server might not send readers */}
                            {(book.readers ?? []).length > 0 ? (
                                <MemberProgressList readers={book.readers!} />
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    No member has this book on their own shelves right now.
                                </p>
                            )}
                        </section>
                        <div className="lg:col-span-2 lg:col-start-1 lg:row-start-1">
                            <Discussion
                                clubId={id!}
                                bookId={book.id}
                                book={book}
                                yourCopy={yourCopy}
                                discussion={discussion}
                                knownChapters={book.knownChapters}
                            />
                        </div>
                    </div>
                </div>
            )}

            {book && finished && (
                <FinishedModal
                    book={book}
                    waitingFor={finished.waitingFor}
                    clubName={clubName || undefined}
                    onClose={() => setFinished(null)}
                />
            )}
        </div>
    );
}

export default ClubBookPage;
