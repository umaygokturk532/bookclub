import { useCallback, useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { announce, useMeetingEvent } from "@/lib/meeting-events";
import {
    answerMeeting,
    getMeetingNoticeIds,
    getMeetings,
    markMeetingNoticesSeen,
    voteOnTime,
    withAnswer,
    withVote,
} from "@/lib/meetings";
import type { Meeting, MeetingAnswer, MeetingPerson, MeetingSuggestion } from "@/types/meeting";

// The coming meetings of one club's book. refreshKey goes up after you save progress, so
// "52 pages to go" is right again. If they can't be loaded (or an older server doesn't have
// meetings), meetings stays null and the page shows nothing for them
export function useMeetings(clubId: string, bookId: string, refreshKey: number) {
    const { data: session } = authClient.useSession();
    const [meetings, setMeetings] = useState<Meeting[] | null>(null);
    // A red line for a meeting (or a suggested time) whose answer couldn't be saved
    const [answerErrors, setAnswerErrors] = useState<Record<string, string>>({});
    // Your unseen meeting alerts for this book, loaded with the meetings. Only these are marked
    // as seen, once the meetings are on the screen
    const [noticeIds, setNoticeIds] = useState<string[]>([]);

    // Another book or club in the address: start over, so the old meetings never show
    const pageKey = `${clubId}/${bookId}`;
    const [loadedFor, setLoadedFor] = useState(pageKey);
    if (loadedFor !== pageKey) {
        setLoadedFor(pageKey);
        setMeetings(null);
        setAnswerErrors({});
        setNoticeIds([]);
    }
    const currentPage = useRef(pageKey);
    useEffect(() => {
        currentPage.current = pageKey;
    }, [pageKey]);

    const load = useCallback(() => {
        const requestedFor = `${clubId}/${bookId}`;
        // The alerts are only extra: if they can't be loaded, the meetings still show
        const notices = getMeetingNoticeIds(clubId, bookId).catch(() => ({ ids: [] as string[] }));
        Promise.all([getMeetings(clubId, bookId), notices])
            .then(([data, { ids }]) => {
                if (currentPage.current !== requestedFor || !Array.isArray(data)) return;
                setMeetings(data);
                setNoticeIds(Array.isArray(ids) ? ids : []);
            })
            // Nothing to show, and the rest of the page keeps working
            .catch(() => {});
    }, [clubId, bookId]);

    useEffect(() => {
        load();
    }, [load, refreshKey]);

    // A meeting changed somewhere else, for example in "My meetings" over this page
    useMeetingEvent("meetings-changed", load);

    // Once the meetings are on the screen, the alerts you loaded count as seen.
    // Not while the tab is in the background: then we wait until you come back
    useEffect(() => {
        if (!meetings || noticeIds.length === 0) return;
        const ids = noticeIds;

        function markSeen() {
            if (document.visibilityState !== "visible") return;
            document.removeEventListener("visibilitychange", markSeen);
            markMeetingNoticesSeen(clubId, bookId, ids)
                .then(() => {
                    setNoticeIds((current) => current.filter((id) => !ids.includes(id)));
                    // The alert dot and "What's new" load again
                    announce("meeting-news-seen");
                })
                // If it fails, they just stay new for next time
                .catch(() => {});
        }

        markSeen();
        document.addEventListener("visibilitychange", markSeen);
        return () => document.removeEventListener("visibilitychange", markSeen);
    }, [meetings, noticeIds, clubId, bookId]);

    // The soonest first, also after adding or changing one
    function sortByTime(list: Meeting[]) {
        return [...list].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    }

    function saveMeeting(meeting: Meeting) {
        setMeetings((current) => sortByTime([...(current ?? []).filter((m) => m.id !== meeting.id), meeting]));
    }

    function removeMeeting(id: string) {
        setMeetings((current) => current?.filter((m) => m.id !== id) ?? null);
    }

    function setError(key: string, message: string | null) {
        setAnswerErrors((current) => {
            const rest = { ...current };
            if (message) rest[key] = message;
            else delete rest[key];
            return rest;
        });
    }

    // You, as you show up in the lists of who's coming
    function getMe(): MeetingPerson | null {
        const you = session?.user;
        return you ? { id: you.id, name: you.name, image: you.image ?? null } : null;
    }

    // Your answer shows right away. Clicking your own answer again takes it back.
    // If saving fails, it goes back and a red line shows
    async function answer(meeting: Meeting, choice: MeetingAnswer) {
        const me = getMe();
        if (!me) return;
        const changed = withAnswer(meeting, me, choice);

        setError(meeting.id, null);
        saveMeeting(changed);
        try {
            saveMeeting(await answerMeeting(clubId, bookId, meeting.id, changed.yourAnswer));
            announce("meetings-changed");
        } catch {
            saveMeeting(meeting);
            setError(meeting.id, "We couldn't save your answer. Please try again.");
        }
    }

    // "Works for me" or "Doesn't work" on a suggested time. It shows right away, and clicking
    // your own answer again takes it back. If saving fails, it goes back and a red line shows
    async function vote(meeting: Meeting, suggestion: MeetingSuggestion, choice: MeetingAnswer) {
        const me = getMe();
        if (!me) return;
        const newVote = suggestion.yourVote === choice ? null : choice;

        setError(suggestion.id, null);
        saveMeeting(withVote(meeting, suggestion, me, choice));
        try {
            saveMeeting(await voteOnTime(clubId, bookId, meeting.id, suggestion.id, newVote));
            announce("meetings-changed");
        } catch {
            saveMeeting(meeting);
            setError(suggestion.id, "We couldn't save your answer. Please try again.");
        }
    }

    // After planning, changing, cancelling or a suggestion on this page: the calendar and
    // "Next meeting" elsewhere load again
    function changed() {
        announce("meetings-changed");
    }

    return { meetings, answerErrors, saveMeeting, removeMeeting, answer, vote, changed };
}

export type MeetingsState = ReturnType<typeof useMeetings>;
