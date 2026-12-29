import { Check } from "lucide-react";

// A small round green check, for "Everyone's in!" and for a time that works for everyone.
// The check uses the page's background colour, so it's easy to see in light and dark mode
function GreenCheck({ className = "h-5 w-5" }: { className?: string }) {
    return (
        <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-success text-background ${className}`}>
            <Check className="h-3/5 w-3/5" strokeWidth={3} aria-hidden="true" />
        </span>
    );
}

export default GreenCheck;
