import { useEffect, useRef } from "react";

// A small signal between parts of the page that don't know each other. After a meeting changes
// anywhere (the book page, the club's calendar or "My meetings"), the others load again, so
// they all show the same thing without a page refresh. "news" is for the alert dot and "What's new"
type MeetingEvent = "meetings-changed" | "meeting-news-seen";

export function announce(event: MeetingEvent) {
    window.dispatchEvent(new Event(event));
}

// Runs callback every time the event happens, as long as the component is on the screen
export function useMeetingEvent(event: MeetingEvent, callback: () => void) {
    // Always the newest callback, without listening again on every render
    const latest = useRef(callback);
    useEffect(() => {
        latest.current = callback;
    });

    useEffect(() => {
        const listener = () => latest.current();
        window.addEventListener(event, listener);
        return () => window.removeEventListener(event, listener);
    }, [event]);
}
