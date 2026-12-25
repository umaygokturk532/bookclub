import BookshelvesSection from "@/components/dashboard/BookShelvesSection";
import ClubsSection from "@/components/dashboard/ClubsSection";
import ReadingGoal from "@/components/dashboard/ReadingGoal";
import { sampleGoals } from "@/lib/sample-data";

// The sample goal only shows on your computer, not on the live site
const goals = import.meta.env.DEV ? sampleGoals : null;

function DashboardPage() {
    return (
        <div className="mx-auto flex max-w-6xl flex-col gap-14 px-6 pt-10 pb-24">
            <h1 className="sr-only">Dashboard</h1>

            <ClubsSection />

            <ReadingGoal goals={goals} />

            <BookshelvesSection />
        </div>
    );
}

export default DashboardPage;