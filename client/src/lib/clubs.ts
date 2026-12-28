import { apiRequest } from "@/lib/api";
import type {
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
}

export interface CreatedClub {
    id: string;
    name: string;
    inviteCode: string;
}

// "page 120 of 448", or null if you haven't started or have already finished
function getYourPlace(book?: CurrentBook) {
    if (!book?.yourPage || book.finishedByYou) return null;

    const total = book.yourTotalPages ?? book.pageCount;
    return total ? `page ${book.yourPage} of ${total}` : `page ${book.yourPage}`;
}

export async function getClubs(): Promise<ClubSummary[]> {
    const clubs = await apiRequest<ClubResponse[]>("/clubs");

    return clubs.map((club) => ({
        ...club,
        yourPlace: getYourPlace(club.currentBooks.at(0)),
        // The server doesn't have these yet. We'll remove each line when we build its feature
        line: null,
        nextMeeting: null,
    }));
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