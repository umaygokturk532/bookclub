import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addDays, addMonths, dayKey, formatMonth, formatTime, startOfMonth } from "@/lib/calendar";
import { formatMeetingTime, getMeetingLook, isOver, lookNames, type MeetingLook } from "@/lib/meetings";
import type { CalendarMeeting } from "@/types/meeting";

// More than this many meetings on a day: "+2 more"
const MAX_BUBBLES = 2;

// How a meeting looks, as a bubble on wide screens and as a dot on phones
const bubbleLooks: Record<MeetingLook, string> = {
    everyone: "border border-success bg-success/15 text-foreground",
    going: "border border-primary/40 bg-primary/15 text-foreground",
    open: "border border-dashed border-muted-foreground/70 text-foreground",
    cant: "border border-transparent bg-secondary text-muted-foreground line-through",
};
const dotLooks: Record<MeetingLook, string> = {
    everyone: "bg-success",
    going: "bg-primary",
    open: "border border-dashed border-muted-foreground",
    cant: "bg-muted-foreground/40",
};

// What screen readers hear for a meeting: when, what, and how it looks in words
function describeMeeting(meeting: CalendarMeeting, showClub: boolean) {
    const what = showClub ? `${meeting.club.name}, ${meeting.book.title}` : meeting.book.title;
    const over = isOver(meeting) ? ", over" : "";
    return `${formatMeetingTime(meeting.startsAt)}, ${what}. ${lookNames[getMeetingLook(meeting)]}${over}`;
}

// The small key under the calendar for the four looks
export function CalendarLegend() {
    return (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            {(Object.keys(lookNames) as MeetingLook[]).map((look) => (
                <li key={look} className="flex items-center gap-1.5">
                    <span className={`h-3 w-5 rounded ${bubbleLooks[look]}`} aria-hidden="true" />
                    {lookNames[look]}
                </li>
            ))}
        </ul>
    );
}

interface MonthCalendarProps {
    month: Date;
    days: Date[];
    // null while the first month loads
    meetings: CalendarMeeting[] | null;
    error: string;
    onRetry: () => void;
    // "My meetings" shows the club's name, the club's page shows the book's title
    showClub: boolean;
    selectedKey: string | null;
    onMonthChange: (month: Date) => void;
    onSelectDay: (day: Date) => void;
    onOpenMeeting: (meeting: CalendarMeeting) => void;
    // A small plus on future days, to plan a meeting on that day
    onPlanDay: (day: Date) => void;
}

// One month, made with a simple CSS grid. A meeting is a small bubble in its day on wide
// screens, and a dot on phones. The arrow keys move between days, and Enter opens a day
function MonthCalendar({
    month,
    days,
    meetings,
    error,
    onRetry,
    showClub,
    selectedKey,
    onMonthChange,
    onSelectDay,
    onOpenMeeting,
    onPlanDay,
}: MonthCalendarProps) {
    const gridRef = useRef<HTMLDivElement>(null);
    const todayKey = dayKey(new Date());
    // The day the keyboard is on. Only that day can be reached with Tab
    const [focusKey, setFocusKey] = useState<string | null>(null);
    // True right after an arrow key, so we move the focus to the new day
    const movedByKey = useRef(false);

    const monthDays = days.filter((d) => d.getMonth() === month.getMonth());
    const fallbackKey = monthDays.some((d) => dayKey(d) === todayKey) ? todayKey : dayKey(monthDays[0]);
    const activeKey =
        focusKey && days.some((d) => dayKey(d) === focusKey) ? focusKey : (selectedKey ?? fallbackKey);

    // The meetings of each day, soonest first
    const byDay = new Map<string, CalendarMeeting[]>();
    for (const meeting of meetings ?? []) {
        const key = dayKey(new Date(meeting.startsAt));
        byDay.set(key, [...(byDay.get(key) ?? []), meeting]);
    }

    // After an arrow key, the focus goes to the new day (also when the month changed)
    useEffect(() => {
        if (!movedByKey.current) return;
        movedByKey.current = false;
        gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${activeKey}"]`)?.focus();
    }, [activeKey, month]);

    function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
        const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
        const step = steps[e.key];
        const current = (e.target as HTMLElement).dataset.day;
        if (step === undefined || !current) return;

        e.preventDefault();
        const [y, m, d] = current.split("-").map(Number);
        const next = addDays(new Date(y, m - 1, d), step);
        movedByKey.current = true;
        setFocusKey(dayKey(next));
        // Moving past the month's edge shows the next or previous month
        if (next.getMonth() !== month.getMonth() || next.getFullYear() !== month.getFullYear()) {
            onMonthChange(startOfMonth(next));
        }
    }

    // The weekday names, starting on the browser's week start
    const weekdays = Array.from({ length: 7 }, (_, i) => days[i]);

    return (
        <div>
            <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-serif text-xl font-semibold" aria-live="polite">
                    {formatMonth(month)}
                </h3>
                <div className="flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Previous month"
                        onClick={() => onMonthChange(addMonths(month, -1))}
                    >
                        <ChevronLeft />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Next month"
                        onClick={() => onMonthChange(addMonths(month, 1))}
                    >
                        <ChevronRight />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => onMonthChange(startOfMonth(new Date()))}>
                        Today
                    </Button>
                </div>
            </div>

            {error ? (
                <div className="rounded-xl border border-border p-6 text-center">
                    <p className="mb-4 text-sm">{error}</p>
                    <Button size="lg" variant="outline" onClick={onRetry}>
                        Try again
                    </Button>
                </div>
            ) : !meetings ? (
                <div className="h-80 animate-pulse rounded-xl bg-secondary/60" aria-label="Loading the calendar" />
            ) : (
                // A group of day buttons. The arrow keys move between them
                <div role="group" aria-label={formatMonth(month)} onKeyDown={handleKeyDown}>
                    <div className="grid grid-cols-7 pb-1 text-center text-xs text-muted-foreground" aria-hidden="true">
                        {weekdays.map((day) => (
                            <span key={day.getDay()}>
                                <abbr title={day.toLocaleDateString("en-GB", { weekday: "long" })} className="no-underline">
                                    <span className="sm:hidden">{day.toLocaleDateString("en-GB", { weekday: "narrow" })}</span>
                                    <span className="hidden sm:inline">{day.toLocaleDateString("en-GB", { weekday: "short" })}</span>
                                </abbr>
                            </span>
                        ))}
                    </div>

                    {/* gap-px on a border-coloured background draws the thin lines between days */}
                    <div ref={gridRef} className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-border bg-border">
                        {days.map((day) => {
                            const key = dayKey(day);
                            const dayMeetings = byDay.get(key) ?? [];
                            const isToday = key === todayKey;
                            const isOtherMonth = day.getMonth() !== month.getMonth();
                            const isSelected = key === selectedKey;
                            const isFuture = key >= todayKey;
                            const count = dayMeetings.length;
                            const label =
                                day.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) +
                                (isToday ? ", today" : "") +
                                (count > 0 ? `, ${count} ${count === 1 ? "meeting" : "meetings"}` : "");

                            return (
                                <div
                                    key={key}
                                    className={`group relative flex h-12 flex-col p-1 sm:h-24 ${
                                        isSelected ? "bg-primary/10" : "bg-card"
                                    }`}
                                >
                                    {/* The whole day is one button: it opens the day's list */}
                                    <button
                                        type="button"
                                        data-day={key}
                                        tabIndex={key === activeKey ? 0 : -1}
                                        aria-label={label}
                                        aria-pressed={isSelected}
                                        onClick={() => {
                                            setFocusKey(key);
                                            onSelectDay(day);
                                        }}
                                        className="absolute inset-0 cursor-pointer hover:bg-secondary/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                                    />

                                    <span
                                        className={`pointer-events-none relative flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                                            isToday
                                                ? "bg-primary font-semibold text-primary-foreground"
                                                : isOtherMonth
                                                  ? "text-muted-foreground/60"
                                                  : ""
                                        }`}
                                        aria-hidden="true"
                                    >
                                        {day.getDate()}
                                    </span>

                                    {/* Wide screens: bubbles with the time and the title or club */}
                                    <div className="pointer-events-none relative mt-0.5 hidden min-w-0 flex-col gap-0.5 sm:flex">
                                        {dayMeetings.slice(0, MAX_BUBBLES).map((meeting) => {
                                            const look = getMeetingLook(meeting);
                                            return (
                                                <button
                                                    key={meeting.id}
                                                    type="button"
                                                    tabIndex={-1}
                                                    aria-label={describeMeeting(meeting, showClub)}
                                                    onClick={() => onOpenMeeting(meeting)}
                                                    className={`pointer-events-auto flex min-w-0 cursor-pointer items-center gap-0.5 rounded-md px-1 py-px text-left text-[11px] leading-tight hover:brightness-95 ${
                                                        bubbleLooks[look]
                                                    } ${isOver(meeting) ? "opacity-50" : ""}`}
                                                >
                                                    {look === "everyone" && (
                                                        <Check className="h-3 w-3 shrink-0 text-success" strokeWidth={3} aria-hidden="true" />
                                                    )}
                                                    <span className="truncate">
                                                        {formatTime(meeting.startsAt)} {showClub ? meeting.club.name : meeting.book.title}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                        {count > MAX_BUBBLES && (
                                            <span className="px-1 text-[11px] text-muted-foreground" aria-hidden="true">
                                                +{count - MAX_BUBBLES} more
                                            </span>
                                        )}
                                    </div>

                                    {/* Phones: only small dots in the same looks */}
                                    <div className="pointer-events-none relative mt-auto flex flex-wrap gap-0.5 sm:hidden" aria-hidden="true">
                                        {dayMeetings.slice(0, 4).map((meeting) => (
                                            <span
                                                key={meeting.id}
                                                className={`h-1.5 w-1.5 rounded-full ${dotLooks[getMeetingLook(meeting)]} ${
                                                    isOver(meeting) ? "opacity-50" : ""
                                                }`}
                                            />
                                        ))}
                                    </div>

                                    {/* A small plus on a future day when you hover over it or choose it */}
                                    {isFuture && (
                                        <button
                                            type="button"
                                            tabIndex={isSelected ? 0 : -1}
                                            aria-label={`Plan a meeting on ${day.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}`}
                                            onClick={() => onPlanDay(day)}
                                            className={`absolute top-1 right-1 hidden h-6 w-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring sm:flex ${
                                                isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                                            }`}
                                        >
                                            <Plus className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
            <CalendarLegend />
        </div>
    );
}

export default MonthCalendar;
