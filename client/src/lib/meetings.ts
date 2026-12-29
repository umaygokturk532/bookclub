import { apiRequest } from "@/lib/api";
import type { Meeting, MeetingAnswer, MeetingInput } from "@/types/meeting";

function meetingsPath(clubId: string, bookId: string) {
    return `/clubs/${clubId}/books/${bookId}/meetings`;
}

// The coming meetings, soonest first
export function getMeetings(clubId: string, bookId: string) {
    return apiRequest<Meeting[]>(meetingsPath(clubId, bookId));
}

export function createMeeting(clubId: string, bookId: string, meeting: MeetingInput) {
    return apiRequest<Meeting>(meetingsPath(clubId, bookId), "POST", meeting);
}

export function updateMeeting(clubId: string, bookId: string, meetingId: string, meeting: MeetingInput) {
    return apiRequest<Meeting>(`${meetingsPath(clubId, bookId)}/${meetingId}`, "PATCH", meeting);
}

export function cancelMeeting(clubId: string, bookId: string, meetingId: string) {
    return apiRequest(`${meetingsPath(clubId, bookId)}/${meetingId}`, "DELETE");
}

// Your own answer. null takes it back
export function answerMeeting(clubId: string, bookId: string, meetingId: string, answer: MeetingAnswer | null) {
    const path = `${meetingsPath(clubId, bookId)}/${meetingId}/answer`;
    return answer ? apiRequest<Meeting>(path, "PUT", { answer }) : apiRequest<Meeting>(path, "DELETE");
}

// The date of a meeting, the same everywhere: "Today at 19:00", "Tomorrow at 19:00" or
// "Sun, 10 Jan at 19:00", in your own time zone. The time uses your browser's own 12 or 24
// hour style. withTime: false gives only the day, for the club cards
export function formatMeetingTime(date: string, withTime = true) {
    const meeting = new Date(date);
    const now = new Date();

    // Whole days between the two dates. Math.round handles the clock changing in spring and autumn
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((startOfDay(meeting) - startOfDay(now)) / (24 * 60 * 60 * 1000));

    let day: string;
    if (days === 0) day = "Today";
    else if (days === 1) day = "Tomorrow";
    else {
        const weekday = meeting.toLocaleDateString("en-GB", { weekday: "short" });
        const sameYear = meeting.getFullYear() === now.getFullYear();
        const date = meeting.toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: sameYear ? undefined : "numeric",
        });
        day = `${weekday}, ${date}`;
    }

    if (!withTime) return day;
    // undefined: the browser's own language and clock style
    const time = meeting.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    return `${day} at ${time}`;
}
