import { ChevronDown } from "lucide-react";
import { cn } from "cn";

// The same height, text size, corners and focus ring as the inputs, but no border until you
// focus it, so it reads like a word in the sentence. 16px text on phones (text-base),
// so iPhones don't zoom in. field-sizing-content makes it only as wide as the word,
// in browsers that know it. scheme-dark makes the open list dark in dark mode
const selectClass =
    "h-9 cursor-pointer appearance-none rounded-lg border border-transparent bg-transparent py-1 pr-5 pl-1.5 text-base font-medium outline-none field-sizing-content scheme-light hover:bg-secondary focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:scheme-dark";

interface UnitSelectProps<T extends string> {
    // The name screen readers say, for example "Track by"
    label: string;
    value: T;
    options: { value: T; name: string }[];
    onChange: (value: T) => void;
    // Changes some of the styles, for example inside the comment box's pill
    className?: string;
}

// A small dropdown that looks like a word in the text: "[Page v] 144 of 320".
// Used in the progress box and in the discussion's write box
function UnitSelect<T extends string>({ label, value, options, onChange, className }: UnitSelectProps<T>) {
    return (
        <div className="relative shrink-0">
            <select
                aria-label={label}
                value={value}
                onChange={(e) => onChange(e.target.value as T)}
                className={cn(selectClass, className)}
            >
                {options.map((option) => (
                    // The theme colours keep the open list easy to read in dark mode
                    <option key={option.value} value={option.value} className="bg-card text-card-foreground">
                        {option.name}
                    </option>
                ))}
            </select>
            {/* Our own small arrow, close to the word. Clicks go through it to the select */}
            <ChevronDown
                className="pointer-events-none absolute top-1/2 right-1 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
            />
        </div>
    );
}

export default UnitSelect;
