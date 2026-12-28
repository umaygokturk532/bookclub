import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import ReadingProgress from "@/components/books/ReadingProgress";
import MemberProgress from "@/components/clubs/MemberProgress";
import ConfirmModal from "@/components/ConfirmModal";
import { getBookStyle } from "@/components/dashboard/book-style";
import SpineFace from "@/components/dashboard/SpineFace";
import ToggleGroup from "@/components/dashboard/ToggleGroup";
import { Button } from "@/components/ui/button";
import { shelfNames } from "@/lib/books";
import type { MyBook, ProgressUnit, ShelfName } from "@/types/book";
import "./open-book.css";

// Where the book ends up: in the middle, turned so you see the cover and a bit of the spine
const IN_FRONT =
    "translate(0px, 0px) scale3d(1, 1, 1) rotate(0deg) translateZ(0px) rotateY(24deg)";

interface OpenBookProps {
    book: MyBook;
    spineRef: RefObject<HTMLButtonElement | null>;
    angle: number;
    onPutBack: () => void;
    onMove: (shelf: ShelfName) => void;
    onRemove: () => Promise<void>;
    onSaveProgress?: (unit: ProgressUnit, current: number, total: number) => Promise<void>;
}

function OpenBook({
    book,
    spineRef,
    angle,
    onPutBack,
    onMove,
    onRemove,
    onSaveProgress,
}: OpenBookProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const bookRef = useRef<HTMLDivElement>(null);
    const [isClosing, setIsClosing] = useState(false);
    const [isRemoving, setIsRemoving] = useState(false);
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

    // The same steps backwards
    async function putBack() {
        // Wait if the book is still moving
        const isMoving = bookRef.current!
            .getAnimations()
            .some((animation) => animation.playState === "running");
        if (isMoving) return;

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

    const shelfOptions = Object.keys(shelfNames);
    const currentShelf = shelfOptions.find((name) => shelfNames[name] === book.shelf)!;

    function handleShelfChange(name: string) {
        if (name !== currentShelf) onMove(shelfNames[name]);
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
                <div
                    ref={stageRef}
                    className="open-book-stage"
                    style={{ "--thickness": thickness / height } as CSSProperties}
                >
                    <div ref={bookRef} className="open-book-3d">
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
                    {/* Only a club's books have readers. open-book.css puts this next to the book on wide screens */}
                    {book.readers && book.readers.length > 0 && (
                        <MemberProgress readers={book.readers} className="open-book-readers" />
                    )}
                    {onSaveProgress && book.shelf === "READING" && (
                        <div className="mt-4">
                            <ReadingProgress
                                book={book}
                                onSave={onSaveProgress}
                                onFinish={() => onMove("FINISHED")}
                            />
                        </div>
                    )}
                    <div className="mt-4 flex justify-center">
                        <ToggleGroup
                            label="Move to another shelf"
                            options={shelfOptions}
                            value={currentShelf}
                            onChange={handleShelfChange}
                        />
                    </div>
                    <div className="mt-4 flex justify-center gap-3">
                        <Button size="lg" variant="secondary" onClick={putBack}>
                            Put it back
                        </Button>
                        <Button size="lg" variant="secondary" onClick={() => setIsRemoving(true)}>
                            Remove
                        </Button>
                    </div>
                </div>
            </dialog>

            {isRemoving && (
                <ConfirmModal
                    title="Remove this book?"
                    description={`"${book.title}" will be taken off these shelves. You can add it again later.`}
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