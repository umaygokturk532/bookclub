import { useCallback, useEffect, useRef, useState } from "react";
import { getComments, markCommentsSeen } from "@/lib/comments";
import { reactionKey } from "@/lib/reactions";
import type { BookComment } from "@/types/comment";

// How long a comment you jumped to from the progress bar stays highlighted
const HIGHLIGHT_MS = 2000;

// The comments of one club's discussion of a book, loaded once for the whole page.
// The discussion and the timeline on the progress bar both use them, so they always agree.
// refreshKey goes up after you save progress, start or finish the book
export function useDiscussion(clubId: string, bookId: string, refreshKey: number) {
    // null means we're still waiting for the server
    const [comments, setComments] = useState<BookComment[] | null>(null);
    const [error, setError] = useState("");
    // Comments you chose to see with "Show anyway". Only kept until you leave the page
    const [revealed, setRevealed] = useState<Record<string, BookComment>>({});
    // Comments, replies and reactions that were new when you opened the page. They keep their
    // "New" pill until you leave, also after we mark them as seen and load the comments again
    const [newIds, setNewIds] = useState<Set<string>>(new Set());
    // The newest time in the list the server sent. Only this is used to mark comments as seen,
    // never the time of something you just posted, so comments from others that arrived in the
    // meantime still count as new
    const [loadedUpTo, setLoadedUpTo] = useState<string | null>(null);
    // Comments that must always show, wherever they are in the order: the ones you posted on
    // this page, and the ones you jumped to from the progress bar
    const [pinnedIds, setPinnedIds] = useState<string[]>([]);
    // The comment to scroll to. count changes every time, so the same comment can be jumped to again
    const [scrollTarget, setScrollTarget] = useState<{ id: string; count: number } | null>(null);
    // The comment with the soft highlight, for about 2 seconds
    const [highlightId, setHighlightId] = useState<string | null>(null);

    // Another book or club in the address: start over, so the old comments never show
    const pageKey = `${clubId}/${bookId}`;
    const [loadedFor, setLoadedFor] = useState(pageKey);
    if (loadedFor !== pageKey) {
        setLoadedFor(pageKey);
        setComments(null);
        setError("");
        setRevealed({});
        setNewIds(new Set());
        setLoadedUpTo(null);
        setPinnedIds([]);
        setScrollTarget(null);
        setHighlightId(null);
    }
    // The page the newest request is for. An answer for another page is ignored
    const currentPage = useRef(pageKey);
    useEffect(() => {
        currentPage.current = pageKey;
    }, [pageKey]);

    // Loading again replaces the list but never empties it first, so the boxes you're typing
    // in, open reply boxes and opened replies stay as they are
    // Gives back true if the comments were loaded
    const loadComments = useCallback(() => {
        const requestedFor = `${clubId}/${bookId}`;
        return getComments(clubId, bookId)
            .then((data) => {
                if (currentPage.current !== requestedFor) return false;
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
                return true;
            })
            .catch((err: Error) => {
                if (currentPage.current === requestedFor) setError(err.message);
                return false;
            });
    }, [clubId, bookId]);

    // The refreshKey the newest loaded comments belong to. The progress bar waits for the
    // comments after you save progress, so it knows which comments you passed
    const [loadedRefreshKey, setLoadedRefreshKey] = useState<number | null>(null);

    useEffect(() => {
        loadComments().then((loaded) => {
            if (loaded) setLoadedRefreshKey(refreshKey);
        });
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

    // Scroll softly to a comment once it's on the screen. No animation with "reduce motion".
    // The highlight goes away by itself after about 2 seconds
    useEffect(() => {
        if (!scrollTarget) return;
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        document
            .getElementById(`comment-${scrollTarget.id}`)
            ?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });

        const timer = setTimeout(() => setHighlightId(null), HIGHLIGHT_MS);
        return () => clearTimeout(timer);
    }, [scrollTarget]);

    // Makes a comment visible (also behind "Show more comments") and scrolls to it.
    // highlight: from the progress bar, it also gets the soft background
    function showComment(id: string, highlight = false) {
        setPinnedIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
        setScrollTarget((current) => ({ id, count: (current?.count ?? 0) + 1 }));
        setHighlightId(highlight ? id : null);
    }

    // A comment you just posted goes at the top of the list, always shows, and we scroll to it
    function addComment(comment: BookComment) {
        setComments((current) => [comment, ...(current ?? [])]);
        showComment(comment.id);
    }

    // Changes one comment, in the list and in the ones you revealed
    function updateComment(id: string, change: (comment: BookComment) => BookComment) {
        setComments((current) => current?.map((c) => (c.id === id ? change(c) : c)) ?? null);
        setRevealed((current) => (current[id] ? { ...current, [id]: change(current[id]) } : current));
    }

    function removeComment(id: string) {
        setComments((current) => current?.filter((c) => c.id !== id) ?? null);
    }

    // After "Show it": the comment with its text, until you leave the page
    function reveal(comment: BookComment) {
        setRevealed((current) => ({ ...current, [comment.id]: comment }));
    }

    return {
        comments,
        error,
        loadedRefreshKey,
        revealed,
        newIds,
        pinnedIds,
        highlightId,
        loadComments,
        showComment,
        addComment,
        updateComment,
        removeComment,
        reveal,
    };
}

export type DiscussionState = ReturnType<typeof useDiscussion>;
