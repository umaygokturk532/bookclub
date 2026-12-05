import { Link } from "react-router";

function Navbar() {
    return (
        <header className="border-b border-border bg-card">
            <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
                <Link to="/" className="font-serif text-xl font-bold">
                    Bookie 📚 Your Book Club
                </Link>

                <div className="flex items-center gap-3">
                    <Link
                        to="/login"
                        className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground"
                    >
                        Log in
                    </Link>
                    <Link
                        to="/signup"
                        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
                    >
                        Sign up
                    </Link>
                </div>
            </nav>
        </header>
    );
}

export default Navbar;