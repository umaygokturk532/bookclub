import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EyeOff, MessageCircle } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import { getPlaceText } from "@/lib/comments";
import { EMOJI, reactionKey } from "@/lib/reactions";
import type { BookComment } from "@/types/comment";
import "./progress-timeline.css";

// Room above the bar for the bubbles and their stems
const BUBBLE_ROOM = 36;
// Bubbles closer than this (center to center, in pixels) would touch, so they become one
const BUBBLE_GAP = 30;
// Lines closer than this would touch
const LINE_GAP = 8;
// The clickable area of a mark is at most this wide, and never covers the next mark
const MAX_HIT = 44;
// Space between the list and the edge of the screen
const SCREEN_MARGIN = 8;

// One mark on the bar: one comment, or a group of comments close together.
// ahead: a bubble above the bar. Behind you (or where you are): a line on the bar
interface Mark {
    key: string;
    ahead: boolean;
    // Where it is, from 0 to 100
    percent: number;
    comments: BookComment[];
    isNew: boolean;
}

// Something new for you in this comment: the comment, a reply, or a reaction on your comment
function hasSomethingNew(comment: BookComment, newIds: Set<string>) {
    const items = [comment, ...(comment.replies ?? [])];
    return items.some(
        (item) => newIds.has(item.id) || EMOJI.some(({ emoji }) => newIds.has(reactionKey(item.id, emoji)))
    );
}

// Puts comments that would touch into one mark. Ahead and behind are never mixed
function groupMarks(items: { comment: BookComment; percent: number }[], ahead: boolean, width: number, newIds: Set<string>) {
    const gap = ahead ? BUBBLE_GAP : LINE_GAP;
    const sorted = [...items].sort((a, b) => a.percent - b.percent);
    const groups: { comment: BookComment; percent: number }[][] = [];

    for (const item of sorted) {
        const last = groups.at(-1);
        const lastPercent = last?.at(-1)?.percent;
        if (last && lastPercent !== undefined && ((item.percent - lastPercent) / 100) * width < gap) {
            last.push(item);
        } else {
            groups.push([item]);
        }
    }

    return groups.map((group): Mark => ({
        key: `${ahead ? "ahead" : "here"}-${group[0].comment.id}`,
        ahead,
        // In the middle of its comments
        percent: group.reduce((sum, item) => sum + item.percent, 0) / group.length,
        comments: group.map((item) => item.comment),
        isNew: group.some((item) => hasSomethingNew(item.comment, newIds)),
    }));
}

// "page 246" from "About page 246", for "3 comments ahead, around page 246"
function placeForName(comment: BookComment) {
    return getPlaceText(comment.place, comment.readerPlace)
        .replace(/^About /, "")
        .replace(/^./, (letter) => letter.toLowerCase());
}

// The name screen readers hear, like "3 comments ahead, around page 246"
function getMarkName(mark: Mark) {
    const isNew = mark.isNew ? ", new" : "";
    if (mark.comments.length === 1) {
        const [comment] = mark.comments;
        const ahead = mark.ahead ? ", ahead of you" : "";
        return `1 comment from ${comment.writer.name}, ${placeForName(comment)}${ahead}${isNew}`;
    }
    const middle = mark.comments[Math.floor(mark.comments.length / 2)];
    return `${mark.comments.length} comments ${mark.ahead ? "ahead" : "here"}, around ${placeForName(middle)}${isNew}`;
}

// The first line of a comment's text
function firstLine(text?: string) {
    return text?.split("\n").find((line) => line.trim()) ?? "";
}

interface ProgressTimelineProps {
    // How far the filled part goes, from 0 to 100
    percent: number;
    finished: boolean;
    // The comments from useDiscussion, the same ones the discussion shows
    comments: BookComment[];
    newIds: Set<string>;
    // Comments you opened with "Show anyway"
    revealed: Record<string, BookComment>;
    // Scrolls to a comment in the discussion and highlights it
    onJump: (commentId: string) => void;
}

// The progress bar on a club's book page, with the comments on it like a timeline
function ProgressTimeline({ percent, finished, comments, newIds, revealed, onJump }: ProgressTimelineProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    // The bar's real width in pixels, to know which marks would touch. 0 until it's measured
    const [width, setWidth] = useState(0);
    // The mark whose list is open. Only one at a time
    const [openKey, setOpenKey] = useState<string | null>(null);
    // The list that already got the focus
    const focusedFor = useRef<string | null>(null);

    // Measure the bar, and again when the window changes size
    useEffect(() => {
        const container = containerRef.current!;
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(container);
        return () => observer.disconnect();
    }, []);

    // Every comment with a place. A reached comment is never drawn after the end of the filled
    // part, and one ahead never inside it, because chapters have different lengths
    const placed = comments
        .filter((c) => c.place && c.sortPercent != null && c.hasReached !== undefined)
        .map((comment) => {
            const reached = finished || comment.hasReached!;
            const exact = Math.min(100, Math.max(0, comment.sortPercent!));
            return { comment, reached, percent: reached ? Math.min(exact, percent) : Math.max(exact, percent) };
        });

    const lines = groupMarks(placed.filter((p) => p.reached), false, width, newIds);
    const bubbles = groupMarks(placed.filter((p) => !p.reached), true, width, newIds);
    // Left to right, so the keyboard goes through them in that order
    const marks = [...lines, ...bubbles].sort((a, b) => a.percent - b.percent);

    // When you pass a bubble, it pops and its line appears. We remember the bubbles from the
    // last time, and when the comments ahead change, the ones you passed get the animation
    const aheadKey = bubbles.flatMap((b) => b.comments.map((c) => c.id)).sort().join(",");
    const [memory, setMemory] = useState({ aheadKey, bubbles, popped: [] as Mark[], round: 0 });
    if (memory.aheadKey !== aheadKey) {
        const reachedIds = new Set(placed.filter((p) => p.reached).map((p) => p.comment.id));
        const popped = memory.bubbles.filter((b) => b.comments.some((c) => reachedIds.has(c.id)));
        setMemory({ aheadKey, bubbles, popped, round: memory.round + 1 });
    }
    const poppedIds = new Set(memory.popped.flatMap((b) => b.comments.map((c) => c.id)));

    const toX = (p: number) => (p / 100) * width;
    const openMark = marks.find((m) => m.key === openKey) ?? null;

    // The clickable area: as wide as possible without covering the next mark in the same row
    function getHitArea(mark: Mark) {
        const row = mark.ahead ? bubbles : lines;
        const index = row.indexOf(mark);
        const x = toX(mark.percent);
        const left = index > 0 ? (toX(row[index - 1].percent) + x) / 2 : -Infinity;
        const right = index < row.length - 1 ? (toX(row[index + 1].percent) + x) / 2 : Infinity;
        const start = Math.max(x - MAX_HIT / 2, left, -16);
        const end = Math.min(x + MAX_HIT / 2, right, width + 16);
        return { left: start, width: end - start, x: x - start };
    }

    function focusMark(key: string) {
        containerRef.current?.querySelector<HTMLButtonElement>(`[data-mark="${key}"]`)?.focus();
    }

    function closeList() {
        if (openKey) focusMark(openKey);
        setOpenKey(null);
    }

    // The list stays completely on the screen: it's moved left or right until it fits
    useLayoutEffect(() => {
        if (!openMark) {
            // Closed: the next list that opens gets the focus again
            focusedFor.current = null;
            return;
        }
        const popover = popoverRef.current!;
        const container = containerRef.current!.getBoundingClientRect();
        const screenWidth = document.documentElement.clientWidth;
        const wanted = toX(openMark.percent) - popover.offsetWidth / 2;
        const left = Math.min(
            Math.max(wanted, SCREEN_MARGIN - container.left),
            screenWidth - SCREEN_MARGIN - popover.offsetWidth - container.left
        );
        popover.style.left = `${left}px`;
        // Focus the first row only when the list opens, not when the window changes size
        if (focusedFor.current !== openKey) {
            focusedFor.current = openKey;
            popover.querySelector("button")?.focus();
        }
        // Only when another list opens or the bar changes size
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openKey, width]);

    // A click outside closes the list. A click on its own mark is left to the mark's button
    useEffect(() => {
        if (!openKey) return;
        function handlePointerDown(e: PointerEvent) {
            const target = e.target as HTMLElement;
            if (popoverRef.current?.contains(target) || target.closest(`[data-mark="${openKey}"]`)) return;
            setOpenKey(null);
            requestAnimationFrame(() => {
                if (document.activeElement === document.body) focusMark(openKey!);
            });
        }
        document.addEventListener("pointerdown", handlePointerDown);
        return () => document.removeEventListener("pointerdown", handlePointerDown);
    }, [openKey]);

    function renderRow(comment: BookComment, ahead: boolean) {
        // Ahead: never the text, unless you opened it with "Show anyway", or it's your own
        const text = ahead
            ? comment.isYours
                ? firstLine(comment.text)
                : firstLine(revealed[comment.id]?.text)
            : comment.isHidden
              ? ""
              : firstLine(comment.text);
        const replies = comment.replyCount === 1 ? "1 reply" : `${comment.replyCount} replies`;

        return (
            <li key={comment.id}>
                <button
                    type="button"
                    onClick={() => {
                        setOpenKey(null);
                        onJump(comment.id);
                    }}
                    className="flex w-full cursor-pointer gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
                >
                    <span className="shrink-0 pt-0.5" aria-hidden="true">
                        {ahead && !text ? (
                            <EyeOff className="m-1 h-4 w-4 text-muted-foreground" />
                        ) : (
                            <UserAvatar name={comment.writer.name} image={comment.writer.image} size="xs" />
                        )}
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block text-sm">
                            <span className="font-medium">{comment.writer.name}</span>{" "}
                            <span className="text-xs text-muted-foreground">
                                {getPlaceText(comment.place, comment.readerPlace)}
                                {/* Only the number, never who replied */}
                                {ahead && comment.replyCount > 0 && ` · ${replies}`}
                            </span>
                        </span>
                        {text && <span className="block truncate text-sm text-muted-foreground">{text}</span>}
                    </span>
                </button>
            </li>
        );
    }

    const fill = finished ? 100 : percent;

    return (
        <div
            ref={containerRef}
            className="relative min-w-0 flex-1"
            // Room for the bubbles only when there are bubbles
            style={{ paddingTop: bubbles.length > 0 ? BUBBLE_ROOM : 0 }}
        >
            {/* The bar sits in the middle of a 20px band, the height of the text next to it */}
            <div className="relative h-5" aria-hidden="true">
                <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-secondary">
                    <div
                        className="h-full rounded-full bg-primary transition-[width] duration-500"
                        style={{ width: `${fill}%` }}
                    />
                </div>
            </div>

            {/* Bubbles you just passed, shrinking away. Only for the animation */}
            {width > 0 &&
                memory.popped.map((mark) => (
                    <span
                        key={`${mark.key}-${memory.round}`}
                        className="pointer-events-none absolute top-0 -translate-x-1/2"
                        style={{ left: toX(mark.percent) }}
                        aria-hidden="true"
                    >
                        <span className="timeline-pop flex h-[26px] min-w-[26px] items-center justify-center rounded-full border-2 border-border bg-card px-1.5">
                            <MessageCircle className="h-3.5 w-3.5" />
                        </span>
                    </span>
                ))}

            {/* The marks: real buttons, left to right. Their clickable area is bigger than they look */}
            {width > 0 &&
                marks.map((mark) => {
                    const hit = getHitArea(mark);
                    const count = mark.comments.length;
                    const isOpen = openKey === mark.key;
                    const justAppeared = !mark.ahead && mark.comments.some((c) => poppedIds.has(c.id));

                    return (
                        <button
                            key={mark.key}
                            type="button"
                            data-mark={mark.key}
                            aria-label={getMarkName(mark)}
                            aria-haspopup="dialog"
                            aria-expanded={isOpen}
                            onClick={() => setOpenKey(isOpen ? null : mark.key)}
                            className={`group absolute cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-ring ${
                                mark.ahead ? "top-0 z-20 h-9" : "z-10 h-8"
                            }`}
                            style={{
                                left: hit.left,
                                width: hit.width,
                                // A line's area is centered on the bar
                                top: mark.ahead ? 0 : (bubbles.length > 0 ? BUBBLE_ROOM : 0) - 6,
                            }}
                        >
                            {mark.ahead ? (
                                // A bubble with a tiny stem pointing to its place. It lifts on hover or focus
                                <span
                                    className="absolute top-0 flex -translate-x-1/2 flex-col items-center transition-transform group-hover:-translate-y-0.5 group-focus-visible:-translate-y-0.5 motion-reduce:transition-none"
                                    style={{ left: hit.x }}
                                >
                                    <span
                                        className={`flex h-[26px] min-w-[26px] items-center justify-center rounded-full border-2 bg-card px-1.5 text-xs font-semibold ${
                                            mark.isNew ? "border-primary text-primary" : "border-border text-card-foreground"
                                        }`}
                                    >
                                        {count === 1 ? (
                                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                        ) : count > 9 ? (
                                            "9+"
                                        ) : (
                                            count
                                        )}
                                    </span>
                                    <span className={`h-3 w-0.5 ${mark.isNew ? "bg-primary" : "bg-border"}`} />
                                </span>
                            ) : (
                                // A line on the bar. A group is a bit thicker. The ring keeps it easy to
                                // see on the filled part, in light and dark mode
                                <span
                                    className={`absolute top-2 h-4 -translate-x-1/2 rounded-full ring-2 ring-card ${
                                        count > 1 ? "w-[5px]" : "w-[3px]"
                                    } ${mark.isNew ? "bg-primary" : "bg-foreground"} ${justAppeared ? "timeline-line-in" : ""}`}
                                    style={{ left: hit.x }}
                                />
                            )}
                        </button>
                    );
                })}

            {openMark && (
                <div
                    ref={popoverRef}
                    role="dialog"
                    aria-label={
                        `${openMark.comments.length} ${openMark.comments.length === 1 ? "comment" : "comments"} ` +
                        (openMark.ahead ? "ahead" : "here")
                    }
                    className="absolute top-full z-30 mt-2 w-[min(300px,calc(100vw-16px))] rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-lg"
                    onKeyDown={(e) => {
                        if (e.key === "Escape") {
                            e.stopPropagation();
                            closeList();
                        }
                    }}
                >
                    <h3 className="px-2 pt-1 pb-1.5 text-sm font-semibold">
                        {openMark.comments.length} {openMark.comments.length === 1 ? "comment" : "comments"}{" "}
                        {openMark.ahead ? "ahead" : "here"}
                    </h3>
                    <ul className="max-h-72 overflow-y-auto">
                        {openMark.comments.map((comment) => renderRow(comment, openMark.ahead))}
                    </ul>
                </div>
            )}
        </div>
    );
}

export default ProgressTimeline;
