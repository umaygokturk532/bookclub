import { apiRequest } from "@/lib/api";
import type { BookComment, CommentPlace, Reaction, ReactionEmoji } from "@/types/comment";

function commentsPath(clubId: string, bookId: string) {
    return `/clubs/${clubId}/books/${bookId}/comments`;
}

// Newest first. Comments you haven't reached come without their text
export function getComments(clubId: string, bookId: string) {
    return apiRequest<BookComment[]>(commentsPath(clubId, bookId));
}

// One comment with its text, for "Show anyway"
export function getComment(clubId: string, bookId: string, commentId: string) {
    return apiRequest<BookComment>(`${commentsPath(clubId, bookId)}/${commentId}`);
}

// A comment with a place (or null for no spoilers), or a reply with parentId (the comment
// at the top). replyToId is the reply it answers, if it answers a reply
export function postComment(
    clubId: string,
    bookId: string,
    comment: { text: string; place?: CommentPlace | null; parentId?: string; replyToId?: string }
) {
    return apiRequest<BookComment & { replyToId?: string | null }>(commentsPath(clubId, bookId), "POST", comment);
}

export function editComment(
    clubId: string,
    bookId: string,
    commentId: string,
    changes: { text: string; place?: CommentPlace | null }
) {
    return apiRequest<BookComment>(`${commentsPath(clubId, bookId)}/${commentId}`, "PATCH", changes);
}

// You've looked at the discussion up to seenAt, the newest comment or reply you loaded
export function markCommentsSeen(clubId: string, bookId: string, seenAt: string) {
    return apiRequest(`${commentsPath(clubId, bookId)}/seen`, "PUT", { seenAt });
}

// Adds or removes your own reaction. Gives back the comment's reactions as they are now
export function setReaction(
    clubId: string,
    bookId: string,
    commentId: string,
    emoji: ReactionEmoji,
    add: boolean
) {
    return apiRequest<{ reactions: Reaction[] }>(
        `${commentsPath(clubId, bookId)}/${commentId}/reactions/${emoji}`,
        add ? "PUT" : "DELETE"
    );
}

export function deleteComment(clubId: string, bookId: string, commentId: string) {
    return apiRequest(`${commentsPath(clubId, bookId)}/${commentId}`, "DELETE");
}

// "page 144", "chapter 14", "45%", or "the end" for the last page, chapter or 100%
export function describePlace(place: CommentPlace) {
    if (place.number >= place.total) return "the end";
    if (place.unit === "PERCENT") return `${place.number}%`;
    return `${place.unit === "PAGES" ? "page" : "chapter"} ${place.number}`;
}

// The place to show: in your own unit from the server, or as it was written if an older
// server doesn't send that. "Page 144", "About page 112", "The end"
export function getPlaceText(place: CommentPlace | null, readerPlace?: { text: string } | null) {
    if (readerPlace) return readerPlace.text;
    if (!place) return "";
    const text = describePlace(place);
    return text.charAt(0).toUpperCase() + text.slice(1);
}

const timeFormat = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

// "just now", "5 minutes ago", "2 hours ago", "yesterday", "3 days ago", then a date like "3 Dec"
export function formatTimeAgo(date: string) {
    const seconds = (Date.now() - new Date(date).getTime()) / 1000;
    if (seconds < 60) return "just now";
    if (seconds < 3600) return timeFormat.format(-Math.floor(seconds / 60), "minute");
    if (seconds < 86400) return timeFormat.format(-Math.floor(seconds / 3600), "hour");
    if (seconds < 7 * 86400) return timeFormat.format(-Math.floor(seconds / 86400), "day");

    const sameYear = new Date(date).getFullYear() === new Date().getFullYear();
    return new Date(date).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: sameYear ? undefined : "numeric",
    });
}
