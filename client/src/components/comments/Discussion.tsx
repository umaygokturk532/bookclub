import { useState } from "react";
import { useLocation } from "react-router";
import CommentForm, { type StartPlace } from "@/components/comments/CommentForm";
import CommentItem from "@/components/comments/CommentItem";
import UnitSelect from "@/components/books/UnitSelect";
import { Button } from "@/components/ui/button";
import { postComment } from "@/lib/comments";
import { describeProgress, getEmptyProgress } from "@/lib/progress";
import {
    commentOrders,
    getSavedCommentOrder,
    saveCommentOrder,
    sortComments,
    type CommentOrder,
} from "@/lib/sort-comments";
import type { KnownChapter, MyBook, ProgressUnit } from "@/types/book";
import type { CommentPlace } from "@/types/comment";
import type { DiscussionState } from "@/lib/use-discussion";

const PAGE_SIZE = 20;

interface DiscussionProps {
    clubId: string;
    bookId: string;
    // The book itself, for its page count
    book: MyBook;
    // YOUR OWN copy, or null if it isn't on your shelves. It decides where the write box starts
    yourCopy: MyBook | null;
    // The comments, loaded once for the page and shared with the progress bar (useDiscussion)
    discussion: DiscussionState;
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
function Discussion({ clubId, bookId, book, yourCopy, discussion, knownChapters = [] }: DiscussionProps) {
    const { hash } = useLocation();
    // Coming from "What's new" (#discussion) starts with the newest, so you see the new ones.
    // That doesn't change the order you saved
    const [order, setOrder] = useState<CommentOrder>(() =>
        hash === "#discussion" ? "Newest first" : getSavedCommentOrder()
    );
    const [shown, setShown] = useState(PAGE_SIZE);
    const { comments, error, revealed, newIds, pinnedIds, highlightId, loadComments } = discussion;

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
        // It always shows, also if it belongs far down the list, and we scroll to it
        discussion.addComment(comment);
        // Also load what others wrote in the meantime. They get the "New" pill
        loadComments();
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
        const visible = sorted.filter((c, index) => index < shown || pinnedIds.includes(c.id));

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
                            isHighlighted={highlightId === comment.id}
                            onReveal={discussion.reveal}
                            onUpdate={(change) => discussion.updateComment(comment.id, change)}
                            onRemove={() => discussion.removeComment(comment.id)}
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
