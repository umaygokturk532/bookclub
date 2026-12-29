import { toDateValue } from "@/lib/meetings";

// Dates for the calendar. Every day is made with new Date(year, month, day), which is midnight
// in your own time zone, also around the clock change in spring and autumn

// The day the week starts on in your browser's language: 0 is Sunday, 1 is Monday.
// Not every browser knows it, then it's Monday
export function getWeekStart() {
    try {
        const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
            getWeekInfo?: () => { firstDay: number };
            weekInfo?: { firstDay: number };
        };
        const firstDay = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay;
        // firstDay is 1 for Monday up to 7 for Sunday
        if (firstDay) return firstDay % 7;
    } catch {
        // An unknown language: Monday
    }
    return 1;
}

// The first day of the month a date is in
export function startOfMonth(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function addMonths(month: Date, count: number) {
    return new Date(month.getFullYear(), month.getMonth() + count, 1);
}

export function addDays(day: Date, count: number) {
    return new Date(day.getFullYear(), day.getMonth(), day.getDate() + count);
}

// A day as "2027-01-10", to compare days and find them on the screen
export function dayKey(date: Date) {
    return toDateValue(date);
}

// All days on the month's page: whole weeks, from the week start before the 1st
// to the end of the week with the last day
export function getMonthDays(month: Date, weekStart: number) {
    const first = startOfMonth(month);
    const start = addDays(first, -((first.getDay() - weekStart + 7) % 7));
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const end = addDays(last, (weekStart + 6 - last.getDay() + 7) % 7);

    const days: Date[] = [];
    for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
    return days;
}

// "January 2027"
export function formatMonth(month: Date) {
    return month.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

// "19:00" or "7:00 PM", in your browser's own style
export function formatTime(date: string) {
    return new Date(date).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
