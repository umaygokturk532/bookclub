import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { authClient } from "@/lib/auth-client";
import { isPasswordValid } from "@/lib/password-rules";
import PasswordChecklist from "@/components/PasswordChecklist";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

function ResetPasswordPage() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token");
    const linkError = searchParams.get("error");

    const { data: session, isPending } = authClient.useSession();

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState("");
    const [done, setDone] = useState(false);
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        if (!isPasswordValid(password)) {
            setError("Please choose a password that meets all the requirements.");
            return;
        }
        if (password !== confirmPassword) {
            setError("The passwords don't match.");
            return;
        }

        setLoading(true);
        const { error } = await authClient.resetPassword({
            newPassword: password,
            token: token!,
        });
        setLoading(false);

        if (error) {
            setError(error.message ?? "Could not reset your password. The link may have expired.");
            return;
        }
        setDone(true);
    }

    // Wait until we know whether the user is logged in
    if (isPending) {
        return <p className="p-10 text-center text-muted-foreground">Loading...</p>;
    }

    // ===== Invalid, expired, or missing link =====
    if (linkError || !token) {
        // --- Logged in: point them to their profile ---
        if (session) {
            return (
                <div className="mx-auto flex max-w-md px-6 py-16">
                    <Card className="w-full">
                        <CardHeader>
                            <CardTitle className="font-serif text-2xl">This link has expired</CardTitle>
                            <CardDescription>
                                You're already logged in as{" "}
                                <span className="font-medium text-foreground">{session.user.email}</span>,
                                so you don't need a reset link. You can change your password from your
                                profile.
                            </CardDescription>
                        </CardHeader>
                        <CardFooter className="flex flex-col items-start gap-3">
                            <Link to="/profile" className="text-sm font-medium text-primary hover:underline">
                                Go to your profile →
                            </Link>
                            <Link to="/dashboard" className="text-sm text-muted-foreground hover:underline">
                                Back to dashboard
                            </Link>
                        </CardFooter>
                    </Card>
                </div>
            );
        }

        // --- Logged out: offer a new link ---
        return (
            <div className="mx-auto flex max-w-md px-6 py-16">
                <Card className="w-full">
                    <CardHeader>
                        <CardTitle className="font-serif text-2xl">Link not valid</CardTitle>
                        <CardDescription>
                            This reset link is invalid or has expired. Reset links work for 1 hour and
                            can only be used once.
                        </CardDescription>
                    </CardHeader>
                    <CardFooter>
                        <Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">
                            Request a new link
                        </Link>
                    </CardFooter>
                </Card>
            </div>
        );
    }

    // ===== Success =====
    if (done) {
        return (
            <div className="mx-auto flex max-w-md px-6 py-16">
                <Card className="w-full">
                    <CardHeader>
                        <CardTitle className="font-serif text-2xl">Password updated</CardTitle>
                        <CardDescription>
                            Your password has been changed and you've been logged out everywhere.
                        </CardDescription>
                    </CardHeader>
                    <CardFooter>
                        <Link to="/login" className="text-sm font-medium text-primary hover:underline">
                            Log in with your new password →
                        </Link>
                    </CardFooter>
                </Card>
            </div>
        );
    }

    // ===== The form =====
    return (
        <div className="mx-auto flex max-w-md px-6 py-16">
            <Card className="w-full">
                <CardHeader>
                    <CardTitle className="font-serif text-2xl">Choose a new password</CardTitle>
                    <CardDescription>Make it something you haven't used here before.</CardDescription>
                </CardHeader>

                <form onSubmit={handleSubmit}>
                    <CardContent className="flex flex-col gap-4">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="password">New password</Label>
                            <Input
                                id="password"
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="new-password"
                                required
                            />
                            <PasswordChecklist password={password} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="confirm-password">Confirm new password</Label>
                            <Input
                                id="confirm-password"
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                autoComplete="new-password"
                                required
                            />
                        </div>

                        {error && <p className="text-sm text-destructive">{error}</p>}
                    </CardContent>

                    <CardFooter className="mt-6">
                        <Button type="submit" className="w-full" disabled={loading}>
                            {loading ? "Saving..." : "Set new password"}
                        </Button>
                    </CardFooter>
                </form>
            </Card>
        </div>
    );
}

export default ResetPasswordPage;