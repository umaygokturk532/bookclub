import type { BookComment } from "@/types/comment";

export type CommentOrder = "Newest first" | "Oldest first" | "Closest to my place" | "Start to end" | "End to start";

export const commentOrders: CommentOrder[] = [
    "Newest first",
    "Oldest first",
    "Closest to my place",
    "Start to end",
    "End to start",
];

const STORAGE_KEY = "comment-order";

// The order you picked last time, saved in this browser. Anything unknown is "Newest first".
// try/catch: some browsers block saving, for example in a private window
export function getSavedCommentOrder(): CommentOrder {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return commentOrders.find((order) => order === saved) ?? "Newest first";
    } catch {
        return "Newest first";
    }
}

export function saveCommentOrder(order: CommentOrder) {
    try {
        localStorage.setItem(STORAGE_KEY, order);
    } catch {
        // Not saved, but the order still changes on this page
    }
}

// How far into the book a comment is, from the server. A comment without a place has none.
// An older server doesn't send sortPercent, then we use number / total
function getPercent(comment: BookComment) {
    if (!comment.place) return null;
    return comment.sortPercent ?? (comment.place.number * 100) / comment.place.total;
}

const newest = (a: BookComment, b: BookComment) => b.createdAt.localeCompare(a.createdAt);
const oldest = (a: BookComment, b: BookComment) => a.createdAt.localeCompare(b.createdAt);

// Start to end by place. Two chapter comments with the same total go by chapter number.
// The same place: the oldest first
function byPlace(a: BookComment, b: BookComment) {
    const sameChapters =
        a.place?.unit === "CHAPTERS" && b.place?.unit === "CHAPTERS" && a.place.total === b.place.total;
    const difference = sameChapters ? a.place!.number - b.place!.number : getPercent(a)! - getPercent(b)!;
    return difference || oldest(a, b);
}

// Only the comments are sorted. Their replies stay in their order under them.
// myPercent is how far you are, for "Closest to my place". It makes a copy, the list stays as it is
export function sortComments(comments: BookComment[], order: CommentOrder, myPercent: number | null) {
    if (order === "Newest first") return [...comments].sort(newest);
    if (order === "Oldest first") return [...comments].sort(oldest);

    // Comments without a place always come last, newest first
    const withPlace = comments.filter((c) => getPercent(c) !== null);
    const withoutPlace = comments.filter((c) => getPercent(c) === null).sort(newest);

    if (order === "Start to end") return [...withPlace.sort(byPlace), ...withoutPlace];
    if (order === "End to start") return [...withPlace.sort((a, b) => byPlace(b, a) || oldest(a, b)), ...withoutPlace];

    // Closest to my place: the nearest first, before or after. The same distance: the oldest first.
    // Hidden comments come after the open ones
    const distance = (c: BookComment) => Math.abs(getPercent(c)! - (myPercent ?? 0));
    const byDistance = (a: BookComment, b: BookComment) => distance(a) - distance(b) || oldest(a, b);
    const open = withPlace.filter((c) => !c.isHidden).sort(byDistance);
    const hidden = withPlace.filter((c) => c.isHidden).sort(byDistance);
    return [...open, ...hidden, ...withoutPlace];
}
