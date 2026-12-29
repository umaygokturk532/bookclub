import type { CSSProperties } from "react";
import { MessageCircle } from "lucide-react";

// The confetti colours from FinishedModal: the theme colour, yellow and green
const DROP_COLORS = ["var(--primary)", "#FFD866", "#AEE3D0", "var(--chart-3)", "#FFE38F"];

interface TimelineBurstProps {
    // Where the bubble is, in pixels from the left of the bar
    x: number;
    // How many comments the bubble had. A group gets a few more drops
    count: number;
    isNew: boolean;
    // Milliseconds from now until it starts to swell. It bursts 0.25 seconds later
    delay: number;
}

// A bubble popping: it swells with a small wobble, then bursts. A thin ring grows out of it and
// the drops fly out in all directions, fall a little and fade. Only for the eyes: screen readers
// and clicks go through it. With "reduce motion" the CSS only fades the bubble out
function TimelineBurst({ x, count, isNew, delay }: TimelineBurstProps) {
    const dropCount = count > 1 ? 12 : 8;

    return (
        <span
            className="pointer-events-none absolute top-0 z-30 flex h-[26px] w-0 items-center justify-center"
            style={{ left: x, "--delay": `${delay}ms` } as CSSProperties}
            aria-hidden="true"
        >
            {/* The bubble itself, swelling and then gone at once */}
            <span
                className={`timeline-swell absolute flex h-[26px] min-w-[26px] items-center justify-center rounded-full border-2 bg-card px-1.5 text-xs font-semibold ${
                    isNew ? "border-primary text-primary" : "border-border text-card-foreground"
                }`}
            >
                {count === 1 ? <MessageCircle className="h-3.5 w-3.5" /> : count > 9 ? "9+" : count}
            </span>

            {/* The tiny stem under the bubble, until it bursts */}
            <span
                className={`timeline-stem absolute top-[26px] h-3 w-0.5 ${isNew ? "bg-primary" : "bg-border"}`}
            />

            {/* The thin ring that grows and fades */}
            <span className="timeline-ring absolute h-[26px] w-[26px] rounded-full border-2 border-primary" />

            {/* The drops, spread around the circle. Upward ones fly less far, so they don't cover
                the text above the bar much. Each one also falls a little at the end */}
            {Array.from({ length: dropCount }, (_, i) => {
                const angle = (i / dropCount) * Math.PI * 2 + 0.3;
                const distance = 26 + (i % 3) * 4;
                const dx = Math.cos(angle) * distance;
                const dy = Math.sin(angle) * distance * (Math.sin(angle) < 0 ? 0.55 : 1);
                return (
                    <span
                        key={i}
                        className="timeline-drop absolute h-1.5 w-1.5 rounded-full"
                        style={
                            {
                                backgroundColor: DROP_COLORS[i % DROP_COLORS.length],
                                "--dx": `${dx.toFixed(1)}px`,
                                "--dy": `${dy.toFixed(1)}px`,
                            } as CSSProperties
                        }
                    />
                );
            })}
        </span>
    );
}

export default TimelineBurst;
