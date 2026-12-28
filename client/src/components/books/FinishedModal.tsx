import { useState, type CSSProperties } from "react";
import { getBookStyle } from "@/components/dashboard/book-style";
import Modal from "@/components/Modal";
import { Button } from "@/components/ui/button";
import type { MyBook } from "@/types/book";
import "./finished-modal.css";

const titles = [
    "Yay, you did it! 🎉",
    "The end! 📖",
    "Another one for the shelf! 📚",
    "Plot twist: you finished it! ✨",
];

// The app's colours: the theme colour, and the yellow and green from the goal bar and highlights
const confettiColors = ["var(--primary)", "#FFD866", "#AEE3D0", "var(--chart-3)", "#FFE38F"];

// 16 pieces spread over the screen. Fixed numbers instead of random ones, so every render is the same
const confettiPieces = Array.from({ length: 16 }, (_, i) => ({
    left: `${(i * 37 + 5) % 100}%`,
    delay: `${(i % 6) * 0.15}s`,
    drift: `${((i % 5) - 2) * 30}px`,
    color: confettiColors[i % confettiColors.length],
}));

interface FinishedModalProps {
    book: MyBook;
    // Only in a club: how many members the club is still waiting for. 0 means everyone finished
    waitingFor?: number | null;
    clubName?: string;
    onClose: () => void;
}

// The celebration when you finish a book you were reading
function FinishedModal({ book, waitingFor, clubName = "your club", onClose }: FinishedModalProps) {
    // Picked once when the box opens, so the title doesn't change while you look at it
    const [title] = useState(() => titles[Math.floor(Math.random() * titles.length)]);

    function getClubLine() {
        if (waitingFor == null) return null;
        if (waitingFor === 0) return `Everyone in ${clubName} finished it. Time to talk about it!`;
        const members = waitingFor === 1 ? "1 more member" : `${waitingFor} more members`;
        return `Your club is waiting for ${members}.`;
    }
    const clubLine = getClubLine();

    return (
        <Modal title={title} titleClassName="text-3xl leading-tight" onClose={onClose}>
            <div className="flex flex-col items-center text-center">
                <div
                    className="h-40 w-28 overflow-hidden rounded-sm shadow-lg"
                    style={{ backgroundColor: getBookStyle(book).color }}
                >
                    {book.coverUrl && (
                        <img src={book.coverUrl} alt="" className="h-full w-full object-cover" />
                    )}
                </div>
                <p className="mt-5 text-lg">
                    You finished <span className="font-semibold">{book.title}</span>!
                </p>
                {clubLine && <p className="mt-2 text-sm text-muted-foreground">{clubLine}</p>}
                <Button size="lg" className="mt-6" onClick={onClose}>
                    Close
                </Button>
            </div>

            {/* Only for fun, so screen readers skip it */}
            <div className="confetti" aria-hidden="true">
                {confettiPieces.map((piece, i) => (
                    <span
                        key={i}
                        className="confetti-piece"
                        style={
                            {
                                left: piece.left,
                                backgroundColor: piece.color,
                                animationDelay: piece.delay,
                                "--drift": piece.drift,
                            } as CSSProperties
                        }
                    />
                ))}
            </div>
        </Modal>
    );
}

export default FinishedModal;
