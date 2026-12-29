import { Link, useNavigate } from "react-router";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/ThemeToggle";
import MyMeetingsButton from "@/components/calendar/MyMeetingsButton";
import UserAvatar from "@/components/UserAvatar";

function Navbar() {
    const navigate = useNavigate();
    const { data: session, isPending } = authClient.useSession();

    async function handleLogout() {
        await authClient.signOut();
        navigate("/");
    }

    return (
        <header className="border-b border-border bg-card">
            <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
                <Link
                    to={session ? "/dashboard" : "/"}
                    className="shrink-0"
                    aria-label="Highlight Club"
                >
                    {/* Phones: only the app logo */}
                    <img src="/app_logo.svg" alt="" className="h-9 w-9 sm:hidden" />
                    {/* Bigger screens: the full logo, one for each theme */}
                    <img
                        src="/navbar_logo.svg"
                        alt=""
                        width={467}
                        height={72}
                        className="hidden h-9 w-auto sm:block dark:hidden"
                    />
                    <img
                        src="/navbar_logo_dark.svg"
                        alt=""
                        width={467}
                        height={72}
                        className="hidden h-9 w-auto sm:dark:block"
                    />
                </Link>

                <div className="flex items-center gap-2">
                    {/* "My meetings", only when you're logged in */}
                    {session && <MyMeetingsButton />}
                    <ThemeToggle />

                    {isPending ? null : session ? (
                        <>
                            <Link
                                to="/dashboard"
                                className="hidden rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground sm:inline"
                            >
                                Dashboard
                            </Link>
                            <Link
                                to="/profile"
                                className="flex rounded-full ring-offset-2 ring-offset-card hover:ring-2 hover:ring-ring"
                                aria-label="Your profile"
                                title={session.user.name}
                            >
                                <UserAvatar name={session.user.name} image={session.user.image} />
                            </Link>
                            <Button variant="outline" size="sm" onClick={handleLogout}>
                                Log out
                            </Button>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/login"
                                className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground"
                            >
                                Log in
                            </Link>
                            <Link
                                to="/signup"
                                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
                            >
                                Sign up
                            </Link>
                        </>
                    )}
                </div>
            </nav>
        </header>
    );
}

export default Navbar;