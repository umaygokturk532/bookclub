import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import CreateClubModal from "@/components/clubs/CreateClubModal";
import AddClubCard from "@/components/dashboard/AddClubCard";
import ClubCard from "@/components/dashboard/ClubCard";
import DashboardSection from "@/components/dashboard/DashboardSection";
import EmptyState from "@/components/dashboard/EmptyState";
import SwipeRow from "@/components/dashboard/SwipeRow";
import { Button } from "@/components/ui/button";
import { getClubs } from "@/lib/clubs";
import { useActivity } from "@/lib/use-activity";
import type { ClubSummary } from "@/types/club";
import JoinClubModal from "@/components/clubs/JoinClubModal";

interface ClubsSectionProps {
    onJoined: () => void;
    // The dashboard changes this number after you change your books, so we load the clubs again
    refreshKey: number;
}

function ClubsSection({ onJoined, refreshKey }: ClubsSectionProps) {
    // null means we're still waiting for the server
    const [clubs, setClubs] = useState<ClubSummary[] | null>(null);
    const [hasError, setHasError] = useState(false);
    const [openModal, setOpenModal] = useState<"create" | "join" | null>(null);
    // Changing this number makes the effect below run again
    const [reloadCount, setReloadCount] = useState(0);
    // New comments in all your clubs, for the bubbles on the cards
    const activity = useActivity();

    // Loading again keeps the old cards on the screen until the new ones arrive, so nothing flickers
    useEffect(() => {
        getClubs()
            .then((data) => {
                setClubs(data);
                setHasError(false);
            })
            .catch(() => setHasError(true));
    }, [reloadCount, refreshKey]);

    function reloadClubs() {
        setReloadCount((count) => count + 1);
    }

    function renderClubs() {
        if (hasError) {
            return (
                <div className="rounded-xl border border-border bg-card p-6 text-center">
                    <p className="mb-4">We couldn't load your book clubs.</p>
                    <Button size="lg" variant="outline" onClick={reloadClubs}>Try again</Button>
                </div>
            );
        }

        if (!clubs) {
            return <div className="h-52 animate-pulse rounded-xl bg-secondary/60" aria-label="Loading" />;
        }

        if (clubs.length === 0) {
            return (
                <EmptyState
                    icon={Users}
                    title="You're not in a book club yet"
                    description="Start your own club, or join a friend's with an invite code."
                >
                    <Button size="lg" onClick={() => setOpenModal("create")}>Add a book club</Button>
                    <Button size="lg" variant="outline" onClick={() => setOpenModal("join")}>
                        Join with an invite code
                    </Button>
                </EmptyState>
            );
        }

        return (
            <SwipeRow className="lg:grid-cols-4">
                {clubs.map((club) => {
                    const clubActivity = activity.filter((item) => item.clubId === club.id);
                    return (
                        <ClubCard
                            key={club.id}
                            club={club}
                            newComments={clubActivity.reduce((sum, item) => sum + item.count, 0)}
                            // ?? 0: an older server doesn't send reactions
                            newReactions={clubActivity.reduce(
                                (sum, item) => sum + (item.reactions?.count ?? 0),
                                0
                            )}
                            // ?? 0: an older server doesn't send meeting news
                            // A poll that needs you counts as 1, like other meeting news
                            newMeetingNews={clubActivity.reduce(
                                (sum, item) => sum + (item.meetings?.count ?? 0) + (item.poll ? 1 : 0),
                                0
                            )}
                        />
                    );
                })}
                <AddClubCard
                    onAdd={() => setOpenModal("create")}
                    onJoin={() => setOpenModal("join")}
                />
            </SwipeRow>
        );
    }

    return (
        <DashboardSection title="Your book clubs">
            {renderClubs()}
            {openModal === "create" && (
                <CreateClubModal onClose={() => setOpenModal(null)} onCreated={reloadClubs} />
            )}
            {openModal === "join" && (
                <JoinClubModal
                    onClose={() => setOpenModal(null)}
                    onJoined={() => {
                        reloadClubs();
                        onJoined();
                    }}
                />
            )}
        </DashboardSection>
    );
}

export default ClubsSection;