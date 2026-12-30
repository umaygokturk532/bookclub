import type { Prisma } from "../generated/prisma/client.js";
import { person, type Person, type ReaderContext } from "./meeting-view.js";
import { describeForReader } from "./places.js";

// How a "find a time" poll is sent to the browser

// A poll with its times (only the ones still coming), the marks on them, and who answered
export function withPollDetails() {
    return {
        createdBy: person,
        options: {
            where: { startsAt: { gt: new Date() } },
            orderBy: { startsAt: "asc" },
            include: { votes: { include: { user: person } } },
        },
        replies: { select: { userId: true } },
    } satisfies Prisma.MeetingPollInclude;
}
export type PollWithDetails = Prisma.MeetingPollGetPayload<{ include: ReturnType<typeof withPollDetails> }>;
type PollOption = PollWithDetails["options"][number];

// Who can come to one time: Works and If needed, only current members
function getCanCome(option: PollOption, members: Person[]) {
    const isMember = (id: string) => members.some((m) => m.id === id);
    const votes = option.votes.filter((v) => isMember(v.userId));
    return {
        works: votes.filter((v) => v.answer === "WORKS").map((v) => v.user),
        ifNeeded: votes.filter((v) => v.answer === "IF_NEEDED").map((v) => v.user),
    };
}

// It works for every current member (Works or If needed), and the club has at least 2 members
export function worksForEveryone(option: PollOption, members: Person[]) {
    const { works, ifNeeded } = getCanCome(option, members);
    const canCome = [...works, ...ifNeeded];
    return members.length >= 2 && members.every((m) => canCome.some((p) => p.id === m.id));
}

// THE BEST TIME: the most people who can come (Works and If needed together), then the most
// "Works", then the earliest. Only current members count. null when nobody can come to any time
export function getBestOption(options: PollOption[], members: Person[]) {
    const ranked = options
        .map((option) => {
            const { works, ifNeeded } = getCanCome(option, members);
            return { option, canCome: works.length + ifNeeded.length, works: works.length };
        })
        .filter((r) => r.canCome > 0)
        .sort(
            (a, b) =>
                b.canCome - a.canCome ||
                b.works - a.works ||
                a.option.startsAt.getTime() - b.option.startsAt.getTime()
        );
    return ranked[0]?.option ?? null;
}

// What we send for a poll. Any member can see who marked what. Never emails
export function toPoll(
    poll: PollWithDetails,
    yourId: string,
    isOwner: boolean,
    members: Person[],
    context: ReaderContext
) {
    const isMember = (id: string) => members.some((m) => m.id === id);
    // The person who planned it, or the club's owner
    const canEdit = poll.createdById === yourId || isOwner;
    const best = getBestOption(poll.options, members);

    const { placeUnit, placeNumber, placeTotal, placePercent } = poll;
    const place =
        placeUnit && placeNumber !== null && placeTotal !== null
            ? { unit: placeUnit, number: placeNumber, total: placeTotal, percent: placePercent }
            : null;
    const copy = context.copy;
    const readerPlace = place
        ? describeForReader(place, copy, context.knownOf(place.total), context.knownOf(copy?.totalChapters ?? null))
        : null;

    // Who answered, only current members
    const replied = members.filter((m) => poll.replies.some((r) => r.userId === m.id));

    return {
        id: poll.id,
        location: poll.location,
        // As it was written, for changing it
        place,
        readerPlace,
        createdBy: poll.createdBy && isMember(poll.createdBy.id) ? poll.createdBy : null,
        canEdit,
        youAnswered: poll.replies.some((r) => r.userId === yourId),
        answeredCount: replied.length,
        memberCount: members.length,
        // People who answered, for "can't" when a time is set
        answeredIds: replied.map((m) => m.id),
        // All its times are over: the planner can pick new days
        allOver: poll.options.length === 0,
        bestOptionId: best?.id ?? null,
        options: poll.options.map((option) => {
            const { works, ifNeeded } = getCanCome(option, members);
            const everyone = worksForEveryone(option, members);
            const yours = option.votes.find((v) => v.userId === yourId)?.answer ?? null;
            return {
                id: option.id,
                startsAt: option.startsAt,
                works,
                ifNeeded,
                yourAnswer: yours,
                everyone,
                // The planner and the owner can always set a time. Everyone else only one that
                // works for every member, so nobody has to wait for the planner
                canSet: canEdit || everyone,
            };
        }),
    };
}
