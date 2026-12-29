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

// Suggest another time. Your own suggestion starts with your "Works for me"
export function suggestTime(clubId: string, bookId: string, meetingId: string, startsAt: string) {
    return apiRequest<Meeting>(`${meetingsPath(clubId, bookId)}/${meetingId}/suggestions`, "POST", { startsAt });
}

// "Works for me" (GOING) or "Doesn't work" (CANT). null takes it back
export function voteOnTime(
    clubId: string,
    bookId: string,
    meetingId: string,
    suggestionId: string,
    vote: MeetingAnswer | null
) {
    const path = `${meetingsPath(clubId, bookId)}/${meetingId}/suggestions/${suggestionId}/vote`;
    return vote ? apiRequest<Meeting>(path, "PUT", { answer: vote }) : apiRequest<Meeting>(path, "DELETE");
}

export function removeSuggestion(clubId: string, bookId: string, meetingId: string, suggestionId: string) {
    return apiRequest<Meeting>(`${meetingsPath(clubId, bookId)}/${meetingId}/suggestions/${suggestionId}`, "DELETE");
}

// Moves the meeting to a suggested time
export function moveToSuggestedTime(clubId: string, bookId: string, meetingId: string, suggestionId: string) {
    return apiRequest<Meeting>(
        `${meetingsPath(clubId, bookId)}/${meetingId}/suggestions/${suggestionId}/use`,
        "POST"
    );
}

// The ids of your unseen meeting alerts for this book, to mark them as seen later
export function getMeetingNoticeIds(clubId: string, bookId: string) {
    return apiRequest<{ ids: string[] }>(`${meetingsPath(clubId, bookId)}/notices`);
}

export function markMeetingNoticesSeen(clubId: string, bookId: string, ids: string[]) {
    return apiRequest(`${meetingsPath(clubId, bookId)}/notices/seen`, "PUT", { ids });
}

// The browser's date and time fields need "2027-01-10" and "19:00", in your own time zone
const pad = (n: number) => String(n).padStart(2, "0");
export function toDateValue(date: Date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
export function toTimeValue(date: Date) {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// A week from today at 19:00, where the forms start
export function getFirstMeetingDate() {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    date.setHours(19, 0, 0, 0);
    return date;
}

const MAX_AHEAD_MS = 2 * 365 * 24 * 60 * 60 * 1000;

// Checks a date and time from the form, the same way as the server.
// Gives back the date, or a red error text
export function readMeetingTime(date: string, time: string): { startsAt: Date } | { error: string } {
    // "2027-01-10T19:00" is read in your own time zone
    const startsAt = new Date(`${date}T${time}`);
    if (!date || !time || Number.isNaN(startsAt.getTime())) return { error: "Pick a date and a time." };
    if (startsAt.getTime() <= Date.now()) return { error: "Pick a time in the future." };
    if (startsAt.getTime() > Date.now() + MAX_AHEAD_MS) return { error: "Pick a date within the next 2 years." };
    return { startsAt };
}
