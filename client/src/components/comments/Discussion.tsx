import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router";
import CommentForm, { type StartPlace } from "@/components/comments/CommentForm";
import CommentItem from "@/components/comments/CommentItem";
import UnitSelect from "@/components/books/UnitSelect";
import { Button } from "@/components/ui/button";
import { getComments, markCommentsSeen, postComment } from "@/lib/comments";
import { describeProgress, getEmptyProgress } from "@/lib/progress";
import { reactionKey } from "@/lib/reactions";
import {
    commentOrders,
    getSavedCommentOrder,
    saveCommentOrder,
    sortComments,
    type CommentOrder,
} from "@/lib/sort-comments";
import type { KnownChapter, MyBook, ProgressUnit } from "@/types/book";
import type { BookComment, CommentPlace } from "@/types/comment";

const PAGE_SIZE = 20;

interface DiscussionProps {
    clubId: string;
    bookId: string;
    // The book itself, for its page count
    book: MyBook;
    // YOUR OWN copy, or null if it isn't on your shelves. It decides where the write box starts
    yourCopy: MyBook | null;
    // Goes up after you save progress, start or finish the book, so we load the comments again
    // and the ones you've now reached open by themselves
    refreshKey: number;
    // Where chapters are, for your own total number of chapters. ?? []: an older server
    knownChapters?: KnownChapter[];
}

// How far you are in the book, as a percent, for "Closest to my place". null if you haven't
// started. Finished is the end. A chapter uses its known percent, else number / total
function getMyPercent(yourCopy: MyBook | null, knownChapters: KnownChapter[]) {
    if (yourCopy?.shelf === "FINISHED") return 100;
    if (yourCopy?.shelf !== "READING" || !yourCopy.progress) return null;

    const progress = yourCopy.progress;
    if (progress.unit === "CHAPTERS") {
        const known = knownChapters.find((k) => k.chapter === progress.currentChapter);
        if (known) return known.percent;
    }
    const { current, total } = describeProgress(progress);
    if (progress.unit === "PERCENT") return current;
    return total ? (current * 100) / total : null;
}

// The club's discussion of a book: a write box, then the comments in the order you picked
function Discussion({ clubId, bookId, book, yourCopy, refreshKey, knownChapters = [] }: DiscussionProps) {
    const { hash } = useLocation();
    // Coming from "What's new" (#discussion) starts with the newest, so you see the new ones.
    // That doesn't change the order you saved
    const [order, setOrder] = useState<CommentOrder>(() =>
        hash === "#discussion" ? "Newest first" : getSavedCommentOrder()
    );
    // Comments you posted on this page. They always show, wherever they are in the order
    const [yourNewIds, setYourNewIds] = useState<string[]>([]);
    // The comment to scroll to after it's on the screen
    const [scrollToId, setScrollToId] = useState<string | null>(null);
    // null means we're still waiting for the server
    const [comments, setComments] = useState<BookComment[] | null>(null);
    const [error, setError] = useState("");
    const [shown, setShown] = useState(PAGE_SIZE);
    // Comments you chose to see with "Show anyway". Only kept until you leave the page
    const [revealed, setRevealed] = useState<Record<string, BookComment>>({});
    // Comments and replies that were new when you opened the page. They keep their "New" pill
    // until you leave, also after we mark them as seen and load the comments again
    const [newIds, setNewIds] = useState<Set<string>>(new Set());
    // The newest time in the list the server sent. Only this is used to mark comments as seen,
    // never the time of something you just posted, so comments from others that arrived in the
    // meantime still count as new
    const [loadedUpTo, setLoadedUpTo] = useState<string | null>(null);

    // Loading again replaces the list but never empties it first, so the boxes you're typing
    // in, open reply boxes and opened replies stay as they are
    const loadComments = useCallback(() => {
        return getComments(clubId, bookId)
            .then((data) => {
                setComments(data);
                setError("");
                // latestAt also covers replies to hidden comments. ISO times sort like dates
                const times = data.flatMap((c) => [
                    c.latestAt ?? c.createdAt,
                    ...(c.replies ?? []).map((r) => r.createdAt),
                ]);
                setLoadedUpTo(times.sort().at(-1) ?? null);
                setNewIds((current) => {
                    const ids = new Set(current);
                    for (const comment of data) {
                        // A hidden comment with new replies gets the pill too
                        if (comment.isNew || comment.hasNewReplies) ids.add(comment.id);
                        for (const reply of comment.replies ?? []) {
                            if (reply.isNew) ids.add(reply.id);
                        }
                        // New reactions on your own comments and replies, one emoji at a time
                        for (const item of [comment, ...(comment.replies ?? [])]) {
                            for (const reaction of item.reactions ?? []) {
                                if (reaction.isNew) ids.add(reactionKey(item.id, reaction.emoji));
                            }
                        }
                    }
                    return ids;
                });
            })
            .catch((err: Error) => setError(err.message));
    }, [clubId, bookId]);

    useEffect(() => {
        loadComments();
    }, [loadComments, refreshKey]);

    // Coming back to the tab loads the comments again, so you see what others wrote meanwhile
    useEffect(() => {
        function handleVisible() {
            if (document.visibilityState === "visible") loadComments();
        }
        document.addEventListener("visibilitychange", handleVisible);
        return () => document.removeEventListener("visibilitychange", handleVisible);
    }, [loadComments]);

    // After the server's list is on the screen, tell the server you've seen it, up to its newest
    // comment. Not while the tab is in the background: then we wait until you come back
    useEffect(() => {
        if (!loadedUpTo) return;
        const seenAt = loadedUpTo;

        function markSeen() {
            if (document.visibilityState !== "visible") return;
            document.removeEventListener("visibilitychange", markSeen);
            // If it fails, the comments just stay new for next time
            markCommentsSeen(clubId, bookId, seenAt).catch(() => {});
        }

        markSeen();
        document.addEventListener("visibilitychange", markSeen);
        return () => document.removeEventListener("visibilitychange", markSeen);
    }, [loadedUpTo, clubId, bookId]);

    const notStarted = !yourCopy || yourCopy.shelf === "TO_READ";
    const myPercent = getMyPercent(yourCopy, knownChapters);
    // "Closest to my place" only makes sense once you've started
    const orderOptions = commentOrders
        .filter((o) => o !== "Closest to my place" || myPercent !== null)
        .map((o) => ({ value: o, name: o }));
    const shownOrder = orderOptions.some((o) => o.value === order) ? order : "Newest first";

    function handleOrderChange(newOrder: CommentOrder) {
        setOrder(newOrder);
        saveCommentOrder(newOrder);
    }

    // Scroll softly to a comment you just posted, once it's on the screen.
    // No animation with "reduce motion"
    useEffect(() => {
        if (!scrollToId) return;
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        document
            .getElementById(`comment-${scrollToId}`)
            ?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
    }, [scrollToId]);

    // The numbers to fill in when you pick a unit, from your own copy.
    // A finished book is at the end, whatever was saved before
    function getStartPlace(unit: ProgressUnit): StartPlace {
        const progress = yourCopy?.progress ?? getEmptyProgress(book.pageCount);
        const { current, total } = describeProgress(progress, unit);
        if (yourCopy?.shelf === "FINISHED") return { number: total, total };
        if (yourCopy?.shelf === "READING") return { number: current, total };
        return { number: null, total };
    }

    // Reading: start on the unit you saved. Finished: on % (100). Otherwise "No spoilers"
    function getStartUnit(): ProgressUnit | undefined {
        if (yourCopy?.shelf === "FINISHED") return "PERCENT";
        if (yourCopy?.shelf === "READING") return yourCopy.progress?.unit ?? "PAGES";
        return undefined;
    }

    async function handlePost(text: string, place: CommentPlace | null) {
        const comment = await postComment(clubId, bookId, { text, place });
        setComments((current) => [comment, ...(current ?? [])]);
        // It always shows, also if it belongs far down the list, and we scroll to it
        setYourNewIds((ids) => [...ids, comment.id]);
        setScrollToId(comment.id);
        // Also load what others wrote in the meantime. They get the "New" pill
        loadComments();
    }

    // Changes one comment, in the list and in the ones you revealed
    function updateComment(id: string, change: (comment: BookComment) => BookComment) {
        setComments((current) => current?.map((c) => (c.id === id ? change(c) : c)) ?? null);
        setRevealed((current) => (current[id] ? { ...current, [id]: change(current[id]) } : current));
    }

    function renderComments() {
        // A failed reload while comments are on the screen keeps them there, without an error
        if (error && !comments) {
            return (
                <div className="border-t border-border pt-5 text-center">
                    <p className="mb-4 text-sm">{error}</p>
                    <Button size="lg" variant="outline" onClick={loadComments}>
                        Try again
                    </Button>
                </div>
            );
        }

        if (!comments) {
            return <div className="h-24 animate-pulse rounded-lg bg-secondary/60" aria-label="Loading comments" />;
        }

        if (comments.length === 0) {
            return (
                <p className="border-t border-border pt-5 text-sm text-muted-foreground">
                    No comments yet. Be the first to say something.
                </p>
            );
        }

        // The first ones in your order, plus the ones you just posted. Changing the order keeps
        // every comment's open boxes and text, because each one keeps its key
        const sorted = sortComments(comments, shownOrder, myPercent);
        const visible = sorted.filter((c, index) => index < shown || yourNewIds.includes(c.id));

        return (
            <>
                <ul aria-label="Comments">
                    {visible.map((comment) => (
                        <CommentItem
                            key={comment.id}
                            // A comment you revealed shows its text, unless the server now sends it open
                            comment={comment.isHidden && revealed[comment.id] ? revealed[comment.id] : comment}
                            clubId={clubId}
                            bookId={bookId}
                            notStarted={notStarted}
                            newIds={newIds}
                            onReplyPosted={loadComments}
                            getStartPlace={getStartPlace}
                            knownChapters={knownChapters}
                            onReveal={(full) => setRevealed((current) => ({ ...current, [comment.id]: full }))}
                            onUpdate={(change) => updateComment(comment.id, change)}
                            onRemove={() =>
                                setComments((current) => current?.filter((c) => c.id !== comment.id) ?? null)
                            }
                        />
                    ))}
                </ul>
                {visible.length < sorted.length && (
                    <div className="border-t border-border pt-5 text-center">
                        <Button size="lg" variant="outline" onClick={() => setShown(shown + PAGE_SIZE)}>
                            Show more comments
                        </Button>
                    </div>
                )}
            </>
        );
    }

    return (
        // id="discussion": a link ending in #discussion scrolls here
        <section id="discussion" className="scroll-mt-6 rounded-xl border border-border bg-card p-5 text-card-foreground">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <h2 className="font-serif text-lg font-semibold">Discussion</h2>
                {/* Only with 2 or more comments, when there's something to sort */}
                {comments && comments.length >= 2 && (
                    <div className="flex items-center gap-1 text-sm">
                        <span className="text-muted-foreground" aria-hidden="true">
                            Sort by
                        </span>
                        <UnitSelect
                            label="Sort comments by"
                            value={shownOrder}
                            options={orderOptions}
                            onChange={handleOrderChange}
                        />
                    </div>
                )}
            </div>
            <div className="mb-5">
                <CommentForm
                    label="Write a comment"
                    placeholder="What do you think so far?"
                    submitLabel="Post comment"
                    initialPlace={null}
                    startUnit={getStartUnit()}
                    getStartPlace={getStartPlace}
                    knownChapters={knownChapters}
                    clearAfterSubmit
                    onSubmit={handlePost}
                />
            </div>
            {renderComments()}
        </section>
    );
}

export default Discussion;
