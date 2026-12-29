import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { addDays, dayKey, getMonthDays, getWeekStart, startOfMonth } from "@/lib/calendar";
import { useMeetingEvent } from "@/lib/meeting-events";
import { getCalendarMeetings, isOver, MEETING_LENGTH_MS } from "@/lib/meetings";
import type { CalendarMeeting } from "@/types/meeting";

// How many meetings "Coming up" shows
const COMING_UP = 5;
// "Coming up" looks this far ahead, the most the server gives at once
const LOOK_AHEAD_DAYS = 62;

// The meetings for one month of the calendar, and the next ones for "Coming up".
// clubId: only that club's (the club's page). Leave out for all your clubs ("My meetings")
export function useCalendar(clubId?: string) {
    const [weekStart] = useState(getWeekStart);
    const [month, setMonth] = useState(() => startOfMonth(new Date()));
    // The loaded month. When you go to another month, the old one stays on the screen until
    // the new one has loaded
    const [loaded, setLoaded] = useState<{ key: string; meetings: CalendarMeeting[] } | null>(null);
    const [upcoming, setUpcoming] = useState<CalendarMeeting[] | null>(null);
    const [error, setError] = useState("");
    // An older server doesn't have the calendar
    const [unsupported, setUnsupported] = useState(false);

    const days = getMonthDays(month, weekStart);
    const monthKey = dayKey(month);

    const loadMonth = useCallback(() => {
        const monthDays = getMonthDays(month, weekStart);
        const key = dayKey(month);
        const from = monthDays[0];
        const to = addDays(monthDays[monthDays.length - 1], 1);

        getCalendarMeetings(from, to, clubId)
            .then((meetings) => {
                setLoaded({ key, meetings });
                setError("");
            })
            .catch((err: Error) => {
                if (err instanceof ApiError && err.status === 404) setUnsupported(true);
                else setError(err.message);
            });
    }, [month, weekStart, clubId]);

    // The next meetings, also from later months. Meetings that are over aren't coming up
    const loadUpcoming = useCallback(() => {
        const from = new Date(Date.now() - MEETING_LENGTH_MS);
        const to = new Date(from.getTime() + LOOK_AHEAD_DAYS * 24 * 60 * 60 * 1000);
        getCalendarMeetings(from, to, clubId)
            .then((meetings) => setUpcoming(meetings.filter((m) => !isOver(m)).slice(0, COMING_UP)))
            .catch(() => setUpcoming([]));
    }, [clubId]);

    useEffect(() => {
        loadMonth();
    }, [loadMonth]);

    useEffect(() => {
        loadUpcoming();
    }, [loadUpcoming]);

    // Loads everything again. After any change here or somewhere else on the page
    function reload() {
        loadMonth();
        loadUpcoming();
    }
    useMeetingEvent("meetings-changed", reload);

    return {
        weekStart,
        month,
        setMonth,
        days,
        // The old month's meetings while the new one loads
        meetings: loaded?.meetings ?? null,
        isLoading: loaded?.key !== monthKey,
        upcoming,
        error,
        unsupported,
        reload,
    };
}
