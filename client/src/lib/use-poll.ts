import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { useMeetingEvent } from "@/lib/meeting-events";
import { getPoll } from "@/lib/polls";
import type { MeetingPoll } from "@/types/poll";

// The open "find a time" poll of one club's book. poll is null without one.
// supported is false on an older server without polls: then only the normal way shows
export function usePoll(clubId: string, bookId: string) {
    const [poll, setPoll] = useState<MeetingPoll | null>(null);
    const [supported, setSupported] = useState(true);

    // Another book or club in the address: start over, so the old poll never shows
    const pageKey = `${clubId}/${bookId}`;
    const [loadedFor, setLoadedFor] = useState(pageKey);
    if (loadedFor !== pageKey) {
        setLoadedFor(pageKey);
        setPoll(null);
    }
    const currentPage = useRef(pageKey);
    useEffect(() => {
        currentPage.current = pageKey;
    }, [pageKey]);

    const load = useCallback(() => {
        const requestedFor = `${clubId}/${bookId}`;
        getPoll(clubId, bookId)
            .then((data) => {
                if (currentPage.current === requestedFor) setPoll(data);
            })
            .catch((err) => {
                if (err instanceof ApiError && err.status === 404) setSupported(false);
            });
    }, [clubId, bookId]);

    useEffect(() => {
        load();
    }, [load]);

    // A meeting or poll changed somewhere else on the page
    useMeetingEvent("meetings-changed", load);

    return { poll, setPoll, supported, reload: load };
}

export type PollState = ReturnType<typeof usePoll>;
