import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import googleLogo from "@/assets/google-g.svg";
import { useSearchParams } from "react-router";
import { useReturnPath } from "@/lib/use-return-path";

// Failed Google sign-ins come back to /login?error=...
function getGoogleErrorMessage(code: string | null) {
    if (!code) return "";
    if (code === "account_not_linked") {
        return "You already have an account with this email. Log in with your password instead.";
    }
    if (code === "access_denied") {
        return "Google sign-in was cancelled.";
    }
    return "Google sign-in didn't work. Please try again.";
}

function GoogleButton() {
    const [searchParams] = useSearchParams();
    const from = useReturnPath();

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(() => getGoogleErrorMessage(searchParams.get("error")));

    async function handleClick() {
        setError("");
        setLoading(true);

        const { error } = await authClient.signIn.social({
            provider: "google",
            callbackURL: `${window.location.origin}${from}`,
            errorCallbackURL: `${window.location.origin}/login`,
        });

        // If we get here with an error, the redirect to Google never happened
        if (error) {
            setLoading(false);
            setError(error.message ?? "Could not start Google sign-in. Please try again.");
        }
    }

    return (
        <div className="flex w-full flex-col gap-2">
            <Button
                type="button"
                variant="outline"
                className="w-full gap-2"
                onClick={handleClick}
                disabled={loading}
            >
                <img src={googleLogo} alt="" className="h-6 w-6" />
                {loading ? "Redirecting to Google..." : "Continue with Google"}
            </Button>
            {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
    );
}

export default GoogleButton;