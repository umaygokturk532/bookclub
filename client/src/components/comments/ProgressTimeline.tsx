import { useEffect, useRef, useState, type CSSProperties } from "react";
import { MessageCircle } from "lucide-react";
import TimelineBurst from "@/components/comments/TimelineBurst";
import TimelineFlag from "@/components/comments/TimelineFlag";
import TimelineList from "@/components/comments/TimelineList";
import { getPlaceText } from "@/lib/comments";
import { EMOJI, reactionKey } from "@/lib/reactions";
import { BURST_AT_MS, easeInOut, FILL_MS, getPopTimes, POP_MS } from "@/lib/timeline-show";
import type { BookComment } from "@/types/comment";
import "./progress-timeline.css";

// Room above the bar for the bubbles and their stems
const BUBBLE_ROOM = 36;
// Room under the bar for the finish flag (pole and flag: 24px) and its text under it (16px),
// minus the 5px of the band that's already under the bar, plus a small gap
const FLAG_ROOM = 42;
// Bubbles closer than this (center to center, in pixels) would touch, so they become one
const BUBBLE_GAP = 30;
// Lines closer than this would touch
const LINE_GAP = 8;
// The clickable area of a mark is at most this wide, and never covers the next mark
const MAX_HIT = 44;
// After a save, the bar waits this long for the new comments. Then it just moves, without a show
const WAIT_MS = 1500;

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
    // Goes up when you save progress, start or finish the book on this page. Only then is there a show
    showKey: number;
    // True until the comments for your newest progress have loaded
    isWaiting: boolean;
    // After the show, or right away when no bubble pops. The page then opens FinishedModal
    onShowEnd?: () => void;
    // The text next to the bar, like "45%". The timeline puts it there itself
    label: string;
    // The next meeting's reading goal, drawn as a finish flag under the bar. null without one
    goal?: TimelineGoal | null;
}

// The reading goal for the finish flag
export interface TimelineGoal {
    // Its exact percent in the book
    percent: number;
    // You've reached it (the same rule as the meeting's "You're there!")
    reached: boolean;
    // "Page 210 · Sun, 10 Jan"
    text: string;
    // What screen readers hear
    srText: string;
}

// What the bar shows at one moment: how far you are, and the comments
interface Snapshot {
    percent: number;
    finished: boolean;
    comments: BookComment[];
    goal: TimelineGoal | null;
}

// A running show: from what was on the screen to your new progress
interface Show {
    from: Snapshot;
    to: Snapshot;
    // The bubbles you passed, where they were on the screen, and when each one pops (ms)
    pops: { mark: Mark; at: number }[];
    // Comments whose line drops onto the bar, and when their bubble pops
    dropAt: Map<string, number>;
    // Comments that come back as a bubble with a soft pop-in, and when
    popInAt: Map<string, number>;
    // When everything is over
    endAt: number;
    // How many comments you reached, for screen readers
    reachedCount: number;
    // When the filled part reaches the finish flag (ms), or null if it doesn't
    flagAt: number | null;
}

// The progress bar on a club's book page, with the comments on it like a timeline.
// When you save progress, it waits for the new comments, then puts on a show: the filled part
// moves, and every bubble you pass pops the moment the filled part reaches it
function ProgressTimeline({
    percent,
    finished,
    comments,
    newIds,
    revealed,
    onJump,
    showKey,
    isWaiting,
    onShowEnd,
    label,
    goal = null,
}: ProgressTimelineProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const fillRef = useRef<HTMLDivElement>(null);
    // The bar's real width in pixels, to know which marks would touch. 0 until it's measured
    const [width, setWidth] = useState(0);
    // The mark whose list is open. Only one at a time
    const [openKey, setOpenKey] = useState<string | null>(null);
    // After a save: what was on the screen, kept still until the new comments arrive
    const [waitingFrom, setWaitingFrom] = useState<Snapshot | null>(null);
    const [show, setShow] = useState<Show | null>(null);
    // Told to screen readers once after a show: "You reached 2 comments."
    const [status, setStatus] = useState("");

    // Measure the bar, and again when the window changes size
    useEffect(() => {
        const container = containerRef.current!;
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(container);
        return () => observer.disconnect();
    }, []);

    // The props as they were last time. A new showKey means you saved on this page: then we
    // keep showing what was on the screen (or where a running show would end) until the new
    // comments are here
    const current: Snapshot = { percent, finished, comments, goal };
    // The goal as one text, to notice when it changes (the page makes a new object every time)
    const goalKey = goal ? `${goal.percent}|${goal.reached}|${goal.text}` : "";

    const [last, setLast] = useState({ showKey, snapshot: current });
    const lastGoal = last.snapshot.goal;
    const lastGoalKey = lastGoal ? `${lastGoal.percent}|${lastGoal.reached}|${lastGoal.text}` : "";
    if (last.showKey !== showKey) {
        setWaitingFrom(show ? show.to : (waitingFrom ?? last.snapshot));
        setShow(null);
        setLast({ showKey, snapshot: current });
    } else if (
        last.snapshot.percent !== percent ||
        last.snapshot.finished !== finished ||
        last.snapshot.comments !== comments ||
        lastGoalKey !== goalKey
    ) {
        setLast({ showKey, snapshot: current });
    }

    // What's on the screen: the end of the show, the kept snapshot, or simply the props
    const shown = show ? show.to : (waitingFrom ?? current);

    // The marks for one snapshot. A reached comment is never drawn after the end of the filled
    // part, and one ahead never inside it, because chapters have different lengths
    function getMarks({ percent: filled, finished: done, comments: list }: Snapshot) {
        const placed = list
            .filter((c) => c.place && c.sortPercent != null && c.hasReached !== undefined)
            .map((comment) => {
                const reached = done || comment.hasReached!;
                const exact = Math.min(100, Math.max(0, comment.sortPercent!));
                const fill = done ? 100 : filled;
                return { comment, reached, percent: reached ? Math.min(exact, fill) : Math.max(exact, fill) };
            });
        return {
            reachedIds: new Set(placed.filter((p) => p.reached).map((p) => p.comment.id)),
            lines: groupMarks(placed.filter((p) => p.reached), false, width, newIds),
            bubbles: groupMarks(placed.filter((p) => !p.reached), true, width, newIds),
        };
    }

    const { lines, bubbles } = getMarks(shown);
    // Left to right, so the keyboard goes through them in that order
    const marks = [...lines, ...bubbles].sort((a, b) => a.percent - b.percent);
    const isBusy = Boolean(show || waitingFrom);

    // Works out the show: which bubbles you passed, where they were, and when each one pops
    function startShow(from: Snapshot, to: Snapshot) {
        const before = getMarks(from);
        const after = getMarks(to);
        const fromFill = from.finished ? 100 : from.percent;
        const toFill = to.finished ? 100 : to.percent;

        // The bubbles you passed, exactly where they were on the screen
        const passed = before.bubbles.filter((b) => b.comments.some((c) => after.reachedIds.has(c.id)));
        // getPopTimes says when the filled part reaches each bubble. That's when it bursts, so it
        // starts to swell 0.25 seconds earlier, if there's time for it
        const popTimes = getPopTimes(fromFill, toFill, passed.map((b) => b.percent)).map((reachedAt) =>
            Math.max(0, reachedAt - BURST_AT_MS)
        );
        const pops = passed.map((mark, i) => ({ mark, at: popTimes[i] }));

        const dropAt = new Map<string, number>();
        const popInAt = new Map<string, number>();
        for (const { mark, at } of pops) {
            for (const comment of mark.comments) {
                // Passed: its line drops onto the bar. Still ahead (part of a group): it comes
                // back as a smaller bubble right after the burst
                if (after.reachedIds.has(comment.id)) dropAt.set(comment.id, at);
                else popInAt.set(comment.id, at + BURST_AT_MS);
            }
        }

        // Back to an earlier page: lines you're not past any more become bubbles again
        // when the filled part moves back over them, with a soft pop-in
        const backAgain = after.bubbles.filter((b) => b.comments.some((c) => before.reachedIds.has(c.id)));
        const backTimes = getPopTimes(fromFill, toFill, backAgain.map((b) => b.percent));
        backAgain.forEach((mark, i) => mark.comments.forEach((c) => popInAt.set(c.id, backTimes[i])));

        const lastPop = Math.max(0, ...popTimes);
        setOpenKey(null);
        setStatus("");
        setWaitingFrom(null);
        // The finish flag waves the moment the filled part reaches it
        const reachesFlag = to.goal && fromFill < to.goal.percent && (to.finished || toFill >= to.goal.percent);
        const flagAt = reachesFlag ? getPopTimes(fromFill, toFill, [to.goal!.percent])[0] : null;

        setShow({
            from,
            to,
            pops,
            dropAt,
            popInAt,
            // The flag waves for about a second
            endAt: Math.max(FILL_MS, pops.length > 0 ? lastPop + POP_MS : 0, flagAt !== null ? flagAt + 1000 : 0) + 100,
            reachedCount: dropAt.size,
            flagAt,
        });
        // Without bubbles to pop, the page doesn't wait (FinishedModal opens right away)
        if (pops.length === 0) onShowEnd?.();
    }

    // The new comments are here: start the show. If they don't come within 1.5 seconds,
    // or loading fails, the bar just moves without a show
    useEffect(() => {
        if (!waitingFrom) return;

        if (isWaiting) {
            const timer = setTimeout(() => {
                setWaitingFrom(null);
                onShowEnd?.();
            }, WAIT_MS);
            return () => clearTimeout(timer);
        }

        // In the next frame, so it starts from what's on the screen now
        const frame = requestAnimationFrame(() => startShow(waitingFrom, current));
        return () => cancelAnimationFrame(frame);
        // Only when the waiting starts or the comments arrive
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [waitingFrom, isWaiting]);

    // The show itself: the filled part moves with our own easing, so the pops (CSS animations
    // with a delay) happen the moment it reaches each bubble. At the end, everything is normal
    useEffect(() => {
        if (!show) return;
        const fill = fillRef.current!;
        const fromFill = show.from.finished ? 100 : show.from.percent;
        const toFill = show.to.finished ? 100 : show.to.percent;
        const startedAt = performance.now();
        let frame = 0;

        function step(now: number) {
            const t = Math.min(1, (now - startedAt) / FILL_MS);
            fill.style.width = `${fromFill + (toFill - fromFill) * easeInOut(t)}%`;
            if (t < 1) frame = requestAnimationFrame(step);
        }
        frame = requestAnimationFrame(step);

        const timer = setTimeout(() => {
            setShow(null);
            if (show.reachedCount > 0) {
                setStatus(`You reached ${show.reachedCount} ${show.reachedCount === 1 ? "comment" : "comments"}.`);
            }
            if (show.pops.length > 0) onShowEnd?.();
        }, show.endAt);

        return () => {
            cancelAnimationFrame(frame);
            clearTimeout(timer);
        };
        // Only once for each show
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show]);

    const toX = (p: number) => (p / 100) * width;
    const openMark = marks.find((m) => m.key === openKey) ?? null;

    // Closes the list. After Escape the focus goes back to its mark
    function closeList(focusMark: boolean) {
        if (focusMark && openKey) {
            containerRef.current?.querySelector<HTMLButtonElement>(`[data-mark="${openKey}"]`)?.focus();
        }
        setOpenKey(null);
    }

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

    // During a show: the latest moment one of these comments pops (or pops in), or null
    function getDelay(mark: Mark, times?: Map<string, number>) {
        const found = mark.comments.map((c) => times?.get(c.id)).filter((t): t is number => t !== undefined);
        // A line that also has comments you were already past stays where it is
        if (found.length === 0 || (times === show?.dropAt && found.length < mark.comments.length)) return null;
        return Math.max(...found);
    }

    // During a show the filled part starts where it was, and our animation moves it.
    // Otherwise it's simply where you are (with a soft move if the new comments came too late)
    const fill = show ? (show.from.finished ? 100 : show.from.percent) : shown.finished ? 100 : shown.percent;
    // The space above the bar stays while bubbles pop, also the last one, and closes softly after
    const hasRoom = bubbles.length > 0 || (show?.pops.length ?? 0) > 0;

    // The finish flag. A goal you've reached is never drawn after the end of your filled part,
    // and one you haven't reached never inside it
    const flagGoal = shown.goal;
    const shownFill = shown.finished ? 100 : shown.percent;
    const flagReached = flagGoal ? shown.finished || flagGoal.reached || shownFill >= flagGoal.percent : false;
    const flagPercent = flagGoal
        ? Math.min(100, Math.max(0, flagReached ? Math.min(flagGoal.percent, shownFill) : Math.max(flagGoal.percent, shownFill)))
        : 0;
    // During a show the flag starts as not reached, then waves and turns green at the right moment
    const flagWaveAt = show?.flagAt ?? null;

    return (
        // The text stays next to the bar: the bubbles' space is above the bar, the flag's below
        <div
            className="flex items-end gap-3 transition-[padding-bottom] duration-300 motion-reduce:transition-none"
            style={{ paddingBottom: flagGoal ? FLAG_ROOM : 0 }}
        >
            <div
                ref={containerRef}
                className="relative min-w-0 flex-1 transition-[padding-top] duration-300 motion-reduce:transition-none"
                style={{ paddingTop: hasRoom ? BUBBLE_ROOM : 0 }}
            >
                {/* The bar sits in the middle of a 20px band, the height of the text next to it */}
                <div className="relative h-5" aria-hidden="true">
                    <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-secondary">
                        <div
                            ref={fillRef}
                            className={`h-full rounded-full bg-primary ${show ? "" : "transition-[width] duration-500"}`}
                            style={{ width: `${fill}%` }}
                        />
                    </div>
                </div>

                {/* The bubbles you passed, popping one after the other. Only for the eyes */}
                {show &&
                    width > 0 &&
                    show.pops.map(({ mark, at }) => (
                        <TimelineBurst
                            key={`burst-${mark.key}`}
                            x={toX(mark.percent)}
                            count={mark.comments.length}
                            isNew={mark.isNew}
                            delay={at}
                        />
                    ))}

                {/* The marks: real buttons, left to right. Their clickable area is bigger than they look.
                    During a show they can't be clicked, right after it they can */}
                {width > 0 &&
                    marks.map((mark) => {
                        const hit = getHitArea(mark);
                        const count = mark.comments.length;
                        const isOpen = openKey === mark.key;
                        // During a show: a line that drops in, or a bubble that pops in, and when
                        const dropDelay = !mark.ahead ? getDelay(mark, show?.dropAt) : null;
                        const popInDelay = mark.ahead ? getDelay(mark, show?.popInAt) : null;

                        return (
                            <button
                                key={mark.key}
                                type="button"
                                data-mark={mark.key}
                                aria-label={getMarkName(mark)}
                                aria-haspopup="dialog"
                                aria-expanded={isOpen}
                                onClick={() => {
                                    if (!isBusy) setOpenKey(isOpen ? null : mark.key);
                                }}
                                className={`group absolute cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-ring ${
                                    mark.ahead ? "top-0 z-20 h-9" : "z-10 h-8"
                                } ${isBusy ? "pointer-events-none" : ""}`}
                                style={{
                                    left: hit.left,
                                    width: hit.width,
                                    // A line's area is centered on the bar. It's measured from the bottom,
                                    // so it stays on the bar while the space above closes softly
                                    bottom: mark.ahead ? undefined : -6,
                                }}
                            >
                                {mark.ahead ? (
                                    // A bubble with a tiny stem pointing to its place. It lifts on hover or focus
                                    <span
                                        className={`absolute top-0 flex -translate-x-1/2 flex-col items-center transition-transform group-hover:-translate-y-0.5 group-focus-visible:-translate-y-0.5 motion-reduce:transition-none ${
                                            popInDelay !== null ? "timeline-pop-in" : ""
                                        }`}
                                        style={{ left: hit.x, "--delay": `${popInDelay ?? 0}ms` } as CSSProperties}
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
                                        } ${mark.isNew ? "bg-primary" : "bg-foreground"} ${
                                            dropDelay !== null ? "timeline-line-drop" : ""
                                        }`}
                                        style={{ left: hit.x, "--delay": `${dropDelay ?? 0}ms` } as CSSProperties}
                                    />
                                )}
                            </button>
                        );
                    })}

                {/* The next meeting's reading goal under the bar */}
                {flagGoal && width > 0 && (
                    <TimelineFlag
                        x={toX(flagPercent)}
                        width={width}
                        text={flagGoal.text}
                        reached={flagWaveAt !== null ? false : flagReached}
                        waveAt={flagWaveAt}
                    />
                )}
                {flagGoal && <p className="sr-only">{flagGoal.srText}</p>}

                {/* Told once after a show, quietly */}
                <p className="sr-only" role="status">
                    {status}
                </p>

                {openMark && (
                    <TimelineList
                        key={openMark.key}
                        comments={openMark.comments}
                        ahead={openMark.ahead}
                        revealed={revealed}
                        containerRef={containerRef}
                        x={toX(openMark.percent)}
                        markSelector={`[data-mark="${openMark.key}"]`}
                        onPick={(commentId) => {
                            setOpenKey(null);
                            onJump(commentId);
                        }}
                        onClose={closeList}
                    />
                )}
            </div>
            {/* The text next to the bar, like "45%" */}
            <span className="shrink-0 text-sm leading-5 text-muted-foreground">{label}</span>
        </div>
    );
}

export default ProgressTimeline;
