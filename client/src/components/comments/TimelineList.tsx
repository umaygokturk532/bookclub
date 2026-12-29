import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { EyeOff } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import { getPlaceText } from "@/lib/comments";
import type { BookComment } from "@/types/comment";

// Space between the list and the edge of the screen
const SCREEN_MARGIN = 8;

// The first line of a comment's text
function firstLine(text?: string) {
    return text?.split("\n").find((line) => line.trim()) ?? "";
}

interface TimelineListProps {
    comments: BookComment[];
    // Comments ahead of you: never their text
    ahead: boolean;
    // Comments you opened with "Show anyway"
    revealed: Record<string, BookComment>;
    // The timeline, and where the mark is on it in pixels
    containerRef: RefObject<HTMLDivElement | null>;
    x: number;
    // The mark's own button: a click on it is left to the button, so it can close the list
    markSelector: string;
    onPick: (commentId: string) => void;
    // focusMark: put the focus back on the mark (after Escape or a click on empty space)
    onClose: (focusMark: boolean) => void;
}

// The small list that opens by a mark on the timeline
function TimelineList({ comments, ahead, revealed, containerRef, x, markSelector, onPick, onClose }: TimelineListProps) {
    const listRef = useRef<HTMLDivElement>(null);
    const title = `${comments.length} ${comments.length === 1 ? "comment" : "comments"} ${ahead ? "ahead" : "here"}`;

    // It stays completely on the screen: it's moved left or right until it fits
    useLayoutEffect(() => {
        const list = listRef.current!;
        const container = containerRef.current!.getBoundingClientRect();
        const screenWidth = document.documentElement.clientWidth;
        const left = Math.min(
            Math.max(x - list.offsetWidth / 2, SCREEN_MARGIN - container.left),
            screenWidth - SCREEN_MARGIN - list.offsetWidth - container.left
        );
        list.style.left = `${left}px`;
    }, [x, containerRef]);

    // The first row gets the focus when the list opens
    useEffect(() => {
        listRef.current?.querySelector("button")?.focus();
    }, []);

    // A click outside closes the list. The focus goes back to the mark, unless you clicked on
    // something that takes it
    useEffect(() => {
        function handlePointerDown(e: PointerEvent) {
            const target = e.target as HTMLElement;
            if (listRef.current?.contains(target) || target.closest(markSelector)) return;
            onClose(false);
            requestAnimationFrame(() => {
                if (document.activeElement === document.body) {
                    containerRef.current?.querySelector<HTMLButtonElement>(markSelector)?.focus();
                }
            });
        }
        document.addEventListener("pointerdown", handlePointerDown);
        return () => document.removeEventListener("pointerdown", handlePointerDown);
    }, [markSelector, containerRef, onClose]);

    function renderRow(comment: BookComment) {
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
                    onClick={() => onPick(comment.id)}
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

    return (
        <div
            ref={listRef}
            role="dialog"
            aria-label={title}
            className="absolute top-full z-30 mt-2 w-[min(300px,calc(100vw-16px))] rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-lg"
            onKeyDown={(e) => {
                if (e.key === "Escape") {
                    e.stopPropagation();
                    onClose(true);
                }
            }}
        >
            <h3 className="px-2 pt-1 pb-1.5 text-sm font-semibold">{title}</h3>
            <ul className="max-h-72 overflow-y-auto">{comments.map(renderRow)}</ul>
        </div>
    );
}

export default TimelineList;
