import type { ReactionEmoji } from "@/types/comment";

// The five emoji, always in this order, with the names screen readers say
export const EMOJI: { emoji: ReactionEmoji; glyph: string; name: string }[] = [
    { emoji: "HEART", glyph: "❤️", name: "Heart" },
    { emoji: "LAUGH", glyph: "😂", name: "Laugh" },
    { emoji: "WOW", glyph: "😮", name: "Wow" },
    { emoji: "SAD", glyph: "😢", name: "Sad" },
    { emoji: "THINK", glyph: "🤔", name: "Thinking" },
];

// How the discussion remembers a new reaction: one emoji on one comment
export function reactionKey(commentId: string, emoji: ReactionEmoji) {
    return `${commentId}:${emoji}`;
}

// ["HEART", "LAUGH"] becomes "❤️ 😂". Unknown names from a newer server are skipped
export function toGlyphs(emoji: ReactionEmoji[]) {
    return EMOJI.filter((e) => emoji.includes(e.emoji))
        .map((e) => e.glyph)
        .join(" ");
}
