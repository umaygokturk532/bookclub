import { Navigate, Outlet, useLocation } from "react-router";
import { authClient } from "@/lib/auth-client";

function ProtectedRoute() {
    const { data: session, isPending } = authClient.useSession();
    const location = useLocation();

    if (isPending) {
        return <p className="p-10 text-center text-muted-foreground">Loading...</p>;
    }

    if (!session) {
        // Remember where they wanted to go, so we can send them back after login
        return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    }

    return <Outlet />;
}

export default ProtectedRoute;