import { Navigate, Outlet } from "react-router";
import { authClient } from "@/lib/auth-client";
import { useReturnPath } from "@/lib/use-return-path";

function GuestRoute() {
    const { data: session, isPending } = authClient.useSession();
    const from = useReturnPath();

    if (isPending) {
        return <p className="p-10 text-center text-muted-foreground">Loading...</p>;
    }

    if (session) {
        return <Navigate to={from} replace />;
    }

    return <Outlet />;
}

export default GuestRoute;