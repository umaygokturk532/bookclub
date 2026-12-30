import { CalendarCheck, CalendarSearch } from "lucide-react";

interface PlanChoiceProps {
    onKnowTime: () => void;
    onFindTime: () => void;
}

// The two ways to plan a meeting, as big simple cards
function PlanChoice({ onKnowTime, onFindTime }: PlanChoiceProps) {
    const card =
        "flex w-full cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-4 text-left hover:border-primary hover:bg-secondary/40 focus-visible:outline-2 focus-visible:outline-ring";
    return (
        <div className="flex flex-col gap-3">
            <button type="button" className={card} onClick={onKnowTime}>
                <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <span>
                    <span className="block font-semibold">I know the time</span>
                    <span className="block text-sm text-muted-foreground">Pick the day and time yourself.</span>
                </span>
            </button>
            <button type="button" className={card} onClick={onFindTime}>
                <CalendarSearch className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <span>
                    <span className="block font-semibold">Find a time together</span>
                    <span className="block text-sm text-muted-foreground">
                        Pick a few days and let everyone say what works.
                    </span>
                </span>
            </button>
        </div>
    );
}

export default PlanChoice;
