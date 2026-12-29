import { useCallback, useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { answerMeeting, getMeetings } from "@/lib/meetings";
import type { Meeting, MeetingAnswer } from "@/types/meeting";

// The coming meetings of one club's book. refreshKey goes up after you save progress, so
// "52 pages to go" is right again. If they can't be loaded (or an older server doesn't have
// meetings), meetings stays null and the page shows nothing for them
export function useMeetings(clubId: string, bookId: string, refreshKey: number) {
    const { data: session } = authClient.useSession();
    const [meetings, setMeetings] = useState<Meeting[] | null>(null);
    // A red line for a meeting whose answer couldn't be saved
    const [answerErrors, setAnswerErrors] = useState<Record<string, string>>({});

    // Another book or club in the address: start over, so the old meetings never show
    const pageKey = `${clubId}/${bookId}`;
    const [loadedFor, setLoadedFor] = useState(pageKey);
    if (loadedFor !== pageKey) {
        setLoadedFor(pageKey);
        setMeetings(null);
        setAnswerErrors({});
    }
    const currentPage = useRef(pageKey);
    useEffect(() => {
        currentPage.current = pageKey;
    }, [pageKey]);

    const load = useCallback(() => {
        const requestedFor = `${clubId}/${bookId}`;
        getMeetings(clubId, bookId)
            .then((data) => {
                if (currentPage.current === requestedFor && Array.isArray(data)) setMeetings(data);
            })
            // Nothing to show, and the rest of the page keeps working
            .catch(() => {});
    }, [clubId, bookId]);

    useEffect(() => {
        load();
    }, [load, refreshKey]);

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

    return { meetings, answerErrors, saveMeeting, removeMeeting, answer };
}

export type MeetingsState = ReturnType<typeof useMeetings>;
