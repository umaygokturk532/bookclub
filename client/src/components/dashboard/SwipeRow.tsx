import type { ReactNode } from "react";

interface SwipeRowProps {
    // How the items are laid out on big screens, for example "lg:grid-cols-4"
    className: string;
    children: ReactNode;
}

// Small screens: one row you can swipe sideways. Big screens: a normal grid.
// pt-3 with -mt-3 leaves room above the cards, so a club card's bubble isn't cut off
// by the scrolling row, without moving anything
function SwipeRow({ className, children }: SwipeRowProps) {
    return (
        <div
            className={`-mx-6 -mt-3 -mb-16 flex snap-x snap-mandatory scroll-px-6 gap-5 overflow-x-auto px-6 pt-3 pb-16 *:w-[84%] *:shrink-0 *:snap-start sm:*:w-[45%] lg:m-0 lg:grid lg:overflow-visible lg:p-0 lg:*:w-auto ${className}`}
        >
            {children}
        </div>
    );
}

export default SwipeRow;