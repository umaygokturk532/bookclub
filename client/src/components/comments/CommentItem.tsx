import { useState, type ReactNode } from "react";
import { EyeOff } from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import ReactionBar from "@/components/comments/ReactionBar";
import UserAvatar from "@/components/UserAvatar";
import CommentForm, { type StartPlace } from "@/components/comments/CommentForm";
import { Button } from "@/components/ui/button";
import { EMOJI, reactionKey } from "@/lib/reactions";
import { deleteComment, describePlace, editComment, formatTimeAgo, getComment, postComment } from "@/lib/comments";
import type { KnownChapter, ProgressUnit } from "@/types/book";
import type { BookComment, CommentPlace, CommentReply, ReaderPlace } from "@/types/comment";

// Flat text buttons under a comment. min-h-9 makes them easy to tap on a phone
const textButton =
    "inline-flex min-h-9 cursor-pointer items-center rounded-md px-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";

// How many replies show before "Show 5 more replies"
const FIRST_REPLIES = 3;

// The key for "answers the comment at the top" in the map of answers
const TOP = "top";

// "Page 144" or "The end", with a capital letter for the small line
function capitalize(text: string) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

// The small "New" pill next to the time
function NewPill() {
    return (
        <span className="ml-1.5 inline-block rounded-full bg-primary px-1.5 py-px align-middle text-[11px] font-semibold text-primary-foreground">
            New
        </span>
    );
}

// The place in your own unit, from the server. An older server doesn't send it,
// then we show the place as it was written
function getShownPlace(place?: CommentPlace | null, readerPlace?: ReaderPlace | null): ReaderPlace | null {
    if (readerPlace) return readerPlace;
    return place ? { text: capitalize(describePlace(place)), isConverted: false } : null;
}

interface PlaceTextProps {
    place: CommentPlace | null;
    shown: ReaderPlace;
}

// The place in your unit. When it was converted, hovering shows how it was written,
// and screen readers hear it too
function PlaceText({ place, shown }: PlaceTextProps) {
    if (!shown.isConverted || !place) return <>{shown.text}</>;
    const writtenAs = `Written as ${describePlace(place)}`;
    return (
        <span title={writtenAs}>
            {shown.text}
            <span className="sr-only"> ({writtenAs.toLowerCase()})</span>
        </span>
    );
}

interface MetaProps {
    item: CommentReply | BookComment;
    place?: CommentPlace | null;
    readerPlace?: ReaderPlace | null;
    isNew: boolean;
}

// "Sam  About page 112 · 2 hours ago · edited  [New]"
function Meta({ item, place, readerPlace, isNew }: MetaProps) {
    const shownPlace = getShownPlace(place, readerPlace);
    const parts = [formatTimeAgo(item.createdAt), item.editedAt ? "edited" : null].filter(Boolean);

    return (
        <p className="text-sm">
            <span className="font-medium">{item.writer.name}</span>
            {item.isYours && <span className="text-muted-foreground"> (you)</span>}{" "}
            <span className="text-xs text-muted-foreground">
                {shownPlace && (
                    <>
                        <PlaceText place={place ?? null} shown={shownPlace} />
                        {" · "}
                    </>
                )}
                <time dateTime={item.createdAt}>{parts.join(" · ")}</time>
            </span>
            {isNew && <NewPill />}
        </p>
    );
}

// Which replies answer which. Every reply goes under the reply it answers, or under TOP.
// If the reply it answered was deleted, the server already moved it to the top
function getAnswers(replies: CommentReply[]) {
    const ids = new Set(replies.map((reply) => reply.id));
    const answers = new Map<string, CommentReply[]>();

    // The replies come oldest first, so every list of answers is oldest first too
    for (const reply of replies) {
        const key = reply.replyToId && ids.has(reply.replyToId) ? reply.replyToId : TOP;
        answers.set(key, [...(answers.get(key) ?? []), reply]);
    }
    return answers;
}

// All the replies in the order they're shown: each one, then its answers
function getShownOrder(answers: Map<string, CommentReply[]>, key = TOP): CommentReply[] {
    return (answers.get(key) ?? []).flatMap((reply) => [reply, ...getShownOrder(answers, reply.id)]);
}

// What we're about to delete: the comment itself, or one of its replies
type DeleteTarget = { kind: "comment" } | { kind: "reply"; reply: CommentReply };

interface CommentItemProps {
    comment: BookComment;
    clubId: string;
    bookId: string;
    // True if you don't have the book on your shelves, or it's on To be read
    notStarted: boolean;
    // Comments, replies and reactions that were new when you opened the page
    newIds: Set<string>;
    // After you post a reply, so the discussion also loads what others wrote meanwhile
    onReplyPosted: () => void;
    getStartPlace: (unit: ProgressUnit) => StartPlace;
    // Where chapters are, for editing a chapter comment
    knownChapters: KnownChapter[];
    // Jumped to from the progress bar: a soft background for about 2 seconds
    isHighlighted?: boolean;
    // After "Show it": the comment with its text, until you leave the page
    onReveal: (comment: BookComment) => void;
    // Changes this comment in the list, for example after a new reply
    onUpdate: (change: (comment: BookComment) => BookComment) => void;
    onRemove: () => void;
}

// One comment in the discussion, with its chain of replies under it
function CommentItem({
    comment,
    clubId,
    bookId,
    notStarted,
    newIds,
    onReplyPosted,
    getStartPlace,
    knownChapters,
    isHighlighted = false,
    onReveal,
    onUpdate,
    onRemove,
}: CommentItemProps) {
    const [isEditing, setIsEditing] = useState(false);
    // Where the reply box is open: TOP for the comment, or a reply's id. Only one at a time
    const [replyingTo, setReplyingTo] = useState<string | null>(null);
    const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
    const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
    const [askSpoiler, setAskSpoiler] = useState(false);
    const [revealError, setRevealError] = useState("");
    const [showAll, setShowAll] = useState(false);
    // Replies you wrote on this page. They always show, also when the others are folded away
    const [yourNewReplies, setYourNewReplies] = useState<string[]>([]);

    const replies = comment.replies ?? [];
    const name = comment.writer.name;
    const byId = new Map(replies.map((reply) => [reply.id, reply]));
    const answers = getAnswers(replies);
    const order = getShownOrder(answers);

    // With more than 3 replies, only the first 3 show, plus the ones you just wrote and the
    // replies they answer. The first ones in the order always include the replies they answer
    function getShownIds() {
        if (showAll || order.length <= FIRST_REPLIES) return new Set(order.map((r) => r.id));

        const shown = new Set(order.slice(0, FIRST_REPLIES).map((r) => r.id));
        for (const id of yourNewReplies) {
            let reply = byId.get(id);
            while (reply) {
                shown.add(reply.id);
                reply = reply.replyToId ? byId.get(reply.replyToId) : undefined;
            }
        }
        return shown;
    }
    const shownIds = getShownIds();
    const hiddenCount = order.length - shownIds.size;
    // New replies behind "Show 5 more replies"
    // A reply counts once, if it's new or has a new reaction
    const hasNewReaction = (id: string) => EMOJI.some(({ emoji }) => newIds.has(reactionKey(id, emoji)));
    const hiddenNewCount = order.filter(
        (r) => !shownIds.has(r.id) && (newIds.has(r.id) || hasNewReaction(r.id))
    ).length;

    async function handleReveal() {
        setRevealError("");
        try {
            onReveal(await getComment(clubId, bookId, comment.id));
        } catch (err) {
            setRevealError((err as Error).message);
        }
    }

    async function handleEdit(text: string, place: CommentPlace | null) {
        const saved = await editComment(clubId, bookId, comment.id, { text, place });
        onUpdate(() => saved);
        setIsEditing(false);
    }

    async function handleReply(text: string) {
        const replyToId = replyingTo && replyingTo !== TOP ? replyingTo : undefined;
        const reply = await postComment(clubId, bookId, { text, parentId: comment.id, replyToId });
        const newReply: CommentReply = { ...reply, text: reply.text ?? text, replyToId: replyToId ?? null };

        onUpdate((c) => ({ ...c, replies: [...(c.replies ?? []), newReply], replyCount: c.replyCount + 1 }));
        setYourNewReplies((ids) => [...ids, reply.id]);
        setReplyingTo(null);
        onReplyPosted();
    }

    async function handleEditReply(reply: CommentReply, text: string) {
        const saved = await editComment(clubId, bookId, reply.id, { text });
        onUpdate((c) => ({
            ...c,
            replies: c.replies?.map((r) =>
                r.id === reply.id ? { ...r, text: saved.text ?? text, editedAt: saved.editedAt } : r
            ),
        }));
        setEditingReplyId(null);
    }

    async function handleDelete() {
        if (!deleting) return;

        if (deleting.kind === "comment") {
            await deleteComment(clubId, bookId, comment.id);
            setDeleting(null);
            onRemove();
            return;
        }

        // The answers to a deleted reply stay. They move up to the comment, like on the server
        const replyId = deleting.reply.id;
        await deleteComment(clubId, bookId, replyId);
        onUpdate((c) => ({
            ...c,
            replies: c.replies
                ?.filter((r) => r.id !== replyId)
                .map((r) => (r.replyToId === replyId ? { ...r, replyToId: null } : r)),
            replyCount: c.replyCount - 1,
        }));
        setDeleting(null);
    }

    // The reply box, right under what you're answering
    function renderReplyBox(targetName: string) {
        return (
            <div className="mt-3">
                <CommentForm
                    label={`Write a reply to ${targetName}`}
                    submitLabel="Post reply"
                    autoFocus
                    onSubmit={handleReply}
                    onCancel={() => setReplyingTo(null)}
                />
            </div>
        );
    }

    // One reply. replyingToName is set when the reply can't be indented any further
    // (phonesOnly: only on phones, where we indent one level less)
    function renderReply(reply: CommentReply, after: ReactNode, replyingToName?: string, phonesOnly = false) {
        if (editingReplyId === reply.id) {
            return (
                <li key={reply.id}>
                    <CommentForm
                        label="Edit your reply"
                        submitLabel="Save reply"
                        initialText={reply.text}
                        autoFocus
                        onSubmit={(text) => handleEditReply(reply, text)}
                        onCancel={() => setEditingReplyId(null)}
                    />
                    {after}
                </li>
            );
        }

        return (
            <li key={reply.id}>
                <div className="flex gap-3">
                    <div className="shrink-0" aria-hidden="true">
                        <UserAvatar name={reply.writer.name} image={reply.writer.image} size="xs" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <Meta item={reply} isNew={newIds.has(reply.id)} />
                        {replyingToName && (
                            <p className={`text-xs text-muted-foreground ${phonesOnly ? "sm:hidden" : ""}`}>
                                Replying to {replyingToName}
                            </p>
                        )}
                        <p className="mt-1 leading-relaxed break-words whitespace-pre-wrap">{reply.text}</p>
                        <ReactionBar
                            clubId={clubId}
                            bookId={bookId}
                            commentId={reply.id}
                            reactions={reply.reactions}
                            newIds={newIds}
                            onSaved={(reactions) =>
                                onUpdate((c) => ({
                                    ...c,
                                    replies: c.replies?.map((r) => (r.id === reply.id ? { ...r, reactions } : r)),
                                }))
                            }
                        >
                            <button
                                type="button"
                                className={textButton}
                                aria-label={`Reply to ${reply.writer.name}`}
                                aria-expanded={replyingTo === reply.id}
                                onClick={() => setReplyingTo(reply.id)}
                            >
                                Reply
                            </button>
                            {reply.isYours && (
                                <button
                                    type="button"
                                    className={textButton}
                                    aria-label="Edit your reply"
                                    onClick={() => setEditingReplyId(reply.id)}
                                >
                                    Edit
                                </button>
                            )}
                            {reply.canDelete && (
                                <button
                                    type="button"
                                    className={textButton}
                                    aria-label={reply.isYours ? "Delete your reply" : `Delete ${reply.writer.name}'s reply`}
                                    onClick={() => setDeleting({ kind: "reply", reply })}
                                >
                                    Delete
                                </button>
                            )}
                        </ReactionBar>
                        {replyingTo === reply.id && renderReplyBox(reply.writer.name)}
                    </div>
                </div>
                {after}
            </li>
        );
    }

    // The name of the person a reply answers
    function getReplyToName(reply: CommentReply) {
        return (reply.replyToId && byId.get(reply.replyToId)?.writer.name) || name;
    }

    // The replies 2 levels down. On wide screens they're indented once more, on phones they're not.
    // Deeper answers can't be indented any further, so they come right after, at the same level,
    // starting with "Replying to [name]"
    function renderSecondLevel(parent: CommentReply) {
        const items = (answers.get(parent.id) ?? [])
            .filter((reply) => shownIds.has(reply.id))
            .flatMap((reply) => [
                renderReply(reply, null, parent.writer.name, true),
                ...getShownOrder(answers, reply.id)
                    .filter((deeper) => shownIds.has(deeper.id))
                    .map((deeper) => renderReply(deeper, null, getReplyToName(deeper))),
            ]);

        if (items.length === 0) return null;
        return (
            <ul className="mt-5 flex flex-col gap-5 sm:border-l sm:border-border sm:pl-4" aria-label={`Answers to ${parent.writer.name}`}>
                {items}
            </ul>
        );
    }

    function renderReplies() {
        const firstLevel = (answers.get(TOP) ?? []).filter((reply) => shownIds.has(reply.id));
        if (firstLevel.length === 0 && replyingTo !== TOP) return null;

        return (
            <>
                {/* The thin line shows which replies belong together */}
                <ul className="mt-5 flex flex-col gap-5 border-l border-border pl-4" aria-label={`Replies to ${name}`}>
                    {firstLevel.map((reply) => renderReply(reply, renderSecondLevel(reply)))}
                    {replyingTo === TOP && <li>{renderReplyBox(name)}</li>}
                </ul>
                {hiddenCount > 0 && (
                    <button type="button" className={`${textButton} mt-2 ml-2`} onClick={() => setShowAll(true)}>
                        Show {hiddenCount} more {hiddenCount === 1 ? "reply" : "replies"}
                        {hiddenNewCount > 0 && ` · ${hiddenNewCount} new`}
                    </button>
                )}
            </>
        );
    }

    function renderHidden() {
        // "Sam wrote about page 112.": the place in your own unit, without its own "About"
        const shownPlace = getShownPlace(comment.place, comment.readerPlace);
        const where = shownPlace
            ? shownPlace.text.replace(/^About /, "").replace(/^./, (letter) => letter.toLowerCase())
            : "a later part";
        const replyText = comment.replyCount === 1 ? "1 reply" : `${comment.replyCount} replies`;

        return (
            <div className="rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
                <p className="flex gap-2">
                    <EyeOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                        {name} wrote about {where}.{" "}
                        {notStarted ? "It opens when you start reading and get there." : "It opens when you get there."}
                        {newIds.has(comment.id) && <NewPill />}
                    </span>
                </p>
                {/* Only the number. Never who wrote the replies or what they say */}
                {comment.replyCount > 0 && <p className="mt-1 pl-6 text-xs text-muted-foreground">{replyText}</p>}

                <div className="mt-3 pl-6">
                    {askSpoiler ? (
                        <div role="group" aria-label="Show this comment?">
                            <p className="mb-2 text-sm font-medium">This can spoil the book for you.</p>
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    size="lg"
                                    variant="outline"
                                    className="border-foreground/25 bg-card hover:bg-background dark:border-foreground/30 dark:bg-card dark:hover:bg-background"
                                    autoFocus
                                    onClick={handleReveal}
                                >
                                    Show it
                                </Button>
                                <Button size="lg" variant="ghost" onClick={() => setAskSpoiler(false)}>
                                    Cancel
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <Button
                            size="lg"
                            variant="outline"
                            // A clear border and the card colour, so it looks like a button on the grey box,
                            // also in dark mode
                            className="border-foreground/25 bg-card hover:bg-background dark:border-foreground/30 dark:bg-card dark:hover:bg-background"
                            aria-label={`Show ${name}'s comment anyway`}
                            onClick={() => setAskSpoiler(true)}
                        >
                            Show anyway
                        </Button>
                    )}
                    {revealError && <p className="mt-2 text-sm text-destructive">{revealError}</p>}
                </div>
            </div>
        );
    }

    function renderOpen() {
        return (
            <>
                <Meta
                    item={comment}
                    place={comment.place}
                    readerPlace={comment.readerPlace}
                    isNew={newIds.has(comment.id)}
                />
                <p className="mt-1 leading-relaxed break-words whitespace-pre-wrap">{comment.text}</p>
                <ReactionBar
                    clubId={clubId}
                    bookId={bookId}
                    commentId={comment.id}
                    reactions={comment.reactions}
                    newIds={newIds}
                    onSaved={(reactions) => onUpdate((c) => ({ ...c, reactions }))}
                >
                    <button
                        type="button"
                        className={textButton}
                        aria-label={`Reply to ${name}`}
                        aria-expanded={replyingTo === TOP}
                        onClick={() => setReplyingTo(TOP)}
                    >
                        Reply
                    </button>
                    {comment.isYours && (
                        <button
                            type="button"
                            className={textButton}
                            aria-label="Edit your comment"
                            onClick={() => setIsEditing(true)}
                        >
                            Edit
                        </button>
                    )}
                    {comment.canDelete && (
                        <button
                            type="button"
                            className={textButton}
                            aria-label={comment.isYours ? "Delete your comment" : `Delete ${name}'s comment`}
                            onClick={() => setDeleting({ kind: "comment" })}
                        >
                            Delete
                        </button>
                    )}
                </ReactionBar>
                {renderReplies()}
            </>
        );
    }

    function getDeleteText() {
        if (deleting?.kind === "reply") {
            const hasAnswers = (answers.get(deleting.reply.id) ?? []).length > 0;
            return hasAnswers
                ? "This reply will be deleted for everyone in the club. The answers to it stay."
                : "This reply will be deleted for everyone in the club.";
        }
        if (comment.replyCount === 0) return "This comment will be deleted for everyone in the club.";
        const replyText = comment.replyCount === 1 ? "its reply" : `its ${comment.replyCount} replies`;
        return `This comment and ${replyText} will be deleted for everyone in the club.`;
    }

    return (
        // The id lets the discussion scroll to a comment you just posted
        <li
            id={`comment-${comment.id}`}
            // The highlight is a soft background, with a ring of the same colour so it reaches a
            // bit past the text on both sides without moving anything
            className={`border-t border-border py-6 transition-[background-color,box-shadow] duration-700 motion-reduce:transition-none ${
                isHighlighted ? "bg-primary/10 ring-[12px] ring-primary/10" : ""
            }`}
        >
            {isEditing ? (
                <>
                    {/* The same box as writing, in the same place */}
                    <CommentForm
                        label="Edit your comment"
                        submitLabel="Save comment"
                        initialText={comment.text}
                        initialPlace={comment.place}
                        getStartPlace={getStartPlace}
                        knownChapters={knownChapters}
                        autoFocus
                        onSubmit={handleEdit}
                        onCancel={() => setIsEditing(false)}
                    />
                    {/* The replies stay where they are. ml-10 is the picture's width and the gap */}
                    <div className="ml-10">{renderReplies()}</div>
                </>
            ) : (
                <div className="flex gap-3">
                    <div className="shrink-0" aria-hidden="true">
                        <UserAvatar name={name} image={comment.writer.image} size="xs" />
                    </div>
                    <div className="min-w-0 flex-1">{comment.isHidden ? renderHidden() : renderOpen()}</div>
                </div>
            )}

            {deleting && (
                <ConfirmModal
                    title={deleting.kind === "reply" ? "Delete this reply?" : "Delete this comment?"}
                    description={getDeleteText()}
                    confirmLabel="Delete"
                    onConfirm={handleDelete}
                    onClose={() => setDeleting(null)}
                />
            )}
        </li>
    );
}

export default CommentItem;
