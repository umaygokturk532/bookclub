import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { SmilePlus } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { setReaction } from "@/lib/comments";
import { EMOJI, reactionKey } from "@/lib/reactions";
import type { Reaction, ReactionEmoji } from "@/types/comment";

// Space between the picker and the edge of the screen
const SCREEN_MARGIN = 8;

// "Umay", "Umay and Ada", "Umay, Ada and Sam", or with more than 5: "Umay, Ada, Sam, Elif, Jo and 2 others"
function formatNames(names: string[]) {
    if (names.length <= 1) return names.join("");
    if (names.length <= 5) return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
    const others = names.length - 5;
    return `${names.slice(0, 5).join(", ")} and ${others === 1 ? "1 other" : `${others} others`}`;
}

interface ReactionBarProps {
    clubId: string;
    bookId: string;
    commentId: string;
    // What the server sent. ?? []: an older server doesn't send reactions
    reactions?: Reaction[];
    // New reactions the discussion remembers until you leave the page. They get a small dot
    newIds?: Set<string>;
    // The reactions the server sent back after a change, to keep in the list
    onSaved: (reactions: Reaction[]) => void;
    // Reply, Edit and Delete. They stand on the same line, after the reactions
    children: ReactNode;
}

// The reaction pills, the button to add one, and the other buttons of a comment or reply
function ReactionBar({ clubId, bookId, commentId, reactions = [], newIds, onSaved, children }: ReactionBarProps) {
    const { data: session } = authClient.useSession();
    // Your changes that the server hasn't confirmed yet: true means "mine", false means "not mine"
    const [wanted, setWanted] = useState<Partial<Record<ReactionEmoji, boolean>>>({});
    // Goes up every time you add an emoji, so its pill plays the "pop" again
    const [pops, setPops] = useState<Partial<Record<ReactionEmoji, number>>>({});
    const [error, setError] = useState("");
    const [isPicking, setIsPicking] = useState(false);

    const buttonRef = useRef<HTMLButtonElement>(null);
    const pickerRef = useRef<HTMLDivElement>(null);
    // For each emoji: the requests wait for each other, so they reach the server in order
    const chains = useRef<Partial<Record<ReactionEmoji, Promise<unknown>>>>({});
    // For each emoji: the number of the newest click. Older answers don't undo a newer click
    const clicks = useRef<Partial<Record<ReactionEmoji, number>>>({});

    const yourName = session?.user.name ?? "You";

    // One emoji as it shows now: what the server sent, with your unconfirmed change on top
    function getShown(emoji: ReactionEmoji): Reaction | null {
        const saved = reactions.find((r) => r.emoji === emoji) ?? null;
        const want = wanted[emoji];
        if (want === undefined || want === (saved?.isYours ?? false)) return saved;

        if (want) {
            return {
                emoji,
                count: (saved?.count ?? 0) + 1,
                isYours: true,
                names: [...(saved?.names ?? []), yourName],
            };
        }

        // Taking yours away. With nobody left, the pill disappears
        if (!saved || saved.count <= 1) return null;
        const names = [...saved.names];
        const yours = names.indexOf(yourName);
        if (yours !== -1) names.splice(yours, 1);
        return { emoji, count: saved.count - 1, isYours: false, names };
    }

    // Shows the change right away, then tells the server. Fast double clicks end right, because
    // the requests go one after the other and only the newest click decides what stays
    function toggle(emoji: ReactionEmoji) {
        const want = !(getShown(emoji)?.isYours ?? false);
        const click = (clicks.current[emoji] ?? 0) + 1;
        clicks.current[emoji] = click;

        setError("");
        setWanted((current) => ({ ...current, [emoji]: want }));
        if (want) setPops((current) => ({ ...current, [emoji]: (current[emoji] ?? 0) + 1 }));

        const forget = () =>
            setWanted((current) => {
                const rest = { ...current };
                delete rest[emoji];
                return rest;
            });

        const request = (chains.current[emoji] ?? Promise.resolve()).then(() =>
            setReaction(clubId, bookId, commentId, emoji, want)
        );
        chains.current[emoji] = request.catch(() => {});

        request
            .then((data) => {
                // The server's answer is always true for that moment, so we keep it
                onSaved(data.reactions);
                if (clicks.current[emoji] === click) forget();
            })
            .catch(() => {
                // Only the newest click puts things back and shows the error
                if (clicks.current[emoji] !== click) return;
                forget();
                setError("We couldn't save your reaction. Please try again.");
            });
    }

    function closePicker() {
        setIsPicking(false);
        buttonRef.current?.focus();
    }

    // When the picker opens: keep it completely on the screen, then focus the first emoji.
    // It changes the style directly, because it has to be measured on the screen first
    useLayoutEffect(() => {
        if (!isPicking) return;
        const picker = pickerRef.current!;
        const button = buttonRef.current!.getBoundingClientRect();
        const screenWidth = document.documentElement.clientWidth;

        // Start over the button, then move it left or right until it fits
        const left = Math.min(
            Math.max(0, SCREEN_MARGIN - button.left),
            screenWidth - SCREEN_MARGIN - picker.offsetWidth - button.left
        );
        picker.style.left = `${left}px`;

        // Above the button, or below it when there's no room above
        const fitsAbove = button.top - picker.offsetHeight - SCREEN_MARGIN > 0;
        picker.style.top = fitsAbove ? "" : `calc(100% + ${SCREEN_MARGIN}px)`;
        picker.style.bottom = fitsAbove ? `calc(100% + ${SCREEN_MARGIN}px)` : "";

        picker.querySelector("button")?.focus();
    }, [isPicking]);

    // A click outside closes the picker
    useEffect(() => {
        if (!isPicking) return;

        function handlePointerDown(e: PointerEvent) {
            const inside = pickerRef.current?.contains(e.target as Node) || buttonRef.current?.contains(e.target as Node);
            if (inside) return;
            setIsPicking(false);
            // The focus goes back to the button, unless you clicked on something that takes it
            requestAnimationFrame(() => {
                if (document.activeElement === document.body) buttonRef.current?.focus();
            });
        }

        document.addEventListener("pointerdown", handlePointerDown);
        return () => document.removeEventListener("pointerdown", handlePointerDown);
    }, [isPicking]);

    const shown = EMOJI.map((e) => ({ ...e, reaction: getShown(e.emoji) })).filter((e) => e.reaction);

    return (
        <div className="mt-1">
            {/* Reactions first, then Reply, Edit and Delete. It wraps to a new line if needed */}
            <div className="flex flex-wrap items-center gap-1">
                {shown.map(({ emoji, glyph, name, reaction }) => {
                    const { count, isYours, names } = reaction!;
                    // Stays until you leave the page, also after loading again or adding your own
                    const isNew = newIds?.has(reactionKey(commentId, emoji)) ?? false;
                    return (
                        <button
                            key={emoji}
                            type="button"
                            aria-pressed={isYours}
                            aria-label={`${name}, ${count} ${count === 1 ? "reaction" : "reactions"}${isYours ? ", including yours" : ""}${isNew ? ", new" : ""}`}
                            // On a mouse, hovering shows who reacted
                            title={formatNames(names)}
                            onClick={() => toggle(emoji)}
                            className={`relative inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                                isYours
                                    ? "border-primary bg-primary/15 hover:bg-primary/25"
                                    : "border-border bg-secondary/40 hover:bg-secondary"
                            }`}
                        >
                            {/* A new key plays the "pop" again. None with "reduce motion" */}
                            <span
                                key={pops[emoji] ?? 0}
                                className={pops[emoji] ? "inline-block duration-300 animate-in zoom-in-50 motion-reduce:animate-none" : "inline-block"}
                                aria-hidden="true"
                            >
                                {glyph}
                            </span>
                            <span aria-hidden="true">{count}</span>
                            {isNew && (
                                <span
                                    className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary ring-2 ring-card"
                                    aria-hidden="true"
                                />
                            )}
                        </button>
                    );
                })}

                <div className="relative">
                    <button
                        ref={buttonRef}
                        type="button"
                        aria-label="Add a reaction"
                        aria-haspopup="true"
                        aria-expanded={isPicking}
                        onClick={() => setIsPicking(!isPicking)}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    >
                        <SmilePlus className="h-4 w-4" aria-hidden="true" />
                    </button>

                    {isPicking && (
                        <div
                            ref={pickerRef}
                            role="group"
                            aria-label="Pick a reaction"
                            className="absolute z-30 flex rounded-full border border-border bg-popover p-1 text-popover-foreground shadow-lg"
                            onKeyDown={(e) => {
                                if (e.key === "Escape") {
                                    e.stopPropagation();
                                    closePicker();
                                }
                            }}
                        >
                            {EMOJI.map(({ emoji, glyph, name }) => (
                                <button
                                    key={emoji}
                                    type="button"
                                    aria-label={`React with ${name}`}
                                    aria-pressed={getShown(emoji)?.isYours ?? false}
                                    onClick={() => {
                                        toggle(emoji);
                                        closePicker();
                                    }}
                                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-lg hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
                                >
                                    <span aria-hidden="true">{glyph}</span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {children}
            </div>
            {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
        </div>
    );
}

export default ReactionBar;
