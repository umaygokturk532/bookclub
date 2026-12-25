import { useLocation } from "react-router";

// Where to go after logging in or signing up.
// Pages like the invite page pass it along as "from".
export function useReturnPath() {
    const location = useLocation();
    return (location.state as { from?: string } | null)?.from ?? "/dashboard";
}