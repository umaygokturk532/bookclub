import { ReactionEmoji } from "../generated/prisma/enums.js";
import { prisma } from "./prisma.js";

// The order the emoji always show in: ❤️ 😂 😮 😢 🤔
const EMOJI_ORDER = Object.values(ReactionEmoji);

export function isReactionEmoji(value: unknown): value is ReactionEmoji {
    return EMOJI_ORDER.includes(value as ReactionEmoji);
}

export type Reactions = { emoji: ReactionEmoji; count: number; isYours: boolean; names: string[] }[];

// The reactions on many comments and replies at once, with one query.
// Gives back a function: the reactions for one comment, only for emoji that are used.
// Only call it with comments the reader can see, so a hidden comment never sends its reactions
export async function getReactions(commentIds: string[], yourId: string) {
    const rows =
        commentIds.length === 0
            ? []
            : await prisma.reaction.findMany({
                  where: { commentId: { in: commentIds } },
                  orderBy: { createdAt: "asc" },
                  // Only names, never emails
                  select: { commentId: true, emoji: true, userId: true, user: { select: { name: true } } },
              });

    return (commentId: string): Reactions =>
        EMOJI_ORDER.flatMap((emoji) => {
            const people = rows.filter((row) => row.commentId === commentId && row.emoji === emoji);
            if (people.length === 0) return [];
            return [
                {
                    emoji,
                    count: people.length,
                    isYours: people.some((row) => row.userId === yourId),
                    names: people.map((row) => row.user.name),
                },
            ];
        });
}
