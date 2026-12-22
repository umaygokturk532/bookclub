import { Target, Users } from "lucide-react";
import Bookcase from "@/components/dashboard/Bookcase";
import DashboardSection from "@/components/dashboard/DashboardSection";
import EmptyState from "@/components/dashboard/EmptyState";
import { Button } from "@/components/ui/button";
import { sampleClubs, sampleFinished, sampleReading, sampleToRead } from "@/lib/sample-data";
import AddClubCard from "@/components/dashboard/AddClubCard";
import ClubCard from "@/components/dashboard/ClubCard";

// Sample books only show on your computer. The live site gets empty shelves.
const showSamples = import.meta.env.DEV;
const clubs = showSamples ? sampleClubs : [];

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
        <div className="mx-auto flex max-w-6xl flex-col gap-14 px-6 py-10">
            <h1 className="sr-only">Dashboard</h1>

            <DashboardSection title="Your book clubs">
                {clubs.length > 0 ? (
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        {clubs.map((club) => (
                            <ClubCard key={club.id} club={club} />
                        ))}
                        <AddClubCard />
                    </div>
                ) : (
                    <EmptyState
                        icon={Users}
                        title="You're not in a book club yet"
                        description="Start your own club, or join a friend's with an invite code."
                    >
                        <Button size="lg" disabled>Add a book club</Button>
                        <Button size="lg" variant="outline" disabled>Join with an invite code</Button>
                    </EmptyState>
                )}
            </DashboardSection>

            <DashboardSection title="Reading goal">
                <EmptyState
                    icon={Target}
                    title="Set your first reading goal"
                    description="Choose how many pages or books you want to read each week, month, or year."
                >
                    <Button size="lg" disabled>Set a goal</Button>
                </EmptyState>
            </DashboardSection>

            <DashboardSection
                title="My bookshelves"
                action={<Button size="lg" variant="outline" disabled>Add a book</Button>}
            >
                <div className="grid items-start gap-7 sm:grid-cols-2 lg:grid-cols-3">
                    {shelves.map((shelf) => (
                        <Bookcase
                            key={shelf.name}
                            name={shelf.name}
                            books={shelf.books}
                            emptyMessage={shelf.emptyMessage}
                        />
                    ))}
                </div>
            </DashboardSection>
        </div>
    );
}

export default DashboardPage;