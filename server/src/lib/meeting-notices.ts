import type { MeetingNoticeType } from "../generated/prisma/enums.js";
import { prisma } from "./prisma.js";

// MEETING ALERTS. All of them are made here.
// - PLANNED, MOVED, CANCELLED and SUGGESTED go to every current member except the person who did it.
// - GOING and CANT go only to the person who planned the meeting.
// - Your own actions never alert you.
// - A changed answer replaces your earlier unseen alert. Taking it back, or removing a
//   suggestion, deletes it. A cancelled meeting deletes its other unseen alerts first.
// A failed alert must never stop the action itself, so every function here catches its errors

interface MeetingInfo {
    id: string;
    clubId: string;
    bookId: string;
    startsAt: Date;
    createdById: string | null;
}

// Runs an alert job. If it fails, we only write it down in the server log
async function safely(job: () => Promise<unknown>) {
    try {
        await job();
    } catch (err) {
        console.error("A meeting alert failed:", err);
    }
}

// Who gets an alert of this type
async function getRecipients(type: MeetingNoticeType, actorId: string, meeting: MeetingInfo) {
    const members = await prisma.membership.findMany({
        where: { clubId: meeting.clubId },
        select: { userId: true },
    });
    const memberIds = members.map((m) => m.userId);

    if (type === "GOING" || type === "CANT") {
        const planner = meeting.createdById;
        return planner && planner !== actorId && memberIds.includes(planner) ? [planner] : [];
    }
    return memberIds.filter((id) => id !== actorId);
}

// Sends an alert. startsAt is the meeting's time, or the suggested time for SUGGESTED
export function notify(type: MeetingNoticeType, actorId: string, meeting: MeetingInfo, startsAt = meeting.startsAt) {
    return safely(async () => {
        // A changed answer replaces your earlier one that hasn't been seen yet
        if (type === "GOING" || type === "CANT") await clearAnswer(actorId, meeting.id);

        const recipients = await getRecipients(type, actorId, meeting);
        if (recipients.length === 0) return;

        await prisma.meetingNotice.createMany({
            data: recipients.map((userId) => ({
                type,
                startsAt,
                userId,
                actorId,
                clubId: meeting.clubId,
                bookId: meeting.bookId,
                meetingId: meeting.id,
            })),
        });
    });
}

// Your answer alert that hasn't been seen yet: deleted when you take your answer back
function clearAnswer(actorId: string, meetingId: string) {
    return prisma.meetingNotice.deleteMany({
        where: { actorId, meetingId, type: { in: ["GOING", "CANT"] }, seenAt: null },
    });
}

export function clearAnswerNotice(actorId: string, meetingId: string) {
    return safely(() => clearAnswer(actorId, meetingId));
}

// Removing a suggestion deletes its alert, if it hasn't been seen yet
export function clearSuggestionNotice(actorId: string, meetingId: string, startsAt: Date) {
    return safely(() =>
        prisma.meetingNotice.deleteMany({
            where: { actorId, meetingId, type: "SUGGESTED", startsAt, seenAt: null },
        })
    );
}

// Before a meeting is cancelled: its other unseen alerts go, so people only see "cancelled"
export function clearMeetingNotices(meetingId: string) {
    return safely(() => prisma.meetingNotice.deleteMany({ where: { meetingId, seenAt: null } }));
}

// The unseen alerts you get for one club's book. Only their ids, to mark them as seen later
export async function getUnseenNoticeIds(userId: string, clubId: string, bookId: string) {
    const notices = await prisma.meetingNotice.findMany({
        where: { userId, clubId, bookId, seenAt: null },
        select: { id: true },
    });
    return notices.map((n) => n.id);
}

// Opening one meeting marks its alerts as seen, only your own
export function markMeetingNoticesSeen(userId: string, meetingId: string) {
    return prisma.meetingNotice.updateMany({
        where: { userId, meetingId, seenAt: null },
        data: { seenAt: new Date() },
    });
}

// Marks alerts as seen, but only your own
export function markNoticesSeen(userId: string, ids: string[]) {
    return prisma.meetingNotice.updateMany({
        where: { id: { in: ids }, userId, seenAt: null },
        data: { seenAt: new Date() },
    });
}
