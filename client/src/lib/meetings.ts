import { apiRequest } from "@/lib/api";
import type {
    CalendarMeeting,
    Meeting,
    MeetingAnswer,
    MeetingInput,
    MeetingPerson,
    MeetingSuggestion,
} from "@/types/meeting";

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

// Where the forms start: a week from today at 19:00, or the day you chose at 19:00
export function getFirstMeetingDate(day?: Date) {
    const date = day ? new Date(day) : new Date();
    if (!day) date.setDate(date.getDate() + 7);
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

// The meetings of all your clubs (or only one club) between from and to, soonest first.
// At most 62 days at once
export function getCalendarMeetings(from: Date, to: Date, clubId?: string) {
    const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
    if (clubId) params.set("clubId", clubId);
    return apiRequest<CalendarMeeting[]>(`/meetings?${params}`);
}

// Opening a meeting in the calendar marks its alerts as seen
export function markMeetingSeen(meetingId: string) {
    return apiRequest(`/meetings/${meetingId}/notices/seen`, "PUT");
}

// A meeting is over 3 hours after it starts
export const MEETING_LENGTH_MS = 3 * 60 * 60 * 1000;

export function isOver(meeting: Meeting) {
    return new Date(meeting.startsAt).getTime() + MEETING_LENGTH_MS < Date.now();
}

// How a meeting looks in the calendar, from what matters most
export type MeetingLook = "everyone" | "going" | "open" | "cant";

export function getMeetingLook(meeting: Meeting): MeetingLook {
    if (meeting.everyoneGoing) return "everyone";
    if (meeting.yourAnswer === "GOING") return "going";
    if (meeting.yourAnswer === "CANT") return "cant";
    return "open";
}

// The same in words, for screen readers and the legend
export const lookNames: Record<MeetingLook, string> = {
    everyone: "Everyone's going",
    going: "You're going",
    open: "You haven't answered",
    cant: "You can't come",
};

// The meeting after you answer, before the server says so. Clicking your own answer again takes it back
export function withAnswer<T extends Meeting>(meeting: T, me: MeetingPerson, choice: MeetingAnswer): T {
    const newAnswer = meeting.yourAnswer === choice ? null : choice;
    const others = (list: MeetingPerson[]) => list.filter((p) => p.id !== me.id);
    return {
        ...meeting,
        yourAnswer: newAnswer,
        going: newAnswer === "GOING" ? [...others(meeting.going), me] : others(meeting.going),
        cant: newAnswer === "CANT" ? [...others(meeting.cant), me] : others(meeting.cant),
        noAnswer: newAnswer ? meeting.noAnswer?.filter((p) => p.id !== me.id) : meeting.noAnswer,
    };
}

// The meeting after you vote on a suggested time, before the server says so
export function withVote<T extends Meeting>(meeting: T, suggestion: MeetingSuggestion, me: MeetingPerson, choice: MeetingAnswer): T {
    const newVote = suggestion.yourVote === choice ? null : choice;
    const others = (list: MeetingPerson[]) => list.filter((p) => p.id !== me.id);
    const changed: MeetingSuggestion = {
        ...suggestion,
        yourVote: newVote,
        works: newVote === "GOING" ? [...others(suggestion.works), me] : others(suggestion.works),
        doesnt: newVote === "CANT" ? [...others(suggestion.doesnt), me] : others(suggestion.doesnt),
    };
    return { ...meeting, suggestions: meeting.suggestions?.map((s) => (s.id === suggestion.id ? changed : s)) };
}

// A short day for the finish flag: "Today", "Tomorrow" or "6 Jan", without the weekday or year
export function formatShortDay(date: string) {
    const day = formatMeetingTime(date, false);
    if (day === "Today" || day === "Tomorrow") return day;
    return new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

// "52 pages to go", "3 chapters to go" or "12% to go"
export function describeDistance(distance: { left: number; unit: "PAGES" | "CHAPTERS" | "PERCENT" }) {
    if (distance.unit === "PERCENT") return `${distance.left}% to go`;
    const word = distance.unit === "PAGES" ? "page" : "chapter";
    return `${distance.left} ${word}${distance.left === 1 ? "" : "s"} to go`;
}
