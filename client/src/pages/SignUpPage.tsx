import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { authClient } from "@/lib/auth-client";
import { isPasswordValid } from "@/lib/password-rules";
import PasswordChecklist from "@/components/PasswordChecklist";
import GoogleButton from "@/components/GoogleButton";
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
import { useReturnPath } from "@/lib/use-return-path";

function SignUpPage() {
    const navigate = useNavigate();
    const from = useReturnPath();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        if (!isPasswordValid(password)) {
            setError("Please choose a password that meets all the requirements.");
            return;
        }

        setLoading(true);
        const { error } = await authClient.signUp.email({ name, email, password });
        setLoading(false);

        if (error) {
            setError(error.message ?? "Something went wrong. Please try again.");
            return;
        }

        navigate(from, { replace: true });
    }

    return (
        <div className="mx-auto flex max-w-md px-6 py-16">
            <Card className="w-full">
                <CardHeader>
                    <CardTitle className="font-serif text-2xl">Create your account</CardTitle>
                    <CardDescription>Start or join a book club in minutes.</CardDescription>
                </CardHeader>

                <form onSubmit={handleSubmit}>
                    <CardContent className="flex flex-col gap-4">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="name">Name</Label>
                            <Input
                                id="name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                autoComplete="name"
                                required
                            />
                        </div>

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

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="password">Password</Label>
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

                        {error && <p className="text-sm text-destructive">{error}</p>}
                    </CardContent>

                    <CardFooter className="mt-6 flex flex-col gap-4">
                        <Button type="submit" className="w-full" disabled={loading}>
                            {loading ? "Creating account..." : "Sign up"}
                        </Button>

                        <div className="flex w-full items-center gap-3 text-xs text-muted-foreground">
                            <div className="h-px flex-1 bg-border" />
                            or
                            <div className="h-px flex-1 bg-border" />
                        </div>

                        <GoogleButton />

                        <p className="text-sm text-muted-foreground">
                            Already have an account?{" "}
                            <Link to="/login" state={{ from }} className="font-medium text-primary hover:underline">
                                Log in
                            </Link>
                        </p>
                    </CardFooter>
                </form>
            </Card>
        </div>
    );
}

export default SignUpPage;