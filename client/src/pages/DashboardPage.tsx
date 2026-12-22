import { BookMarked, BookOpen, CircleCheck, Target, Users } from "lucide-react";
import DashboardSection from "@/components/dashboard/DashboardSection";
import EmptyState from "@/components/dashboard/EmptyState";
import { Button } from "@/components/ui/button";

const shelves = [
    {
        name: "To be read",
        icon: BookMarked,
        title: "Nothing here yet",
        description: "Books you want to read next will wait here.",
    },
    {
        name: "Reading now",
        icon: BookOpen,
        title: "No book in progress",
        description: "Books you start will show up here.",
    },
    {
        name: "Finished",
        icon: CircleCheck,
        title: "No finished books yet",
        description: "Every book you finish gets a place here.",
    },
];

function DashboardPage() {
    return (
        <div className="mx-auto flex max-w-6xl flex-col gap-14 px-6 py-10">
            <h1 className="sr-only">Dashboard</h1>

            <DashboardSection title="Your book clubs">
                <EmptyState
                    icon={Users}
                    title="You're not in a book club yet"
                    description="Start your own club, or join a friend's with an invite code."
                >
                    <Button size="lg" disabled>Add a book club</Button>
                    <Button size="lg" variant="outline" disabled>Join with an invite code</Button>
                </EmptyState>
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
                <div className="grid gap-7 md:grid-cols-3">
                    {shelves.map((shelf) => (
                        <div key={shelf.name}>
                            <h3 className="mb-3 font-serif text-lg font-semibold">{shelf.name}</h3>
                            <EmptyState
                                icon={shelf.icon}
                                title={shelf.title}
                                description={shelf.description}
                            />
                        </div>
                    ))}
                </div>
            </DashboardSection>
        </div>
    );
}

export default DashboardPage;