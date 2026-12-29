import { useCallback, useEffect, useState } from "react";
import CommentForm, { type StartPlace } from "@/components/comments/CommentForm";
import CommentItem from "@/components/comments/CommentItem";
import { Button } from "@/components/ui/button";
import { getComments, markCommentsSeen, postComment } from "@/lib/comments";
import { describeProgress, getEmptyProgress } from "@/lib/progress";
import type { MyBook, ProgressUnit } from "@/types/book";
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
}

// The club's discussion of a book: a write box, then the comments, newest first
function Discussion({ clubId, bookId, book, yourCopy, refreshKey }: DiscussionProps) {
    // null means we're still waiting for the server
    const [comments, setComments] = useState<BookComment[] | null>(null);
    const [error, setError] = useState("");
    const [shown, setShown] = useState(PAGE_SIZE);
    // Comments you chose to see with "Show anyway". Only kept until you leave the page
    const [revealed, setRevealed] = useState<Record<string, BookComment>>({});
    // Comments and replies that were new when you opened the page. They keep their "New" pill
    // until you leave, also after we mark them as seen and load the comments again
    const [newIds, setNewIds] = useState<Set<string>>(new Set());

    const loadComments = useCallback(() => {
        return getComments(clubId, bookId)
            .then((data) => {
                setComments(data);
                setError("");
                setNewIds((current) => {
                    const ids = new Set(current);
                    for (const comment of data) {
                        // A hidden comment with new replies gets the pill too
                        if (comment.isNew || comment.hasNewReplies) ids.add(comment.id);
                        for (const reply of comment.replies ?? []) {
                            if (reply.isNew) ids.add(reply.id);
                        }
                    }
                    return ids;
                });
            })
            .catch((err: Error) => setError(err.message));
    }, [clubId, bookId]);

    // Loading again doesn't empty the list, so the boxes you're typing in stay open
    useEffect(() => {
        loadComments();
    }, [loadComments, refreshKey]);

    // After the comments are on the screen, tell the server you've seen them, up to the newest
    // one we loaded. Not while the tab is in the background: then we wait until you come back
    useEffect(() => {
        if (!comments || comments.length === 0) return;

        // latestAt also covers replies to hidden comments. ISO times sort like dates
        const seenAt = comments
            .flatMap((c) => [c.latestAt ?? c.createdAt, ...(c.replies ?? []).map((r) => r.createdAt)])
            .sort()
            .at(-1)!;

        function markSeen() {
            if (document.visibilityState !== "visible") return;
            document.removeEventListener("visibilitychange", markSeen);
            // If it fails, the comments just stay new for next time
            markCommentsSeen(clubId, bookId, seenAt).catch(() => {});
        }

        markSeen();
        document.addEventListener("visibilitychange", markSeen);
        return () => document.removeEventListener("visibilitychange", markSeen);
    }, [comments, clubId, bookId]);

    const notStarted = !yourCopy || yourCopy.shelf === "TO_READ";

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
    }

    // Changes one comment, in the list and in the ones you revealed
    function updateComment(id: string, change: (comment: BookComment) => BookComment) {
        setComments((current) => current?.map((c) => (c.id === id ? change(c) : c)) ?? null);
        setRevealed((current) => (current[id] ? { ...current, [id]: change(current[id]) } : current));
    }

    function renderComments() {
        if (error) {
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

        return (
            <>
                <ul aria-label="Comments">
                    {comments.slice(0, shown).map((comment) => (
                        <CommentItem
                            key={comment.id}
                            // A comment you revealed shows its text, unless the server now sends it open
                            comment={comment.isHidden && revealed[comment.id] ? revealed[comment.id] : comment}
                            clubId={clubId}
                            bookId={bookId}
                            notStarted={notStarted}
                            newIds={newIds}
                            getStartPlace={getStartPlace}
                            onReveal={(full) => setRevealed((current) => ({ ...current, [comment.id]: full }))}
                            onUpdate={(change) => updateComment(comment.id, change)}
                            onRemove={() =>
                                setComments((current) => current?.filter((c) => c.id !== comment.id) ?? null)
                            }
                        />
                    ))}
                </ul>
                {comments.length > shown && (
                    <div className="border-t border-border pt-5 text-center">
                        <Button size="lg" variant="outline" onClick={() => setShown(shown + PAGE_SIZE)}>
                            Show older comments
                        </Button>
                    </div>
                )}
            </>
        );
    }

    return (
        // id="discussion": a link ending in #discussion scrolls here
        <section id="discussion" className="scroll-mt-6 rounded-xl border border-border bg-card p-5 text-card-foreground">
            <h2 className="mb-4 font-serif text-lg font-semibold">Discussion</h2>
            <div className="mb-5">
                <CommentForm
                    label="Write a comment"
                    placeholder="What do you think so far?"
                    submitLabel="Post comment"
                    initialPlace={null}
                    startUnit={getStartUnit()}
                    getStartPlace={getStartPlace}
                    clearAfterSubmit
                    onSubmit={handlePost}
                />
            </div>
            {renderComments()}
        </section>
    );
}

export default Discussion;
