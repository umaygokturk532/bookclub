import { useState } from "react";
import { EyeOff } from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import UserAvatar from "@/components/UserAvatar";
import CommentForm, { type StartPlace } from "@/components/comments/CommentForm";
import { Button } from "@/components/ui/button";
import { deleteComment, describePlace, editComment, formatTimeAgo, getComment, postComment } from "@/lib/comments";
import type { ProgressUnit } from "@/types/book";
import type { BookComment, CommentPlace, CommentReply } from "@/types/comment";

// Small, quiet text buttons under a comment
const textButton =
    "cursor-pointer rounded px-1 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring";

// "Page 144" or "The end", with a capital letter for the small line
function capitalize(text: string) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

interface MetaProps {
    item: CommentReply | BookComment;
    place?: CommentPlace | null;
}

// "Sam  Page 144 · 2 hours ago · edited"
function Meta({ item, place }: MetaProps) {
    const parts = [
        place ? capitalize(describePlace(place)) : null,
        formatTimeAgo(item.createdAt),
        item.editedAt ? "edited" : null,
    ].filter(Boolean);

    return (
        <p className="text-sm">
            <span className="font-medium">{item.writer.name}</span>
            {item.isYours && <span className="text-muted-foreground"> (you)</span>}{" "}
            <span className="text-xs text-muted-foreground">
                <time dateTime={item.createdAt}>{parts.join(" · ")}</time>
            </span>
        </p>
    );
}

// What we're about to delete: the comment itself, or one of its replies
type DeleteTarget = { kind: "comment" } | { kind: "reply"; reply: CommentReply };

interface CommentItemProps {
    comment: BookComment;
    clubId: string;
    bookId: string;
    // True if you don't have the book on your shelves, or it's on To be read
    notStarted: boolean;
    getStartPlace: (unit: ProgressUnit) => StartPlace;
    // After "Show it": the comment with its text, until you leave the page
    onReveal: (comment: BookComment) => void;
    // Changes this comment in the list, for example after a new reply
    onUpdate: (change: (comment: BookComment) => BookComment) => void;
    onRemove: () => void;
}

// One comment in the discussion, with its replies under it
function CommentItem({
    comment,
    clubId,
    bookId,
    notStarted,
    getStartPlace,
    onReveal,
    onUpdate,
    onRemove,
}: CommentItemProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [isReplying, setIsReplying] = useState(false);
    const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
    const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
    const [askSpoiler, setAskSpoiler] = useState(false);
    const [revealError, setRevealError] = useState("");
    const replies = comment.replies ?? [];
    const name = comment.writer.name;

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
        const reply = await postComment(clubId, bookId, { text, parentId: comment.id });
        onUpdate((c) => ({
            ...c,
            replies: [...(c.replies ?? []), { ...reply, text: reply.text ?? text }],
            replyCount: c.replyCount + 1,
        }));
        setIsReplying(false);
    }

    async function handleEditReply(reply: CommentReply, text: string) {
        const saved = await editComment(clubId, bookId, reply.id, { text });
        onUpdate((c) => ({
            ...c,
            replies: c.replies?.map((r) => (r.id === reply.id ? { ...r, ...saved, text: saved.text ?? text } : r)),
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

        const replyId = deleting.reply.id;
        await deleteComment(clubId, bookId, replyId);
        onUpdate((c) => ({
            ...c,
            replies: c.replies?.filter((r) => r.id !== replyId),
            replyCount: c.replyCount - 1,
        }));
        setDeleting(null);
    }

    function renderHidden() {
        const where = comment.place ? describePlace(comment.place) : "a later part";
        const replyText = comment.replyCount === 1 ? "1 reply" : `${comment.replyCount} replies`;

        return (
            <div className="rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
                <p className="flex gap-2">
                    <EyeOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                        {name} wrote about {where}.{" "}
                        {notStarted ? "It opens when you start reading and get there." : "It opens when you get there."}
                    </span>
                </p>
                {comment.replyCount > 0 && <p className="mt-1 pl-6 text-xs text-muted-foreground">{replyText}</p>}

                <div className="mt-3 pl-6">
                    {askSpoiler ? (
                        <div role="group" aria-label="Show this comment?">
                            <p className="mb-2 text-sm font-medium">This can spoil the book for you.</p>
                            <div className="flex flex-wrap gap-2">
                                <Button size="lg" variant="outline" autoFocus onClick={handleReveal}>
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

    function renderReply(reply: CommentReply) {
        if (editingReplyId === reply.id) {
            return (
                <li key={reply.id}>
                    <CommentForm
                        label="Edit your reply"
                        submitLabel="Save"
                        initialText={reply.text}
                        autoFocus
                        onSubmit={(text) => handleEditReply(reply, text)}
                        onCancel={() => setEditingReplyId(null)}
                    />
                </li>
            );
        }

        return (
            <li key={reply.id} className="flex gap-3">
                <div className="shrink-0" aria-hidden="true">
                    <UserAvatar name={reply.writer.name} image={reply.writer.image} size="xs" />
                </div>
                <div className="min-w-0 flex-1">
                    <Meta item={reply} />
                    <p className="mt-1 whitespace-pre-wrap break-words">{reply.text}</p>
                    {(reply.isYours || reply.canDelete) && (
                        <div className="mt-1 -ml-1 flex gap-2">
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
                        </div>
                    )}
                </div>
            </li>
        );
    }

    function renderOpen() {
        return (
            <>
                <Meta item={comment} place={comment.place} />
                <p className="mt-1 whitespace-pre-wrap break-words">{comment.text}</p>
                <div className="mt-1 -ml-1 flex gap-2">
                    <button
                        type="button"
                        className={textButton}
                        aria-label={`Reply to ${name}`}
                        aria-expanded={isReplying}
                        onClick={() => setIsReplying(true)}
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
                </div>

                {(replies.length > 0 || isReplying) && (
                    <ul className="mt-4 flex flex-col gap-4 border-l border-border pl-4" aria-label={`Replies to ${name}`}>
                        {replies.map(renderReply)}
                        {isReplying && (
                            <li>
                                <CommentForm
                                    label={`Write a reply to ${name}`}
                                    submitLabel="Reply"
                                    autoFocus
                                    onSubmit={handleReply}
                                    onCancel={() => setIsReplying(false)}
                                />
                            </li>
                        )}
                    </ul>
                )}
            </>
        );
    }

    function getDeleteText() {
        if (deleting?.kind === "reply") return "This reply will be deleted for everyone in the club.";
        if (comment.replyCount === 0) return "This comment will be deleted for everyone in the club.";
        const replyText = comment.replyCount === 1 ? "its reply" : `its ${comment.replyCount} replies`;
        return `This comment and ${replyText} will be deleted for everyone in the club.`;
    }

    return (
        <li className="flex gap-3 border-t border-border py-5">
            <div className="shrink-0" aria-hidden="true">
                <UserAvatar name={name} image={comment.writer.image} size="xs" />
            </div>
            <div className="min-w-0 flex-1">
                {comment.isHidden ? (
                    renderHidden()
                ) : isEditing ? (
                    // The same box as writing, in the same place
                    <CommentForm
                        label="Edit your comment"
                        submitLabel="Save"
                        initialText={comment.text}
                        initialPlace={comment.place}
                        getStartPlace={getStartPlace}
                        autoFocus
                        onSubmit={handleEdit}
                        onCancel={() => setIsEditing(false)}
                    />
                ) : (
                    renderOpen()
                )}
            </div>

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
