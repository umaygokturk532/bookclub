import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, BookOpen } from "lucide-react";
import InviteCode from "@/components/clubs/InviteCode";
import MemberList from "@/components/clubs/MemberList";
import DashboardSection from "@/components/dashboard/DashboardSection";
import EmptyState from "@/components/dashboard/EmptyState";
import { Button } from "@/components/ui/button";
import { getClub } from "@/lib/clubs";
import type { ClubDetails } from "@/types/club";
import ClubActions from "@/components/clubs/ClubActions";

const cardStyle =
    "rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm";

function ClubPage() {
    // The id in the address: /clubs/:id
    const { id } = useParams();
    const [club, setClub] = useState<ClubDetails | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        getClub(id!)
            .then(setClub)
            .catch((err: Error) => setError(err.message));
    }, [id]);

    return (
        <div className="mx-auto max-w-6xl px-6 pt-8 pb-24">
            <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Dashboard
            </Link>

            {error && <p className="py-20 text-center text-lg">{error}</p>}

            {!club && !error && (
                <div
                    className="mt-4 h-64 animate-pulse rounded-xl bg-secondary/60"
                    aria-label="Loading"
                />
            )}

            {club && (
                <>
                    <header className="mt-4 mb-10 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                            <h1 className="font-serif text-4xl font-bold break-words">
                                {club.name}
                            </h1>
                            {club.description && (
                                <p className="mt-3 max-w-2xl whitespace-pre-line text-muted-foreground">
                                    {club.description}
                                </p>
                            )}
                        </div>
                        <ClubActions
                            club={club}
                            onUpdated={(changes) => setClub({ ...club, ...changes })}
                        />
                    </header>

                    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_320px]">
                        <DashboardSection
                            title="Books"
                            action={<Button size="lg" variant="outline" disabled>Add a book</Button>}
                        >
                            <EmptyState
                                icon={BookOpen}
                                title="No books yet"
                                description="The books your club is reading, wants to read and has finished will be here."
                            />
                        </DashboardSection>

                        <aside className="flex flex-col gap-5">
                            <section className={cardStyle}>
                                <h2 className="mb-4 font-serif text-lg font-semibold">
                                    Members{" "}
                                    <span className="font-sans text-sm font-medium text-muted-foreground">
                                        {club.members.length}
                                    </span>
                                </h2>
                                <MemberList members={club.members} />
                            </section>

                            <section className={cardStyle}>
                                <h2 className="font-serif text-lg font-semibold">Invite friends</h2>
                                <p className="mt-1 mb-4 text-sm text-muted-foreground">
                                    Anyone with this code can join the club.
                                </p>
                                <InviteCode code={club.inviteCode} />
                            </section>
                        </aside>
                    </div>
                </>
            )}
        </div>
    );
}

export default ClubPage;