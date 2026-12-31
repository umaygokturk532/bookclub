import { useLayoutEffect, useRef, type CSSProperties } from "react";
import GreenCheck from "@/components/meetings/GreenCheck";

// The flag is 7 by 5 squares of 4 pixels: 28 by 20
const SQUARE = 4;
const COLUMNS = 7;
const ROWS = 5;
const FLAG_WIDTH = SQUARE * COLUMNS;
const FLAG_HEIGHT = SQUARE * ROWS;
// The pole hangs from the bar: a small gap, then the flag. It ends at the bottom of the flag
const POLE_GAP = 4;
const POLE_LENGTH = POLE_GAP + FLAG_HEIGHT;
const POLE_WIDTH = 3;
// Space between the bottom of the flag and the text under it
const TEXT_GAP = 4;

// Solid colours, the same in light and dark mode, so nothing shows through
const WHITE = "#ffffff";
const DARK = "#26211d";
const GREEN = "var(--success)";

// A solid checkered flag: white squares and dark (or green) ones
function CheckeredFlag({ color, className = "" }: { color: string; className?: string }) {
    const squares = [];
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLUMNS; col++) {
            if ((row + col) % 2 === 0) {
                squares.push(<rect key={`${row}-${col}`} x={col * SQUARE} y={row * SQUARE} width={SQUARE} height={SQUARE} />);
            }
        }
    }
    return (
        <svg
            width={FLAG_WIDTH}
            height={FLAG_HEIGHT}
            viewBox={`0 0 ${FLAG_WIDTH} ${FLAG_HEIGHT}`}
            className={`absolute inset-0 ${className}`}
            aria-hidden="true"
        >
            <rect width={FLAG_WIDTH} height={FLAG_HEIGHT} fill={WHITE} />
            <g fill={color}>{squares}</g>
            <rect x="0.5" y="0.5" width={FLAG_WIDTH - 1} height={FLAG_HEIGHT - 1} fill="none" stroke={color} />
        </svg>
    );
}

interface TimelineFlagProps {
    // Where the pole is, in pixels from the left of the bar, and the bar's width
    x: number;
    width: number;
    // "Page 721 · 6 Jan"
    text: string;
    reached: boolean;
    // During a show: milliseconds until the filled part reaches the flag. Then it waves for about
    // a second and turns green (with "reduce motion" it only changes colour)
    waveAt: number | null;
}

// The next meeting's reading goal, as a finish flag under the progress bar, with its text under
// the flag. Only for the eyes: the timeline tells screen readers the goal in words
function TimelineFlag({ x, width, text, reached, waveAt }: TimelineFlagProps) {
    const textRef = useRef<HTMLSpanElement>(null);
    const green = reached || waveAt !== null;
    // Near the right edge, the flag flies to the left of the pole, so it's never cut off
    const flagOnLeft = x + POLE_WIDTH / 2 + FLAG_WIDTH > width;

    // The text is centered under the pole, and moves sideways just enough to stay inside the
    // bar's width. It's measured on the screen, and again whenever its size changes, for
    // example when the green check appears
    useLayoutEffect(() => {
        const label = textRef.current!;
        function place() {
            const textWidth = label.offsetWidth;
            const left = Math.max(0, Math.min(x - textWidth / 2, width - textWidth));
            label.style.left = `${left - x}px`;
        }
        label.style.maxWidth = `${width}px`;
        place();
        const observer = new ResizeObserver(place);
        observer.observe(label);
        return () => observer.disconnect();
    }, [x, width, text, green]);

    const animate = { "--delay": `${waveAt ?? 0}ms` } as CSSProperties;
    const poleClass = "absolute top-0 -translate-x-1/2";
    const poleStyle = { width: POLE_WIDTH, height: POLE_LENGTH };

    return (
        // From the bottom of the bar down. pointer-events-none: it never blocks a click
        <span className="pointer-events-none absolute top-[calc(100%-5px)]" style={{ left: x }} aria-hidden="true">
            {/* The solid pole, green when you've reached the goal */}
            <span className={poleClass} style={{ ...poleStyle, backgroundColor: reached ? GREEN : DARK }} />
            {waveAt !== null && (
                <span className={`${poleClass} timeline-flag-green`} style={{ ...poleStyle, backgroundColor: GREEN, ...animate }} />
            )}

            {/* The flag at the bottom of the pole. It waves around the pole when you reach it */}
            <span
                className={`absolute ${waveAt !== null ? "timeline-flag-wave" : ""}`}
                style={{
                    top: POLE_GAP,
                    width: FLAG_WIDTH,
                    height: FLAG_HEIGHT,
                    left: flagOnLeft ? -POLE_WIDTH / 2 - FLAG_WIDTH : POLE_WIDTH / 2,
                    transformOrigin: flagOnLeft ? "right center" : "left center",
                    ...animate,
                }}
            >
                <CheckeredFlag color={reached ? GREEN : DARK} />
                {waveAt !== null && !reached && <CheckeredFlag color={GREEN} className="timeline-flag-green" />}
            </span>

            {/* The text under the flag, never next to it */}
            <span
                ref={textRef}
                className="absolute flex w-max items-center gap-1 text-xs leading-4 text-muted-foreground"
                style={{ top: POLE_LENGTH + TEXT_GAP }}
            >
                {green && (
                    <span className={waveAt !== null ? "timeline-flag-green" : ""} style={animate}>
                        <GreenCheck className="h-3.5 w-3.5" />
                    </span>
                )}
                <span>{text}</span>
            </span>
        </span>
    );
}

export default TimelineFlag;
