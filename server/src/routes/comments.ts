import { Router, type Request, type Response } from "express";
import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import { getSeenSince } from "../lib/new-comments.js";
import { getReactions, isReactionEmoji, type Reactions } from "../lib/reactions.js";
import { isProgressUnit, MAX_CHAPTERS, MAX_PAGES } from "../lib/shelf-books.js";
import {
    describeForReader,
    getKnownChapters,
    getSortPercent,
    type ReaderCopy,
} from "../lib/places.js";
import { canSeeComment, hasReachedComment } from "../lib/spoilers.js";

const MAX_TEXT_LENGTH = 2000;

// club-books.ts uses this router after its member check, so everyone here is in the club
export const commentsRouter = Router();

// Never send emails to other members
const writer = { select: { id: true, name: true, image: true } } as const;

// A comment with its writer and its replies (oldest first)
const withReplies = {
    user: writer,
    replies: { orderBy: { createdAt: "asc" }, include: { user: writer } },
} satisfies Prisma.CommentInclude;

type CommentWithReplies = Prisma.CommentGetPayload<{ include: typeof withReplies }>;
type Reply = CommentWithReplies["replies"][number];

// What every comment and reply sends, also a hidden one
function toBase(comment: Reply, yourId: string, isOwner: boolean) {
    return {
        id: comment.id,
        writer: comment.user,
        isYours: comment.userId === yourId,
        // The writer, or the club's owner
        canDelete: comment.userId === yourId || isOwner,
        createdAt: comment.createdAt,
        editedAt: comment.editedAt,
    };
}

// The place as it was written, for editing. percent is only for chapters
function toPlace(comment: Reply) {
    if (!comment.placeUnit || comment.placeNumber === null || comment.placeTotal === null) return null;
    return {
        unit: comment.placeUnit,
        number: comment.placeNumber,
        total: comment.placeTotal,
        percent: comment.placePercent,
    };
}

// Your own copy of the book and the known chapters, for showing places in your own unit
async function getReaderContext(userId: string, bookId: string) {
    const copy = await prisma.userBook.findUnique({
        where: { userId_bookId: { userId, bookId } },
        include: { book: { select: { pageCount: true } } },
    });
    const knownOf = await getKnownChapters(bookId);
    return { copy, knownOf };
}

type ReaderContext = Awaited<ReturnType<typeof getReaderContext>>;

// Known chapters for the comment's total, and for the reader's total
function getKnown(comment: Reply, { copy, knownOf }: ReaderContext) {
    return { forComment: knownOf(comment.placeTotal), forReader: knownOf(copy?.totalChapters ?? null) };
}

// The place in the reader's own unit, and an exact percent for sorting. Both null without a place
function getPlaceInfo(comment: Reply, context: ReaderContext) {
    const place = toPlace(comment);
    if (!place) return { readerPlace: null, sortPercent: null, hasReached: true };

    const known = getKnown(comment, context);
    return {
        readerPlace: describeForReader(place, context.copy as ReaderCopy | null, known.forComment, known.forReader),
        sortPercent: getSortPercent(place, known.forComment),
        // For the timeline on your progress bar: behind you (or where you are), or ahead
        hasReached: hasReachedComment(comment, context.copy, known),
    };
}

// The reactions on each comment, from getReactions. A new comment has none yet
type ReactionsOf = (commentId: string) => Reactions;
const noReactions: ReactionsOf = () => [];

// The ids of a comment and its replies, to load their reactions
function getChainIds(comment: CommentWithReplies) {
    return [comment.id, ...comment.replies.map((reply) => reply.id)];
}

// An open comment, with its text, replies and reactions
function toOpenComment(
    comment: CommentWithReplies,
    yourId: string,
    isOwner: boolean,
    reactionsOf: ReactionsOf = noReactions
) {
    return {
        ...toBase(comment, yourId, isOwner),
        place: toPlace(comment),
        isHidden: false,
        text: comment.text,
        reactions: reactionsOf(comment.id),
        replyCount: comment.replies.length,
        // Replies have no place of their own, they follow their parent.
        // replyToId is the reply it answers, or null for the comment at the top
        replies: comment.replies.map((reply) => ({
            ...toBase(reply, yourId, isOwner),
            replyToId: reply.replyToId,
            text: reply.text,
            reactions: reactionsOf(reply.id),
        })),
    };
}

// A hidden comment: never its text, replies or reactions, only who wrote it, where and when
function toHiddenComment(comment: CommentWithReplies, yourId: string, isOwner: boolean) {
    return {
        ...toBase(comment, yourId, isOwner),
        place: toPlace(comment),
        isHidden: true,
        replyCount: comment.replies.length,
    };
}

type Place = {
    unit: "PAGES" | "CHAPTERS" | "PERCENT";
    number: number;
    total: number;
    percent: number | null;
} | null;

// Checks the text. Gives back an error, or the trimmed text
function readText(text: unknown) {
    if (typeof text !== "string" || text.trim() === "") return { error: "Write something first." };
    if (text.trim().length > MAX_TEXT_LENGTH) {
        return { error: `A comment can be up to ${MAX_TEXT_LENGTH.toLocaleString("en")} characters.` };
    }
    return { text: text.trim() };
}

// Checks the place. null or nothing means "no spoilers". Gives back an error, or the place
function readPlace(place: any): { error: string } | { place: Place } {
    if (place == null) return { place: null };

    const { unit, number } = place;
    if (!isProgressUnit(unit)) return { error: "Pick page, chapter or percent." };

    // A percent is always out of 100
    const total = unit === "PERCENT" ? 100 : place.total;
    const word = unit === "PAGES" ? "page" : unit === "CHAPTERS" ? "chapter" : "percent";

    if (unit !== "PERCENT") {
        const max = unit === "PAGES" ? MAX_PAGES : MAX_CHAPTERS;
        if (!Number.isInteger(total) || total < 1 || total > max) {
            return { error: `Type how many ${word}s your book has.` };
        }
    }
    if (!Number.isInteger(number) || number < 0 || number > total) {
        return { error: `Type a ${word} from 0 to ${total}.` };
    }

    // Only for chapters: how far into the book the chapter is. Empty is fine
    let percent: number | null = null;
    if (unit === "CHAPTERS" && place.percent != null && place.percent !== "") {
        percent = place.percent;
        if (!Number.isInteger(percent) || percent! < 0 || percent! > 100) {
            return { error: "Type a percent from 0 to 100, or leave it empty." };
        }
    }

    return { place: { unit, number, total, percent } };
}

// Finds a comment, but only if it belongs to this club and this book
function findComment(id: string, clubId: string, bookId: string) {
    return prisma.comment.findFirst({ where: { id, clubId, bookId }, include: withReplies });
}

// GET /api/clubs/:id/books/:bookId/comments — the discussion, newest first.
// Comments you haven't reached yet are sent without their text
commentsRouter.get("/:id/books/:bookId/comments", async (req, res) => {
    const { id, bookId } = req.params;
    const yourId = req.user!.id;
    const isOwner = res.locals.role === "OWNER";

    const comments = await prisma.comment.findMany({
        where: { clubId: id, bookId, parentId: null },
        orderBy: { createdAt: "desc" },
        include: withReplies,
    });

    // Comments and replies from others after this time are new for you
    const seenSince = await getSeenSince(yourId, id, bookId, res.locals.joinedAt);
    const isNew = (c: Reply) => c.userId !== yourId && c.createdAt > seenSince;

    // Your own copy decides which comments are open, and how places show
    const context = await getReaderContext(yourId, bookId);
    const yourCopy = context.copy;

    // Your own comments and replies. New reactions from others on them count as new
    const yourCommentIds = new Set(
        comments.flatMap((c) => [c, ...c.replies]).filter((c) => c.userId === yourId).map((c) => c.id)
    );

    // Which comments are open for you. Only their reactions are loaded, with one query
    const isOpen = new Map(comments.map((c) => [c.id, canSeeComment(c, yourId, yourCopy, getKnown(c, context))]));
    const reactionsOf = await getReactions(
        comments.filter((c) => isOpen.get(c.id)).flatMap(getChainIds),
        yourId,
        { yourCommentIds, since: seenSince }
    );

    // The times of reactions from others on your own comments, also in hidden chains. They're
    // only used for latestAt, so "seen" covers them. The reactions themselves aren't sent
    const reactionTimes = await prisma.reaction.findMany({
        where: { commentId: { in: [...yourCommentIds] }, userId: { not: yourId } },
        select: { commentId: true, createdAt: true },
    });

    res.json(
        comments.map((comment) => {
            // The newest time in the whole chain, so "seen" also covers replies you can't see
            // and reactions on your own comments in it
            const chainIds = new Set(getChainIds(comment));
            const latestAt = [
                ...[comment, ...comment.replies].map((c) => c.createdAt),
                ...reactionTimes.filter((r) => chainIds.has(r.commentId)).map((r) => r.createdAt),
            ].reduce((latest, time) => (time > latest ? time : latest), comment.createdAt);
            const extra = {
                ...getPlaceInfo(comment, context),
                isNew: isNew(comment),
                latestAt,
                // Only true or false, never who wrote the new replies or what they say
                hasNewReplies: comment.replies.some(isNew),
            };

            if (!isOpen.get(comment.id)) {
                return { ...toHiddenComment(comment, yourId, isOwner), ...extra };
            }
            const open = toOpenComment(comment, yourId, isOwner, reactionsOf);
            return {
                ...open,
                ...extra,
                replies: open.replies.map((reply, i) => ({ ...reply, isNew: isNew(comment.replies[i]) })),
            };
        })
    );
});

// PUT .../comments/seen — you've looked at the discussion up to seenAt: the newest comment or
// reply your browser loaded. So a comment that arrives while you're reading still counts as new
commentsRouter.put("/:id/books/:bookId/comments/seen", async (req, res) => {
    const { id, bookId } = req.params;
    const userId = req.user!.id;
    const seenAt = new Date(req.body?.seenAt);

    if (typeof req.body?.seenAt !== "string" || Number.isNaN(seenAt.getTime())) {
        res.status(400).json({ error: "Send the time of the newest comment you saw." });
        return;
    }

    const clubBook = await prisma.clubBook.findUnique({
        where: { clubId_bookId: { clubId: id, bookId } },
    });
    if (!clubBook) {
        res.status(404).json({ error: "Your club doesn't have this book." });
        return;
    }

    // Never a time in the future
    const now = new Date();
    const lastSeenAt = seenAt > now ? now : seenAt;

    // Never back to an earlier time, for example from an old tab
    const visit = await prisma.discussionVisit.findUnique({
        where: { userId_clubId_bookId: { userId, clubId: id, bookId } },
    });
    if (!visit || visit.lastSeenAt < lastSeenAt) {
        await prisma.discussionVisit.upsert({
            where: { userId_clubId_bookId: { userId, clubId: id, bookId } },
            create: { userId, clubId: id, bookId, lastSeenAt },
            update: { lastSeenAt },
        });
    }

    res.status(204).end();
});

// GET .../comments/:commentId — one comment with its text and replies, for "Show anyway"
commentsRouter.get("/:id/books/:bookId/comments/:commentId", async (req, res) => {
    const { id, bookId, commentId } = req.params;
    const comment = await findComment(commentId, id, bookId);

    // Replies aren't shown on their own, only with their comment
    if (!comment || comment.parentId) {
        res.status(404).json({ error: "We couldn't find this comment." });
        return;
    }

    // You chose to see it, so its reactions come too
    const reactionsOf = await getReactions(getChainIds(comment), req.user!.id);
    const context = await getReaderContext(req.user!.id, bookId);
    res.json({
        ...toOpenComment(comment, req.user!.id, res.locals.role === "OWNER", reactionsOf),
        ...getPlaceInfo(comment, context),
    });
});

// POST .../comments — write a comment, or a reply with parentId (always the comment at the top).
// A reply can also answer another reply with replyToId. Older clients don't send it
commentsRouter.post("/:id/books/:bookId/comments", async (req, res) => {
    const { id, bookId } = req.params;
    const { parentId, replyToId } = req.body ?? {};

    const textResult = readText(req.body?.text);
    if ("error" in textResult) {
        res.status(400).json({ error: textResult.error });
        return;
    }

    const clubBook = await prisma.clubBook.findUnique({
        where: { clubId_bookId: { clubId: id, bookId } },
    });
    if (!clubBook) {
        res.status(404).json({ error: "Your club doesn't have this book." });
        return;
    }

    let place: Place = null;

    if (parentId != null) {
        // A reply: its parent must be a comment (not a reply) in this club and book
        const parent =
            typeof parentId === "string"
                ? await prisma.comment.findFirst({ where: { id: parentId, clubId: id, bookId } })
                : null;
        if (!parent) {
            res.status(404).json({ error: "We couldn't find the comment you're replying to." });
            return;
        }
        // parentId is always the comment at the top, so the spoiler rule covers the whole chain
        if (parent.parentId) {
            res.status(400).json({ error: "We couldn't find the comment you're replying to." });
            return;
        }

        // The reply you answer must be under the same comment, in this club and book
        if (replyToId != null) {
            const replyTo =
                typeof replyToId === "string"
                    ? await prisma.comment.findFirst({
                          where: { id: replyToId, clubId: id, bookId, parentId: parent.id },
                      })
                    : null;
            if (!replyTo) {
                res.status(404).json({ error: "We couldn't find the reply you're answering." });
                return;
            }
        }
    } else {
        const placeResult = readPlace(req.body?.place);
        if ("error" in placeResult) {
            res.status(400).json({ error: placeResult.error });
            return;
        }
        place = placeResult.place;
    }

    const created = await prisma.comment.create({
        data: {
            text: textResult.text,
            clubId: id,
            bookId,
            userId: req.user!.id,
            parentId: parentId ?? null,
            // Only for replies. Ignored for a comment at the top
            replyToId: parentId != null ? (replyToId ?? null) : null,
            placeUnit: place?.unit ?? null,
            placeNumber: place?.number ?? null,
            placeTotal: place?.total ?? null,
            placePercent: place?.percent ?? null,
        },
        include: withReplies,
    });

    res.status(201).json({
        ...toOpenComment(created, req.user!.id, res.locals.role === "OWNER"),
        ...getPlaceInfo(created, await getReaderContext(req.user!.id, bookId)),
        replyToId: created.replyToId,
    });
});

// PATCH .../comments/:commentId — change your own comment's text, and a comment's place
commentsRouter.patch("/:id/books/:bookId/comments/:commentId", async (req, res) => {
    const { id, bookId, commentId } = req.params;
    const comment = await findComment(commentId, id, bookId);

    if (!comment) {
        res.status(404).json({ error: "We couldn't find this comment." });
        return;
    }
    if (comment.userId !== req.user!.id) {
        res.status(403).json({ error: "You can only edit your own comments." });
        return;
    }

    const textResult = readText(req.body?.text);
    if ("error" in textResult) {
        res.status(400).json({ error: textResult.error });
        return;
    }

    const data: Prisma.CommentUpdateInput = { text: textResult.text, editedAt: new Date() };

    // Replies follow their parent, so only a comment has its own place
    if (!comment.parentId) {
        const placeResult = readPlace(req.body?.place);
        if ("error" in placeResult) {
            res.status(400).json({ error: placeResult.error });
            return;
        }
        const { place } = placeResult;
        data.placeUnit = place?.unit ?? null;
        data.placeNumber = place?.number ?? null;
        data.placeTotal = place?.total ?? null;
        data.placePercent = place?.percent ?? null;
    }

    const saved = await prisma.comment.update({
        where: { id: comment.id },
        data,
        include: withReplies,
    });

    // Editing keeps the reactions on the comment and its replies
    const reactionsOf = await getReactions(getChainIds(saved), req.user!.id);
    res.json({
        ...toOpenComment(saved, req.user!.id, res.locals.role === "OWNER", reactionsOf),
        ...getPlaceInfo(saved, await getReaderContext(req.user!.id, bookId)),
        replyToId: saved.replyToId,
    });
});

// DELETE .../comments/:commentId — the writer or the club's owner. Its replies go too
commentsRouter.delete("/:id/books/:bookId/comments/:commentId", async (req, res) => {
    const { id, bookId, commentId } = req.params;
    const comment = await findComment(commentId, id, bookId);

    if (!comment) {
        res.status(404).json({ error: "We couldn't find this comment." });
        return;
    }
    if (comment.userId !== req.user!.id && res.locals.role !== "OWNER") {
        res.status(403).json({ error: "You can only delete your own comments." });
        return;
    }

    // Deleting a comment deletes its replies (onDelete: Cascade). Deleting a reply keeps the
    // answers to it: they move up to the comment at the top (onDelete: SetNull)
    await prisma.comment.delete({ where: { id: comment.id } });
    res.status(204).end();
});

// PUT and DELETE .../comments/:commentId/reactions/:emoji — add or remove your own reaction.
// Doing the same thing twice is fine. Sends back the comment's reactions as they are now
async function setReaction(req: Request, res: Response, add: boolean) {
    const { id, bookId, commentId, emoji } = req.params as Record<string, string>;
    const userId = req.user!.id;

    if (!isReactionEmoji(emoji)) {
        res.status(400).json({ error: "Pick one of the five emoji." });
        return;
    }

    const clubBook = await prisma.clubBook.findUnique({
        where: { clubId_bookId: { clubId: id, bookId } },
    });
    if (!clubBook) {
        res.status(404).json({ error: "Your club doesn't have this book." });
        return;
    }

    // The comment must belong to this club and this book
    const comment = await prisma.comment.findFirst({ where: { id: commentId, clubId: id, bookId } });
    if (!comment) {
        res.status(404).json({ error: "We couldn't find this comment." });
        return;
    }

    if (add) {
        // skipDuplicates: adding it twice changes nothing
        await prisma.reaction.createMany({
            data: { commentId, userId, emoji },
            skipDuplicates: true,
        });
    } else {
        // deleteMany: removing one that isn't there changes nothing
        await prisma.reaction.deleteMany({ where: { commentId, userId, emoji } });
    }

    const reactionsOf = await getReactions([commentId], userId);
    res.json({ reactions: reactionsOf(commentId) });
}

commentsRouter.put("/:id/books/:bookId/comments/:commentId/reactions/:emoji", (req, res) =>
    setReaction(req, res, true)
);
commentsRouter.delete("/:id/books/:bookId/comments/:commentId/reactions/:emoji", (req, res) =>
    setReaction(req, res, false)
);
