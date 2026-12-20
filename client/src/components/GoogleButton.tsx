import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import googleLogo from "@/assets/google-g.svg";

function GoogleButton() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleClick() {
        setError("");
        setLoading(true);

        const { error } = await authClient.signIn.social({
            provider: "google",
            callbackURL: `${window.location.origin}/dashboard`,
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