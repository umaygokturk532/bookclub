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

export async function getClubs(): Promise<ClubSummary[]> {
    const clubs = await apiRequest<ClubResponse[]>("/clubs");

    return clubs.map((club) => ({
        ...club,
        // The server doesn't have these yet. We'll remove each line when we build its feature
        yourPlace: null,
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