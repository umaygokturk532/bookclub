import { useCallback, useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { answerMeeting, getMeetingNoticeIds, getMeetings, markMeetingNoticesSeen, voteOnTime } from "@/lib/meetings";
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

    // Once the meetings are on the screen, the alerts you loaded count as seen.
    // Not while the tab is in the background: then we wait until you come back
    useEffect(() => {
        if (!meetings || noticeIds.length === 0) return;
        const ids = noticeIds;

        function markSeen() {
            if (document.visibilityState !== "visible") return;
            document.removeEventListener("visibilitychange", markSeen);
            markMeetingNoticesSeen(clubId, bookId, ids)
                .then(() => setNoticeIds((current) => current.filter((id) => !ids.includes(id))))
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

    // Your answer shows right away. Clicking your own answer again takes it back.
    // If saving fails, it goes back and a red line shows
    async function answer(meeting: Meeting, choice: MeetingAnswer) {
        const you = session?.user;
        if (!you) return;
        const newAnswer = meeting.yourAnswer === choice ? null : choice;
        const me = { id: you.id, name: you.name, image: you.image ?? null };
        const others = (list: Meeting["going"]) => list.filter((p) => p.id !== you.id);

        setAnswerErrors((current) => {
            const rest = { ...current };
            delete rest[meeting.id];
            return rest;
        });
        saveMeeting({
            ...meeting,
            yourAnswer: newAnswer,
            going: newAnswer === "GOING" ? [...others(meeting.going), me] : others(meeting.going),
            cant: newAnswer === "CANT" ? [...others(meeting.cant), me] : others(meeting.cant),
        });

        try {
            saveMeeting(await answerMeeting(clubId, bookId, meeting.id, newAnswer));
        } catch {
            saveMeeting(meeting);
            setAnswerErrors((current) => ({
                ...current,
                [meeting.id]: "We couldn't save your answer. Please try again.",
            }));
        }
    }

    function setError(key: string, message: string | null) {
        setAnswerErrors((current) => {
            const rest = { ...current };
            if (message) rest[key] = message;
            else delete rest[key];
            return rest;
        });
    }

    // "Works for me" or "Doesn't work" on a suggested time. It shows right away, and clicking
    // your own answer again takes it back. If saving fails, it goes back and a red line shows
    async function vote(meeting: Meeting, suggestion: MeetingSuggestion, choice: MeetingAnswer) {
        const you = session?.user;
        if (!you) return;
        const newVote = suggestion.yourVote === choice ? null : choice;
        const me: MeetingPerson = { id: you.id, name: you.name, image: you.image ?? null };
        const others = (list: MeetingPerson[]) => list.filter((p) => p.id !== you.id);
        const changed: MeetingSuggestion = {
            ...suggestion,
            yourVote: newVote,
            works: newVote === "GOING" ? [...others(suggestion.works), me] : others(suggestion.works),
            doesnt: newVote === "CANT" ? [...others(suggestion.doesnt), me] : others(suggestion.doesnt),
        };

        setError(suggestion.id, null);
        saveMeeting({
            ...meeting,
            suggestions: meeting.suggestions?.map((s) => (s.id === suggestion.id ? changed : s)),
        });

        try {
            saveMeeting(await voteOnTime(clubId, bookId, meeting.id, suggestion.id, newVote));
        } catch {
            saveMeeting(meeting);
            setError(suggestion.id, "We couldn't save your answer. Please try again.");
        }
    }

    return { meetings, answerErrors, saveMeeting, removeMeeting, answer, vote };
}

export type MeetingsState = ReturnType<typeof useMeetings>;
