import type { Prisma } from "../generated/prisma/client.js";
import {
    describeForReader,
    getDistanceForReader,
    getReaderPercent,
    getSortPercent,
    type ChapterMap,
    type CommentPlace,
    type ReaderCopy,
} from "./places.js";
import { prisma } from "./prisma.js";

// How a meeting is sent to the browser. The book page's routes and the calendar both use this,
// so a meeting looks the same everywhere

// Never send emails to other members
export const person = { select: { id: true, name: true, image: true } } as const;

// A meeting with its answers and its suggestions. Suggestions in the past aren't loaded
export function withDetails() {
    return {
        // Who planned it: only id, name and image
        createdBy: person,
        answers: { include: { user: person } },
        suggestions: {
            where: { startsAt: { gt: new Date() } },
            orderBy: { startsAt: "asc" },
            include: { createdBy: person, votes: { include: { user: person } } },
        },
    } satisfies Prisma.MeetingInclude;
}
export type MeetingWithDetails = Prisma.MeetingGetPayload<{ include: ReturnType<typeof withDetails> }>;
// Your own copy of the book and the known chapters, for "read up to" in your own unit
export type ReaderContext = { copy: ReaderCopy | null; knownOf: (total: number | null) => ChapterMap };
export type Person = { id: string; name: string; image: string | null };

// The club's current members. Only they count: someone who left isn't shown any more
export async function getMembers(clubId: string): Promise<Person[]> {
    const memberships = await prisma.membership.findMany({
        where: { clubId },
        orderBy: { joinedAt: "asc" },
        select: { user: person },
    });
    return memberships.map((m) => m.user);
}

// Everyone can when every current member said yes, and the club has at least 2 members
function isEveryone(members: Person[], yes: Person[]) {
    return members.length >= 2 && members.every((m) => yes.some((p) => p.id === m.id));
}

// The reading goal for the progress bar and the goal block: its exact percent in the book, and
// how far you are on the way to it (0 to 1). progress is null if we don't know where you are.
// "Reached" uses the same rule as getDistanceForReader, so they always agree
function getGoal(place: CommentPlace, copy: ReaderCopy | null, forPlace: ChapterMap, forReader: ChapterMap) {
    const percent = getSortPercent(place, forPlace);
    const distance = getDistanceForReader(place, copy, forPlace, forReader);
    if (distance?.reached) return { percent, progress: 1 };
    if (!copy || copy.shelf === "TO_READ") return { percent, progress: null };

    const readerPercent = getReaderPercent(copy, forReader);
    if (readerPercent === null) return { percent, progress: null };
    // Not reached yet, so never quite full
    return { percent, progress: percent > 0 ? Math.min(0.99, readerPercent / percent) : 1 };
}

// What we send for a meeting: who's going, who can't and who hasn't answered, your own answer,
// if you can change it, "read up to" in your own unit, and the other times people suggested
export function toMeeting(
    meeting: MeetingWithDetails,
    yourId: string,
    isOwner: boolean,
    context: ReaderContext,
    members: Person[]
) {
    const isMember = (id: string) => members.some((m) => m.id === id);
    const answers = meeting.answers.filter((a) => isMember(a.userId));
    const going = answers.filter((a) => a.answer === "GOING").map((a) => a.user);
    const cant = answers.filter((a) => a.answer === "CANT").map((a) => a.user);
    // The person who made it, or the club's owner
    const canEdit = meeting.createdById === yourId || isOwner;

    const { placeUnit, placeNumber, placeTotal, placePercent } = meeting;
    const place =
        placeUnit && placeNumber !== null && placeTotal !== null
            ? { unit: placeUnit, number: placeNumber, total: placeTotal, percent: placePercent }
            : null;
    const copy = context.copy as ReaderCopy | null;
    const known = place && {
        forPlace: context.knownOf(place.total),
        forReader: context.knownOf(copy?.totalChapters ?? null),
    };

    return {
        id: meeting.id,
        startsAt: meeting.startsAt,
        location: meeting.location,
        // As it was written, for editing
        place,
        readerPlace: place && known ? describeForReader(place, copy, known.forPlace, known.forReader) : null,
        distance: place && known ? getDistanceForReader(place, copy, known.forPlace, known.forReader) : null,
        // For the reading goal block and the flag on the progress bar
        goal: place && known ? getGoal(place, copy, known.forPlace, known.forReader) : null,
        // null when that person deleted their account or left the club
        plannedBy: meeting.createdBy && isMember(meeting.createdBy.id) ? meeting.createdBy : null,
        going,
        cant,
        noAnswer: members.filter((m) => !answers.some((a) => a.userId === m.id)),
        everyoneGoing: isEveryone(members, going),
        yourAnswer: answers.find((a) => a.userId === yourId)?.answer ?? null,
        canEdit,
        suggestions: meeting.suggestions.map((s) => {
            const votes = s.votes.filter((v) => isMember(v.userId));
            const works = votes.filter((v) => v.answer === "GOING").map((v) => v.user);
            return {
                id: s.id,
                startsAt: s.startsAt,
                by: s.createdBy,
                works,
                doesnt: votes.filter((v) => v.answer === "CANT").map((v) => v.user),
                yourVote: votes.find((v) => v.userId === yourId)?.answer ?? null,
                // The person who suggested it, the planner and the club's owner
                canRemove: s.createdById === yourId || canEdit,
                everyoneWorks: isEveryone(members, works),
            };
        }),
    };
}
