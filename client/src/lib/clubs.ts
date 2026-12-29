import { apiRequest } from "@/lib/api";
import { describeProgress, hasStarted } from "@/lib/progress";
import type {
    BookActivity,
    ClubDetails,
    ClubInvite,
    ClubMember,
    ClubSummary,
    CurrentBook,
} from "@/types/club";

// What the server sends for each club right now
interface ClubResponse {
    id: string;
    name: string;
    description: string | null;
    members: ClubMember[];
    currentBooks: CurrentBook[];
    // The newest comment without a place. Optional, because an older server doesn't send it
    lastComment?: { text: string; memberName: string } | null;
    // The date of the soonest coming meeting. Optional, because an older server doesn't send it
    nextMeeting?: string | null;
    nextMeetingEveryoneGoing?: boolean;
}

export interface CreatedClub {
    id: string;
    name: string;
    inviteCode: string;
}

// "Page 120 of 448" or "Chapter 12 of 24" for the first book,
// or null if you haven't started or have already finished
function getYourPlace(book?: CurrentBook) {
    // ?? []: an older server doesn't send readers yet
    const you = (book?.readers ?? []).find((reader) => reader.isYou);
    if (!you || you.shelf === "FINISHED" || !hasStarted(you)) return null;

    return describeProgress(you.progress).text;
}

export async function getClubs(): Promise<ClubSummary[]> {
    const clubs = await apiRequest<ClubResponse[]>("/clubs");

    return clubs.map((club) => ({
        ...club,
        yourPlace: getYourPlace(club.currentBooks.at(0)),
        // Only comments without a place, so the card never spoils a book
        line: club.lastComment
            ? { type: "comment" as const, text: club.lastComment.text, memberName: club.lastComment.memberName }
            : null,
        nextMeeting: club.nextMeeting ?? null,
        nextMeetingEveryoneGoing: club.nextMeetingEveryoneGoing ?? false,
    }));
}

// New comments in all your clubs. If it fails, or an older server doesn't have it,
// we give back an empty list: no error, the page just shows nothing new
export function getActivity() {
    return apiRequest<BookActivity[]>("/clubs/activity")
        .then((data) => (Array.isArray(data) ? data : []))
        .catch(() => [] as BookActivity[]);
}

export function getClub(id: string) {
    return apiRequest<ClubDetails>(`/clubs/${id}`);
}

export function createClub(name: string, description: string) {
    return apiRequest<CreatedClub>("/clubs", "POST", { name, description });
}

export function getInvite(code: string) {
    return apiRequest<ClubInvite>(`/clubs/invite/${encodeURIComponent(code)}`);
}

export function joinClub(code: string) {
    return apiRequest("/clubs/join", "POST", { code });
}

export function updateClub(id: string, name: string, description: string) {
    return apiRequest<Pick<ClubDetails, "name" | "description">>(`/clubs/${id}`, "PATCH", {
        name,
        description,
    });
}

export function deleteClub(id: string) {
    return apiRequest(`/clubs/${id}`, "DELETE");
}

export function leaveClub(id: string) {
    return apiRequest(`/clubs/${id}/members/me`, "DELETE");
}