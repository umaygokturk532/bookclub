import { Outlet } from "react-router";
import Navbar from "@/components/Navbar";

function Layout() {
    return (
        <div className="flex min-h-screen flex-col bg-background text-foreground">
            <Navbar />
            <main className="flex-1">
                <Outlet />
            </main>
            <footer className="border-t border-border py-6 text-center text-sm text-muted-foreground">
                © {new Date().getFullYear()} Highlight Club · Read & Annotate together.
            </footer>
        </div>
    );
}

export default Layout;