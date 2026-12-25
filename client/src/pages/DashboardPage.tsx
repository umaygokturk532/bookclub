import Bookcase from "@/components/dashboard/Bookcase";
import ClubsSection from "@/components/dashboard/ClubsSection";
import DashboardSection from "@/components/dashboard/DashboardSection";
import ReadingGoal from "@/components/dashboard/ReadingGoal";
import SwipeRow from "@/components/dashboard/SwipeRow";
import { Button } from "@/components/ui/button";
import {
    sampleFinished,
    sampleGoals,
    sampleReading,
    sampleToRead,
} from "@/lib/sample-data";

// Sample books only show on your computer. The live site gets empty shelves.
const showSamples = import.meta.env.DEV;
const goals = showSamples ? sampleGoals : null;

const shelves = [
    {
        name: "To be read",
        books: showSamples ? sampleToRead : [],
        emptyMessage: "Books you want to read next will wait here.",
    },
    {
        name: "Reading now",
        books: showSamples ? sampleReading : [],
        emptyMessage: "Books you start will show up here.",
    },
    {
        name: "Finished",
        books: showSamples ? sampleFinished : [],
        emptyMessage: "Every book you finish gets a place here.",
    },
];

function DashboardPage() {
    return (
        <div className="mx-auto flex max-w-6xl flex-col gap-14 px-6 pt-10 pb-24">
            <h1 className="sr-only">Dashboard</h1>

            <ClubsSection />

            <ReadingGoal goals={goals} />

            <DashboardSection
                title="My bookshelves"
                action={<Button size="lg" variant="outline" disabled>Add a book</Button>}
            >
                <SwipeRow className="items-start lg:grid-cols-3 lg:gap-7">
                    {shelves.map((shelf) => (
                        <Bookcase
                            key={shelf.name}
                            name={shelf.name}
                            books={shelf.books}
                            emptyMessage={shelf.emptyMessage}
                        />
                    ))}
                </SwipeRow>
            </DashboardSection>
        </div>
    );
}

export default DashboardPage;