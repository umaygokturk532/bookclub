import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import googleLogo from "@/assets/google-g.svg";

function GoogleButton() {
    const [loading, setLoading] = useState(false);

    async function handleClick() {
        setLoading(true);
        await authClient.signIn.social({
            provider: "google",
            callbackURL: `${window.location.origin}/dashboard`,
            errorCallbackURL: `${window.location.origin}/login`,
        });
    }

    return (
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
    );
}

export default GoogleButton;