import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, Calendar } from "lucide-react";
import ClubActions from "@/components/clubs/ClubActions";
import ClubMembers from "@/components/clubs/ClubMembers";
import CalendarView from "@/components/calendar/CalendarView";
import WhatsNew from "@/components/clubs/WhatsNew";
import BookshelvesSection from "@/components/dashboard/BookshelvesSection";
import { getClub } from "@/lib/clubs";
import GreenCheck from "@/components/meetings/GreenCheck";
import { useMeetingEvent } from "@/lib/meeting-events";
import { formatMeetingTime } from "@/lib/meetings";
import { useActivity } from "@/lib/use-activity";
import type { ClubDetails } from "@/types/club";

// "Sunday Pages" becomes "Sunday Pages'", and "Book Lovers Club" becomes "Book Lovers Club's"
function getPossessive(name: string) {
    return name.toLowerCase().endsWith("s") ? `${name}'` : `${name}'s`;
}

function ClubPage() {
    // The id in the address: /clubs/:id
    const { id } = useParams();
    const [club, setClub] = useState<ClubDetails | null>(null);
    const [error, setError] = useState("");
    // New comments in all your clubs. We only show this club's
    const activity = useActivity();

    useEffect(() => {
        getClub(id!)
            .then(setClub)
            .catch((err: Error) => setError(err.message));
    }, [id]);

    // A meeting changed (in the calendar or "My meetings"): the "Next meeting" line loads again.
    // If that fails, the old line just stays
    useMeetingEvent("meetings-changed", () => {
        getClub(id!)
            .then(setClub)
            .catch(() => {});
    });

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
                            {/* One small line, linking to that book's page. Nothing without a meeting */}
                            {club.nextMeeting && (
                                <Link
                                    to={`/clubs/${club.id}/books/${club.nextMeeting.bookId}`}
                                    className="mt-2 inline-flex items-start gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                                >
                                    <Calendar className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                                    <span>
                                        Next meeting: {formatMeetingTime(club.nextMeeting.startsAt)} ·{" "}
                                        <span className="font-medium">{club.nextMeeting.title}</span>
                                    </span>
                                    {/* A green check when everyone is going */}
                                    {club.nextMeeting.everyoneGoing && (
                                        <>
                                            <GreenCheck className="mt-0.5 h-4 w-4" />
                                            <span className="sr-only">Everyone's in!</span>
                                        </>
                                    )}
                                </Link>
                            )}
                            {club.description && (
                                <p className="mt-3 max-w-2xl whitespace-pre-line text-muted-foreground">
                                    {club.description}
                                </p>
                            )}
                        </div>
                        <div className="flex shrink-0 flex-col gap-4 sm:items-end">
                            <ClubActions
                                club={club}
                                onUpdated={(changes) => setClub({ ...club, ...changes })}
                            />
                            <ClubMembers club={club} />
                        </div>
                    </header>

                    {/* "Reading together" and the bookshelves are two sections. They use the same
                        books, so BookshelvesSection shows both. gap-14 is the same space as on the dashboard */}
                    <div className="flex flex-col gap-14">
                        <WhatsNew activity={activity.filter((item) => item.clubId === club.id)} />
                        <BookshelvesSection
                            title={`${getPossessive(club.name)} bookshelves`}
                            note="These shelves belong to the club. Only the club's books are here, and every member sees them. A book moves to Finished when everyone has finished it."
                            clubId={club.id}
                            clubName={club.name}
                            // The club's calendar, after "Reading together" and before the bookshelves
                            afterReadingTogether={<CalendarView clubId={club.id} />}
                        />
                    </div>
                </>
            )}
        </div>
    );
}

export default ClubPage;