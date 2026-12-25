import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { getInvite, joinClub } from "@/lib/clubs";
import type { ClubInvite } from "@/types/club";

function JoinPage() {
    const { code } = useParams();
    const navigate = useNavigate();
    const { data: session, isPending } = authClient.useSession();

    const [invite, setInvite] = useState<ClubInvite | null>(null);
    const [loadError, setLoadError] = useState("");
    const [joinError, setJoinError] = useState("");
    const [joining, setJoining] = useState(false);

    useEffect(() => {
        getInvite(code!)
            .then(setInvite)
            .catch((err: Error) => setLoadError(err.message));
    }, [code]);

    async function handleJoin() {
        setJoinError("");
        setJoining(true);

        try {
            await joinClub(code!);
            navigate(`/clubs/${invite!.clubId}`, { replace: true });
        } catch (err) {
            setJoinError((err as Error).message);
            setJoining(false);
        }
    }

    if (loadError) {
        return (
            <div className="mx-auto max-w-md px-6 py-20 text-center">
                <p className="mb-6 text-lg">{loadError}</p>
                <p className="text-muted-foreground">Ask your friend to send you a new one.</p>
            </div>
        );
    }

    if (!invite || isPending) {
        return (
            <div className="mx-auto max-w-md px-6 py-16">
                <div
                    className="h-72 animate-pulse rounded-xl bg-secondary/60"
                    aria-label="Loading"
                />
            </div>
        );
    }

    // Login and sign-up send people back to this page afterwards
    const comeBack = { from: `/join/${code}` };

    return (
        <div className="mx-auto max-w-md px-6 py-16">
            <div className="rounded-xl border border-border bg-card p-8 text-center text-card-foreground shadow-md">
                <p className="text-muted-foreground">You're invited to join</p>
                <h1 className="mt-2 font-serif text-3xl font-bold break-words">{invite.name}</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                    {invite.memberCount} {invite.memberCount === 1 ? "member" : "members"}
                </p>
                {invite.description && (
                    <p className="mt-5 whitespace-pre-line">{invite.description}</p>
                )}

                <div className="mt-8 flex flex-col gap-3">
                    {invite.isMember && (
                        <>
                            <p className="text-sm">You're already in this club.</p>
                            <Link
                                to={`/clubs/${invite.clubId}`}
                                className={buttonVariants({ size: "lg" })}
                            >
                                Open the club
                            </Link>
                        </>
                    )}

                    {session && !invite.isMember && (
                        <Button size="lg" disabled={joining} onClick={handleJoin}>
                            {joining ? "Joining..." : "Join club"}
                        </Button>
                    )}

                    {!session && (
                        <>
                            <Link
                                to="/signup"
                                state={comeBack}
                                className={buttonVariants({ size: "lg" })}
                            >
                                Sign up to join
                            </Link>
                            <Link
                                to="/login"
                                state={comeBack}
                                className={buttonVariants({ size: "lg", variant: "outline" })}
                            >
                                I already have an account
                            </Link>
                        </>
                    )}

                    {joinError && <p className="text-sm text-destructive">{joinError}</p>}
                </div>
            </div>
        </div>
    );
}

export default JoinPage;