import { Navigate, Outlet, useLocation } from "react-router";
import { authClient } from "@/lib/auth-client";

function GuestRoute() {
    const { data: session, isPending } = authClient.useSession();
    const location = useLocation();

    if (isPending) {
        return <p className="p-10 text-center text-muted-foreground">Loading...</p>;
    }

    if (session) {
        const from = (location.state as { from?: string } | null)?.from ?? "/dashboard";
        return <Navigate to={from} replace />;
    }

    return <Outlet />;
}

export default GuestRoute;