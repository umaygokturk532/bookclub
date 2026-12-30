import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addMonths, dayKey, formatMonth, getMonthDays, getWeekStart, startOfMonth } from "@/lib/calendar";

interface DayPickerProps {
    // The chosen days, as "2027-01-10"
    selected: string[];
    onChange: (selected: string[]) => void;
}

// A small month where you tap days on and off. Only from today to 3 months ahead
function DayPicker({ selected, onChange }: DayPickerProps) {
    const [weekStart] = useState(getWeekStart);
    const today = new Date();
    const firstMonth = startOfMonth(today);
    const lastMonth = addMonths(firstMonth, 3);
    const lastKey = dayKey(new Date(today.getFullYear(), today.getMonth() + 3, today.getDate()));
    const todayKey = dayKey(today);
    // Start on the month of the first chosen day, or this month
    const [month, setMonth] = useState(() => {
        const first = [...selected].sort()[0];
        if (!first) return firstMonth;
        const [y, m] = first.split("-").map(Number);
        return new Date(y, m - 1, 1);
    });

    const days = getMonthDays(month, weekStart);

    function toggle(key: string) {
        onChange(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]);
    }

    return (
        <div>
            <div className="mb-2 flex items-center justify-between">
                <span className="font-serif font-semibold">{formatMonth(month)}</span>
                <div className="flex gap-1">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Previous month"
                        disabled={month <= firstMonth}
                        onClick={() => setMonth(addMonths(month, -1))}
                    >
                        <ChevronLeft />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Next month"
                        disabled={month >= lastMonth}
                        onClick={() => setMonth(addMonths(month, 1))}
                    >
                        <ChevronRight />
                    </Button>
                </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground" aria-hidden="true">
                {days.slice(0, 7).map((day) => (
                    <span key={day.getDay()}>{day.toLocaleDateString("en-GB", { weekday: "narrow" })}</span>
                ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1" role="group" aria-label={`Days in ${formatMonth(month)}`}>
                {days.map((day) => {
                    const key = dayKey(day);
                    const isOn = selected.includes(key);
                    const inMonth = day.getMonth() === month.getMonth();
                    // Only from today to 3 months ahead
                    const canPick = inMonth && key >= todayKey && key <= lastKey;
                    if (!inMonth) return <span key={key} />;
                    return (
                        <button
                            key={key}
                            type="button"
                            disabled={!canPick}
                            aria-pressed={isOn}
                            aria-label={day.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
                            onClick={() => toggle(key)}
                            className={`h-9 cursor-pointer rounded-lg text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:text-muted-foreground/40 ${
                                isOn ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-secondary"
                            } ${key === todayKey && !isOn ? "ring-1 ring-primary/60" : ""}`}
                        >
                            {day.getDate()}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export default DayPicker;
