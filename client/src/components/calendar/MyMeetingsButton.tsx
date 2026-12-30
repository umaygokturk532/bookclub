import { useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import Modal from "@/components/Modal";
import CalendarView from "@/components/calendar/CalendarView";
import { Button } from "@/components/ui/button";
import { useActivity } from "@/lib/use-activity";

// The navbar button for "My meetings": the meetings of all your clubs in a pop-up over the
// page you're on. The meetings only load when it opens
function MyMeetingsButton() {
    const [isOpen, setIsOpen] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);
    // A small dot when there's meeting news you haven't seen
    const activity = useActivity();
    // Also an open poll that needs you
    const hasNews = activity.some((item) => (item.meetings?.count ?? 0) > 0 || item.poll);

    return (
        <>
            <Button
                ref={buttonRef}
                variant="ghost"
                size="icon"
                className="relative"
                aria-label={hasNews ? "My meetings, with news" : "My meetings"}
                onClick={() => setIsOpen(true)}
            >
                <CalendarDays />
                {hasNews && (
                    <span
                        className="absolute top-1 right-1 h-2 w-2 rounded-full bg-primary ring-2 ring-card"
                        aria-hidden="true"
                    />
                )}
            </Button>

            {isOpen && (
                <Modal
                    title="My meetings"
                    // Up to about 900px wide, almost the full screen on phones, and it scrolls inside
                    sizeClassName="w-[calc(100%-1rem)] max-w-[900px] max-h-[calc(100dvh-1rem)] overflow-y-auto"
                    onClose={() => {
                        setIsOpen(false);
                        // The focus goes back to the button
                        buttonRef.current?.focus();
                    }}
                >
                    <CalendarView inPopup onLeave={() => setIsOpen(false)} />
                </Modal>
            )}
        </>
    );
}

export default MyMeetingsButton;
