import { apiRequest } from "@/lib/api";
import type { Meeting } from "@/types/meeting";
import type { CalendarPoll, MeetingPoll, PollAnswer, PollInput } from "@/types/poll";

function pollPath(clubId: string, bookId: string) {
    return `/clubs/${clubId}/books/${bookId}/poll`;
}

// The open "find a time" poll for this book, or null
export function getPoll(clubId: string, bookId: string) {
    return apiRequest<MeetingPoll | null>(pollPath(clubId, bookId));
}

export function createPoll(clubId: string, bookId: string, input: PollInput) {
    return apiRequest<MeetingPoll>(pollPath(clubId, bookId), "POST", input);
}

export function updatePoll(clubId: string, bookId: string, input: PollInput) {
    return apiRequest<MeetingPoll>(pollPath(clubId, bookId), "PATCH", input);
}

export function stopPoll(clubId: string, bookId: string) {
    return apiRequest(pollPath(clubId, bookId), "DELETE");
}

// All your marks at once. Times you leave out don't work for you
export function savePollAnswers(clubId: string, bookId: string, votes: { optionId: string; answer: PollAnswer }[]) {
    return apiRequest<MeetingPoll>(`${pollPath(clubId, bookId)}/answers`, "PUT", { votes });
}

// Makes a time the meeting. Gives back the new meeting
export function setPollTime(clubId: string, bookId: string, optionId: string) {
    return apiRequest<Meeting>(`${pollPath(clubId, bookId)}/options/${optionId}/set`, "POST");
}

// The open polls of all your clubs (or one club), for the calendars
export function getCalendarPolls(clubId?: string) {
    return apiRequest<CalendarPoll[]>(`/meetings/polls${clubId ? `?clubId=${clubId}` : ""}`);
}
