import { useState } from "react";
import BookshelvesSection from "@/components/dashboard/BookshelvesSection";
import ClubsSection from "@/components/dashboard/ClubsSection";
import ReadingGoal from "@/components/dashboard/ReadingGoal";

function DashboardPage() {
    // Joining a club puts its books on your shelves. A new key loads the shelves again
    const [shelvesKey, setShelvesKey] = useState(0);
    // Changing your books changes your goals and the club cards ("You: Page 120 of 351").
    // A new number tells them to load again in the background
    const [refreshKey, setRefreshKey] = useState(0);

    return (
        <div className="mx-auto flex max-w-6xl flex-col gap-14 px-6 pt-10 pb-24">
            <h1 className="sr-only">Dashboard</h1>

            <ClubsSection
                refreshKey={refreshKey}
                onJoined={() => setShelvesKey((key) => key + 1)}
            />

            <ReadingGoal refreshKey={refreshKey} />

            <BookshelvesSection
                key={shelvesKey}
                title="My bookshelves"
                note="Your own books, plus the books your clubs are reading."
                onChange={() => setRefreshKey((key) => key + 1)}
            />
        </div>
    );
}

export default DashboardPage;
