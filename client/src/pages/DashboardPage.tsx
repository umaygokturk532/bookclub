import { authClient } from "@/lib/auth-client";

function DashboardPage() {
    const { data: session, isPending } = authClient.useSession();

    if (isPending) {
        return <p className="p-10 text-center text-muted-foreground">Loading...</p>;
    }

    return (
        <div className="mx-auto max-w-4xl px-6 py-16">
            <h1 className="mb-2 font-serif text-3xl font-bold">
                Welcome{session ? `, ${session.user.name}` : ""} 👋
            </h1>
            <p className="text-muted-foreground">
                Your book clubs will appear here.
            </p>
        </div>
    );
}

export default DashboardPage;