import { useEffect, useState } from "react";
import { getActivity } from "@/lib/clubs";
import type { BookActivity } from "@/types/club";

// New comments in your clubs. Loads when the page opens and again when you come back to the
// tab. Not every few seconds, so we don't keep asking the server
export function useActivity() {
    const [activity, setActivity] = useState<BookActivity[]>([]);

    useEffect(() => {
        // Don't use an answer that arrives after you left the page
        let isCurrent = true;
        const load = () => getActivity().then((data) => isCurrent && setActivity(data));

        function handleVisible() {
            if (document.visibilityState === "visible") load();
        }

        load();
        document.addEventListener("visibilitychange", handleVisible);
        // Meeting news was seen, or a meeting changed: the dot and "What's new" load again
        window.addEventListener("meeting-news-seen", load);
        window.addEventListener("meetings-changed", load);
        return () => {
            isCurrent = false;
            document.removeEventListener("visibilitychange", handleVisible);
            window.removeEventListener("meeting-news-seen", load);
            window.removeEventListener("meetings-changed", load);
        };
    }, []);

    return activity;
}
