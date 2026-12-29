import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router";
import { Highlighter, Trash2, X } from "lucide-react";
import ReadingProgress from "@/components/books/ReadingProgress";
import MemberProgress from "@/components/clubs/MemberProgress";
import ConfirmModal from "@/components/ConfirmModal";
import { getBookStyle } from "@/components/dashboard/book-style";
import SpineFace from "@/components/dashboard/SpineFace";
import { shelfTitles } from "@/lib/books";
import type { MyBook, ProgressUnit, ShelfName } from "@/types/book";
import "./open-book.css";

// Light buttons that are easy to read on the dark background, in light and dark mode
const lightButton =
    "cursor-pointer rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-sm font-semibold text-[#fffcf5] hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

// Where the book ends up: in the middle, turned so you see the cover and a bit of the spine
const IN_FRONT =
    "translate(0px, 0px) scale3d(1, 1, 1) rotate(0deg) translateZ(0px) rotateY(24deg)";

interface OpenBookProps {
    book: MyBook;
    spineRef: RefObject<HTMLButtonElement | null>;
    angle: number;
    // A club's shelves: other button texts, and your progress comes from your row in the readers
    isClub: boolean;
    // The book's page, or null while the book still has its temporary id
    bookUrl: string | null;
    onPutBack: () => void;
    onMove: (shelf: ShelfName) => void;
    onRemove: () => Promise<void>;
    // Both save and finish YOUR OWN copy of the book. onFinish gives back a function that
    // shows the celebration after the book is closed, or null if saving failed
    onSaveProgress: (unit: ProgressUnit, current: number, total: number) => Promise<void>;
    onFinish: (viaClubButton: boolean) => Promise<(() => void) | null>;
}

function OpenBook({
    book,
    spineRef,
    angle,
    isClub,
    bookUrl,
    onPutBack,
    onMove,
    onRemove,
    onSaveProgress,
    onFinish,
}: OpenBookProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const bookRef = useRef<HTMLDivElement>(null);
    const [isClosing, setIsClosing] = useState(false);
    const [isRemoving, setIsRemoving] = useState(false);
    const [finishError, setFinishError] = useState("");
    const navigate = useNavigate();
    const { color, thickness, height } = getBookStyle(book);

    // Finds the transform that puts the big book exactly over its spine on the shelf.
    // "lift" moves it up, as a part of the spine's height.
    function getShelfTransform(lift: number) {
        const spine = spineRef.current!;
        const stage = stageRef.current!;
        const from = spine.getBoundingClientRect();
        const to = stage.getBoundingClientRect();

        const x = from.left + from.width / 2 - (to.left + to.width / 2);
        const y = from.top + from.height / 2 - (to.top + to.height / 2);
        const scale = spine.offsetHeight / stage.offsetHeight;

        return (
            `translate(${x}px, ${y - lift * spine.offsetHeight}px) ` +
            `scale3d(${scale}, ${scale}, ${scale}) rotate(${angle}deg) ` +
            `translateZ(${-stage.offsetWidth / 2}px) rotateY(90deg)`
        );
    }

    function moveBook(keyframes: Keyframe[]) {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        return bookRef.current!.animate(keyframes, {
            duration: reduceMotion ? 0 : 800,
            fill: "both",
        });
    }

    // Take the book out: lift it, then bring it forward and turn it
    useEffect(() => {
        const dialog = dialogRef.current!;
        dialog.showModal();
        const animation = moveBook([
            { transform: getShelfTransform(0), easing: "ease-out" },
            { transform: getShelfTransform(0.3), offset: 0.25, easing: "ease-in-out" },
            { transform: IN_FRONT },
        ]);

        return () => {
            animation.cancel();
            dialog.close();
        };
        // Only run once, when the book is taken out
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function isMoving() {
        return bookRef.current!
            .getAnimations()
            .some((animation) => animation.playState === "running");
    }

    // The same steps backwards. A click while the book is still moving is ignored,
    // but after finishing a book it must always close, so evenIfMoving skips that check
    async function putBack(evenIfMoving = false) {
        if (isMoving() && !evenIfMoving) return;

        setIsClosing(true);
        const animation = moveBook([
            { transform: IN_FRONT, easing: "ease-in-out" },
            { transform: getShelfTransform(0.3), offset: 0.75, easing: "ease-in" },
            { transform: getShelfTransform(0) },
        ]);
        await animation.finished;
        // Closing the dialog also moves the keyboard focus back to the spine
        dialogRef.current?.close();
    }

    // One button for each of the other two shelves
    const otherShelves = (Object.keys(shelfTitles) as ShelfName[]).filter(
        (shelf) => shelf !== book.shelf
    );

    // YOUR OWN copy: on your shelves it's the book itself. In a club it's your row in the
    // readers, or null if you don't have the book on your own shelves
    function getYourCopy(): MyBook | null {
        if (!isClub) return book;

        const you = book.readers?.find((reader) => reader.isYou);
        return you ? { ...book, shelf: you.shelf, progress: you.progress } : null;
    }
    const yourCopy = getYourCopy();
    const isReadingYourCopy = yourCopy?.shelf === "READING";

    // Finishing your copy: wait for the server, put the book back, then celebrate.
    // So there's only one box on the screen at a time
    async function finish(viaClubButton: boolean) {
        setFinishError("");
        const celebrate = await onFinish(viaClubButton);

        if (!celebrate) {
            setFinishError(`We couldn't save that you finished "${book.title}". Please try again.`);
            return;
        }

        await putBack(true);
        celebrate();
    }

    function handleMoveClick(shelf: ShelfName) {
        // Only finishing a book you were reading counts, and gets a celebration.
        // Moving it to Finished from To be read means you read it before
        if (shelf === "FINISHED" && isReadingYourCopy) finish(true);
        else onMove(shelf);
    }

    return createPortal(
        <>
            <dialog
                ref={dialogRef}
                className={isClosing ? "open-book open-book-closing" : "open-book"}
                aria-label={`${book.title} by ${book.author}`}
                onCancel={(event) => {
                    // Escape key: play the animation instead of closing right away
                    event.preventDefault();
                    putBack();
                }}
                onClose={(event) => {
                    if (!event.currentTarget.open) onPutBack();
                }}
                onClick={(event) => {
                    // A click on the dark area around the book
                    if (event.target === event.currentTarget) putBack();
                }}
            >
                {/* Top right corner of the screen. Escape and a click outside do the same */}
                <button
                    type="button"
                    className="open-book-close absolute top-3 right-3 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-[#fffcf5] hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
                    aria-label="Put it back"
                    onClick={() => putBack()}
                >
                    <X className="h-5 w-5" aria-hidden="true" />
                </button>

                {/* Above the book. Its height never changes, so the book stays where the animation expects it */}
                <div className="open-book-moves">
                    <div className="flex justify-center gap-2">
                        {otherShelves.map((shelf) => (
                            <button
                                key={shelf}
                                type="button"
                                className={lightButton}
                                onClick={() => handleMoveClick(shelf)}
                            >
                                {/* In a club, Finished only finishes the book for you */}
                                {isClub && shelf === "FINISHED" ? (
                                    "I finished it"
                                ) : (
                                    <>
                                        {/* Hidden on phones to save space, but screen readers always read it */}
                                        <span className="sr-only sm:not-sr-only">Move to </span>
                                        {shelfTitles[shelf]}
                                    </>
                                )}
                            </button>
                        ))}
                    </div>
                    {isClub && (
                        <p className="mx-auto mt-2 max-w-xs text-xs text-[#fffcf5]/80">
                            Moving a book to To be read or Reading now changes it for the whole club.
                        </p>
                    )}
                </div>

                <div
                    ref={stageRef}
                    className="open-book-stage"
                    style={{ "--thickness": thickness / height } as CSSProperties}
                >
                    {/* Clicking the big book opens its page. Keyboard users use the link under
                        the author, so this isn't a button and gets no extra tab stop */}
                    <div
                        ref={bookRef}
                        className={bookUrl ? "open-book-3d cursor-pointer" : "open-book-3d"}
                        onClick={() => {
                            if (bookUrl && !isMoving()) navigate(bookUrl);
                        }}
                    >
                        <div className="open-book-spine">
                            <SpineFace book={book} />
                        </div>
                        <div className="open-book-cover" style={{ backgroundColor: color }}>
                            {book.coverUrl ? (
                                <img src={book.coverUrl} alt={`Cover of ${book.title}`} />
                            ) : (
                                <div className="flex h-full flex-col justify-between p-8 font-serif text-white">
                                    <p className="text-2xl leading-tight font-bold">{book.title}</p>
                                    <p>{book.author}</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="open-book-details">
                    <p className="font-serif text-xl font-semibold">{book.title}</p>
                    <p className="text-sm">
                        {book.author}
                        {book.pageCount && ` · ${book.pageCount} pages`}
                    </p>
                    {bookUrl && (
                        <Link
                            to={bookUrl}
                            className={`${lightButton} mt-2 inline-flex items-center gap-1.5 self-center`}
                            aria-label={`Highlights & more for ${book.title}`}
                        >
                            <Highlighter className="h-4 w-4" aria-hidden="true" />
                            Highlights & more
                        </Link>
                    )}
                    {/* bg-card keeps the red text easy to read on the dark background */}
                    {finishError && (
                        <p role="alert" className="mt-4 rounded-lg bg-card px-3 py-2 text-sm text-destructive">
                            {finishError}
                        </p>
                    )}
                    {isReadingYourCopy && (
                        <div className="mt-4">
                            <ReadingProgress
                                book={yourCopy!}
                                onSave={onSaveProgress}
                                onFinish={() => finish(false)}
                            />
                        </div>
                    )}
                    {/* A finished book is always at 100%. We never show its old page, chapter or percent */}
                    {yourCopy?.shelf === "FINISHED" && (
                        <div className="mt-4 flex items-center gap-3 rounded-xl bg-card p-4 text-card-foreground">
                            <div className="h-2 flex-1 rounded-full bg-primary" aria-hidden="true" />
                            <span className="text-xs font-medium">100% · Finished</span>
                        </div>
                    )}
                    {/* Only a club's books have readers. open-book.css puts this next to the book on wide screens */}
                    {book.readers && book.readers.length > 0 && (
                        <MemberProgress readers={book.readers} className="open-book-readers" />
                    )}
                    {/* Small and far from the other buttons, so nobody clicks it by accident */}
                    <button
                        type="button"
                        className="mt-6 inline-flex cursor-pointer items-center gap-1.5 self-center rounded px-2 py-1 text-xs text-[#fffcf5]/70 hover:text-[#fffcf5] hover:underline focus-visible:outline-2 focus-visible:outline-white"
                        onClick={() => setIsRemoving(true)}
                    >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {isClub ? "Remove from the club's shelves" : "Remove from my shelves"}
                    </button>
                </div>
            </dialog>

            {isRemoving && (
                <ConfirmModal
                    title="Remove this book?"
                    description={
                        isClub
                            ? `"${book.title}" will be taken off the club's shelves for everyone. Members keep it on their own shelves.`
                            : `"${book.title}" will be taken off your own shelves. You can add it again later.`
                    }
                    confirmLabel="Remove"
                    onConfirm={onRemove}
                    onClose={() => setIsRemoving(false)}
                />
            )}
        </>,
        document.body
    );
}

export default OpenBook;