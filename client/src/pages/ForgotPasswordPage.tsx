import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { authClient } from "@/lib/auth-client";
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

function ForgotPasswordPage() {
    const [email, setEmail] = useState("");
    const [sent, setSent] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        setLoading(true);

        const { error } = await authClient.requestPasswordReset({
            email,
            redirectTo: `${window.location.origin}/reset-password`,
        });
        setLoading(false);

        if (error) {
            setError(error.message ?? "Something went wrong. Please try again.");
            return;
        }
        setSent(true);
    }

    return (
        <div className="mx-auto flex max-w-md px-6 py-16">
            <Card className="w-full">
                <CardHeader>
                    <CardTitle className="font-serif text-2xl">Forgot your password?</CardTitle>
                    <CardDescription>
                        Enter your email and we'll send you a link to choose a new one.
                    </CardDescription>
                </CardHeader>

                {sent ? (
                    <CardContent className="flex flex-col gap-4">
                        <p className="text-sm">
                            If an account exists for <span className="font-medium">{email}</span>, a reset
                            link is on its way. Check your inbox (and spam folder). The link works for 1 hour.
                        </p>
                        <Link to="/login" className="text-sm font-medium text-primary hover:underline">
                            ← Back to log in
                        </Link>
                    </CardContent>
                ) : (
                    <form onSubmit={handleSubmit}>
                        <CardContent className="flex flex-col gap-4">
                            <div className="flex flex-col gap-2">
                                <Label htmlFor="email">Email</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    autoComplete="email"
                                    required
                                />
                            </div>
                            {error && <p className="text-sm text-destructive">{error}</p>}
                        </CardContent>

                        <CardFooter className="mt-6 flex flex-col gap-4">
                            <Button type="submit" className="w-full" disabled={loading}>
                                {loading ? "Sending..." : "Send reset link"}
                            </Button>
                            <Link to="/login" className="text-sm font-medium text-primary hover:underline">
                                ← Back to log in
                            </Link>
                        </CardFooter>
                    </form>
                )}
            </Card>
        </div>
    );
}

export default ForgotPasswordPage;