import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "cn";
import UserAvatar from "@/components/UserAvatar";
import UnitSelect from "@/components/books/UnitSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authClient } from "@/lib/auth-client";
import { describePlace } from "@/lib/comments";
import type { KnownChapter, ProgressUnit } from "@/types/book";
import type { CommentPlace } from "@/types/comment";

const MAX_TEXT_LENGTH = 2000;

// "NONE" means no spoilers: everyone sees it right away
type PlaceUnit = ProgressUnit | "NONE";

const placeOptions: { value: PlaceUnit; name: string }[] = [
    { value: "NONE", name: "No spoilers" },
    { value: "PAGES", name: "Page" },
    { value: "CHAPTERS", name: "Chapter" },
    { value: "PERCENT", name: "%" },
];

// What the "About" pill holds. Inputs always hold text
interface PlaceState {
    unit: PlaceUnit;
    number: string;
    total: string;
    knowsTotal: boolean;
}

// The number and total to start with for a unit. total is null if we don't know it
export interface StartPlace {
    number: number | null;
    total: number | null;
}

interface CommentFormProps {
    // The name screen readers say for the text box
    label: string;
    placeholder?: string;
    // The name of the round button for screen readers, for example "Post comment"
    submitLabel: string;
    initialText?: string;
    // Leave out for replies, which have no place of their own. null starts on "No spoilers"
    initialPlace?: CommentPlace | null;
    // For a new comment: the unit to start on, filled in with getStartPlace
    startUnit?: ProgressUnit;
    // The numbers to fill in when you pick a unit, from your own copy
    getStartPlace?: (unit: ProgressUnit) => StartPlace;
    // Where chapters are, for your own total number of chapters, to fill in a chapter's percent
    knownChapters?: KnownChapter[];
    // A new comment's box empties after posting. Edit and reply boxes close instead
    clearAfterSubmit?: boolean;
    autoFocus?: boolean;
    // Throws if it didn't work. Then we show the error and keep what you typed
    onSubmit: (text: string, place: CommentPlace | null) => Promise<void>;
    // Reply and edit boxes have a Cancel button, and a smaller picture
    onCancel?: () => void;
}

// The pill's inputs have no border of their own. They keep the focus ring for the keyboard
const pillInput =
    "h-8 w-14 border-transparent bg-transparent px-1 text-center shadow-none dark:bg-transparent";

// The box for writing a comment, a reply, or editing one of them. It looks like the comment
// box in a social media app: your picture, then one rounded box that grows with the text
function CommentForm({
    label,
    placeholder,
    submitLabel,
    initialText = "",
    initialPlace,
    startUnit,
    getStartPlace,
    knownChapters = [],
    clearAfterSubmit = false,
    autoFocus = false,
    onSubmit,
    onCancel,
}: CommentFormProps) {
    const { data: session } = authClient.useSession();
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    // Replies have no place, so they don't get the "About" pill
    const withPlace = initialPlace !== undefined;

    // The numbers to fill in for a unit: the saved place when editing, or your own copy's
    function getNumbers(newUnit: ProgressUnit) {
        const start =
            initialPlace?.unit === newUnit
                ? initialPlace
                : (getStartPlace?.(newUnit) ?? { number: null, total: null });
        const newTotal = newUnit === "PERCENT" ? 100 : start.total;
        return {
            // Inputs always hold text, so we turn numbers into text for them
            number: start.number === null ? "" : String(start.number),
            total: newTotal ? String(newTotal) : "",
            // When we know the total, we don't ask for it. When we don't, we show "of [ ]"
            knowsTotal: Boolean(newTotal),
        };
    }

    // The place from your newest progress, or the comment's own place when editing.
    // It's worked out again every time, so it follows when you save progress, start or finish
    const autoUnit: PlaceUnit = initialPlace?.unit ?? startUnit ?? "NONE";
    const autoPlace: PlaceState =
        autoUnit === "NONE"
            ? { unit: "NONE", number: "", total: "", knowsTotal: false }
            : { unit: autoUnit, ...getNumbers(autoUnit) };

    const [text, setText] = useState(initialText);
    // The place you picked yourself. null means the box follows your progress.
    // It's kept until you post, then the box follows your progress again
    const [chosen, setChosen] = useState<PlaceState | null>(null);
    const { unit, number, total, knowsTotal } = chosen ?? autoPlace;
    // Chapter percents you typed yourself, for each total and chapter, like "28/12".
    // Editing starts with the comment's own percent
    const [typedPercents, setTypedPercents] = useState<Record<string, string>>(() =>
        initialPlace?.unit === "CHAPTERS" && initialPlace.percent != null
            ? { [`${initialPlace.total}/${initialPlace.number}`]: String(initialPlace.percent) }
            : {}
    );
    const [typedPercent, setTypedPercent] = useState(false);
    const [isFocused, setIsFocused] = useState(autoFocus);
    const [error, setError] = useState("");
    const [sending, setSending] = useState(false);

    const word = unit === "PAGES" ? "page" : unit === "CHAPTERS" ? "chapter" : "percent";
    // The bottom row shows while you use the box or there's text in it.
    // Reply and edit boxes always show it, so Cancel is always there
    const isOpen = isFocused || text !== "" || Boolean(onCancel);
    const isChanged = text !== initialText || chosen !== null || typedPercent;

    // The chapter's percent: what you typed for this chapter, else the known one, else empty.
    // Known chapters are for your own total number of chapters, so only then do we use them.
    // Changing the chapter number shows that chapter's percent, and never overwrites one you typed
    const percentKey = `${total}/${number}`;
    function getChapterPercent() {
        if (percentKey in typedPercents) return typedPercents[percentKey];
        const yourTotal = getStartPlace?.("CHAPTERS").total;
        if (String(yourTotal) !== total) return "";
        const known = knownChapters.find((k) => String(k.chapter) === number.trim());
        // A middle value can be a half, so we round it for the box
        return known ? String(Math.round(known.percent)) : "";
    }
    const chapterPercent = getChapterPercent();

    // The box grows with the text. We measure the text's real height (scrollHeight) after every
    // change. max-h-60 stops it at about 10 lines, then it scrolls. Works in every browser
    useLayoutEffect(() => {
        const textarea = textareaRef.current!;
        textarea.style.height = "auto";
        textarea.style.height = `${textarea.scrollHeight}px`;
    }, [text]);

    // Picking a unit fills in its numbers. From now on the place is your own choice
    function handleUnitChange(newUnit: PlaceUnit) {
        setError("");
        setChosen(
            newUnit === "NONE"
                ? { unit: "NONE", number: "", total: "", knowsTotal: false }
                : { unit: newUnit, ...getNumbers(newUnit) }
        );
    }

    // Typing a number also makes the place your own choice
    function changePlace(changes: Partial<PlaceState>) {
        setChosen({ ...(chosen ?? autoPlace), ...changes });
    }

    // The place you picked, or an error. Number("abc") is NaN, and isInteger says no to that
    function readPlace(): { place: CommentPlace | null } | { error: string } {
        if (!withPlace || unit === "NONE") return { place: null };

        const totalNumber = unit === "PERCENT" ? 100 : Number(total);
        const placeNumber = Number(number);

        if (!Number.isInteger(totalNumber) || totalNumber < 1) {
            return { error: `Type how many ${word}s your book has.` };
        }
        if (!number.trim() || !Number.isInteger(placeNumber) || placeNumber < 0 || placeNumber > totalNumber) {
            return { error: `Type a ${word} from 0 to ${totalNumber}.` };
        }

        // Only for chapters, and optional: empty is fine
        let percent: number | null = null;
        if (unit === "CHAPTERS" && chapterPercent.trim()) {
            percent = Number(chapterPercent);
            if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
                return { error: "Type a percent from 0 to 100, or leave it empty." };
            }
        }
        return { place: { unit, number: placeNumber, total: totalNumber, percent } };
    }

    // The small line that explains the choice
    function getPlaceNote() {
        if (unit === "NONE") return "Everyone sees this right away, so don't give anything away.";
        const result = readPlace();
        const where = "place" in result && result.place ? describePlace(result.place) : "that part";
        return `Hidden for members who haven't reached ${where}.`;
    }

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        if (!text.trim()) {
            setError("Write something first.");
            return;
        }
        if (text.trim().length > MAX_TEXT_LENGTH) {
            setError(`A comment can be up to ${MAX_TEXT_LENGTH.toLocaleString("en")} characters.`);
            return;
        }
        const result = readPlace();
        if ("error" in result) {
            setError(result.error);
            return;
        }

        setSending(true);
        try {
            await onSubmit(text.trim(), result.place);
            if (clearAfterSubmit) {
                setText("");
                // The next comment starts from your newest progress again
                setChosen(null);
                setTypedPercents({});
                setTypedPercent(false);
            }
        } catch (err) {
            // Keep what you typed, so you can try again
            setError((err as Error).message);
        }
        setSending(false);
    }

    // Enter makes a new line. Cmd+Enter (Mac) or Ctrl+Enter posts
    function handleTextKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
        }
    }

    // Escape cancels a reply or edit, but only if you haven't changed anything
    function handleBoxKeyDown(e: KeyboardEvent<HTMLDivElement>) {
        if (e.key === "Escape" && onCancel && !isChanged) onCancel();
    }

    // A click in the box that isn't on the text, dropdown or number keeps the focus where it is.
    // Safari doesn't focus buttons when you click them, so without this the row would close
    // before the click on the round button arrives. A click on the empty space focuses the text
    function handleBoxMouseDown(e: MouseEvent<HTMLDivElement>) {
        const target = e.target as HTMLElement;
        if (target.closest("textarea, input, select")) return;
        e.preventDefault();
        if (!target.closest("button")) textareaRef.current?.focus();
    }

    const userName = session?.user.name ?? "";

    return (
        <form onSubmit={handleSubmit} className="flex gap-3">
            <div className="shrink-0 pt-1" aria-hidden="true">
                <UserAvatar name={userName} image={session?.user.image} size={onCancel ? "xs" : "sm"} />
            </div>

            <div className="min-w-0 flex-1">
                {/* The whole box gets the focus ring, not the textarea inside it */}
                <div
                    className="rounded-2xl border border-border bg-secondary/40 px-4 py-2.5 transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
                    onFocus={() => setIsFocused(true)}
                    onBlur={(e) => {
                        // Only close when the focus leaves the whole box, not when it moves inside it
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsFocused(false);
                    }}
                    onMouseDown={handleBoxMouseDown}
                    onKeyDown={handleBoxKeyDown}
                >
                    <Textarea
                        ref={textareaRef}
                        aria-label={label}
                        placeholder={placeholder}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={handleTextKeyDown}
                        autoFocus={autoFocus}
                        rows={1}
                        // No border, background or ring of its own. 16px on phones, so iPhones don't zoom
                        className="block max-h-60 min-h-0 overflow-y-auto rounded-none border-0 bg-transparent p-0 py-1 leading-6 shadow-none focus-visible:ring-0 dark:bg-transparent"
                    />

                    {isOpen && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 duration-200 animate-in fade-in slide-in-from-top-1 motion-reduce:animate-none">
                            {withPlace && (
                                // One small pill: [About: Page v 144]
                                <div className="flex items-center rounded-full border border-border bg-card pr-1 pl-3 text-sm">
                                    {/* Hidden on phones to save space. The dropdown has its own name */}
                                    <span className="mr-0.5 hidden text-muted-foreground sm:inline" aria-hidden="true">
                                        About:
                                    </span>
                                    <UnitSelect
                                        label="What part of the book is it about?"
                                        value={unit}
                                        options={placeOptions}
                                        onChange={handleUnitChange}
                                        className="h-8 rounded-full"
                                    />
                                    {unit !== "NONE" && (
                                        <Input
                                            value={number}
                                            onChange={(e) => changePlace({ number: e.target.value })}
                                            inputMode="numeric"
                                            autoComplete="off"
                                            aria-label={
                                                unit === "PERCENT"
                                                    ? "Percent it's about"
                                                    : unit === "PAGES"
                                                      ? "Page it's about"
                                                      : "Chapter it's about"
                                            }
                                            className={pillInput}
                                        />
                                    )}
                                    {unit !== "NONE" && unit !== "PERCENT" && !knowsTotal && (
                                        <>
                                            <span aria-hidden="true">of</span>
                                            <Input
                                                value={total}
                                                onChange={(e) => changePlace({ total: e.target.value })}
                                                inputMode="numeric"
                                                autoComplete="off"
                                                aria-label={
                                                    unit === "PAGES" ? "Pages in your book" : "Chapters in your book"
                                                }
                                                className={pillInput}
                                            />
                                        </>
                                    )}
                                </div>
                            )}

                            <div className="ml-auto flex items-center gap-1">
                                {onCancel && (
                                    <button
                                        type="button"
                                        className="min-h-9 cursor-pointer rounded-md px-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                                        onClick={onCancel}
                                    >
                                        Cancel
                                    </button>
                                )}
                                {/* Muted while there's no text, but a click still shows the red text */}
                                <Button
                                    type="submit"
                                    size="icon-lg"
                                    aria-label={submitLabel}
                                    disabled={sending}
                                    className={cn(
                                        "rounded-full",
                                        !text.trim() && "bg-muted text-muted-foreground hover:bg-muted"
                                    )}
                                >
                                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* Only for chapters: where the chapter is in the book. It wraps on phones */}
                    {isOpen && withPlace && unit === "CHAPTERS" && (
                        <div className="mt-2 border-t border-border pt-2">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
                                <span aria-hidden="true">Chapter {number.trim() || "…"} is at about</span>
                                <Input
                                    value={chapterPercent}
                                    onChange={(e) => {
                                        setTypedPercents({ ...typedPercents, [percentKey]: e.target.value });
                                        setTypedPercent(true);
                                    }}
                                    inputMode="numeric"
                                    autoComplete="off"
                                    aria-label={`How far into the book chapter ${number.trim()} is, in percent. Optional`}
                                    className="h-8 w-14 rounded-full border-border bg-card px-1 text-center dark:bg-card"
                                />
                                <span aria-hidden="true">% of the book</span>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Optional. Your e-reader shows it. It helps members who read by page or percent.
                            </p>
                        </div>
                    )}
                </div>

                {withPlace && isOpen && <p className="mt-1.5 px-1 text-xs text-muted-foreground">{getPlaceNote()}</p>}
                {error && <p className="mt-1.5 px-1 text-sm text-destructive">{error}</p>}
            </div>
        </form>
    );
}

export default CommentForm;
