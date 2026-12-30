import { useLayoutEffect, useRef, type CSSProperties } from "react";
import GreenCheck from "@/components/meetings/GreenCheck";

// Space between the flag's text and the pole
const TEXT_GAP = 22;

// A small checkered flag, 16 by 12 pixels: 4 by 3 squares in the theme's colours
function CheckeredFlag({ dark, className = "" }: { dark: string; className?: string }) {
    const squares = [];
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4; col++) {
            if ((row + col) % 2 === 0) squares.push(<rect key={`${row}-${col}`} x={col * 4} y={row * 4} width="4" height="4" />);
        }
    }
    return (
        <svg width="16" height="12" viewBox="0 0 16 12" className={`absolute top-0 left-0 ${className}`} aria-hidden="true">
            <rect width="16" height="12" className="fill-card" />
            <g className={dark}>{squares}</g>
            <rect x="0.5" y="0.5" width="15" height="11" fill="none" strokeWidth="1" className={dark.replace("fill-", "stroke-")} />
        </svg>
    );
}

interface TimelineFlagProps {
    // Where the pole is, in pixels from the left of the bar, and the bar's width
    x: number;
    width: number;
    // "Page 210 · Sun, 10 Jan"
    text: string;
    reached: boolean;
    // During a show: milliseconds until the filled part reaches the flag. Then it waves for about
    // a second and turns green (with "reduce motion" it only changes colour)
    waveAt: number | null;
}

// The next meeting's reading goal, as a finish flag under the progress bar. Only for the eyes:
// the timeline tells screen readers the goal in words
function TimelineFlag({ x, width, text, reached, waveAt }: TimelineFlagProps) {
    const textRef = useRef<HTMLSpanElement>(null);
    const green = reached || waveAt !== null;

    // The text goes right of the flag, or left of it near the right edge, and never leaves the
    // bar's width. It's measured on the screen first, so we change the style directly
    useLayoutEffect(() => {
        const label = textRef.current!;
        label.style.maxWidth = `${width}px`;
        const textWidth = label.offsetWidth;
        let left = TEXT_GAP;
        if (x + TEXT_GAP + textWidth > width) left = -(6 + textWidth);
        // Still too wide on one side: keep it inside the bar's width
        left = Math.max(-x, Math.min(left, width - x - textWidth));
        label.style.left = `${left}px`;
    }, [x, width, text]);

    const animate = { "--delay": `${waveAt ?? 0}ms` } as CSSProperties;

    return (
        // From the bottom of the bar down. pointer-events-none: it never blocks a click
        <span className="pointer-events-none absolute top-[calc(100%-5px)]" style={{ left: x }} aria-hidden="true">
            {/* The thin pole */}
            <span className={`absolute top-0 left-0 h-[22px] w-0.5 -translate-x-1/2 ${reached ? "bg-success" : "bg-foreground/60"}`} />
            {waveAt !== null && (
                <span className="timeline-flag-green absolute top-0 left-0 h-[22px] w-0.5 -translate-x-1/2 bg-success" style={animate} />
            )}

            {/* The flag at the bottom of the pole. It waves when you reach it */}
            <span
                className={`absolute top-2.5 left-px h-3 w-4 ${waveAt !== null ? "timeline-flag-wave" : ""}`}
                style={animate}
            >
                <CheckeredFlag dark={reached ? "fill-success" : "fill-foreground"} />
                {waveAt !== null && !reached && (
                    <CheckeredFlag dark="fill-success" className="timeline-flag-green" />
                )}
            </span>

            <span
                ref={textRef}
                className="absolute top-2 flex w-max items-center gap-1 text-xs leading-4 text-muted-foreground"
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
