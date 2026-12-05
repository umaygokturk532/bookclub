import { Link } from "react-router";
import FeatureCard from "../components/FeatureCard";

const features = [
    {
        icon: "👥",
        title: "Book clubs",
        description: "Create a group, invite friends with a code, and read together — even several books at once.",
    },
    {
        icon: "📈",
        title: "Track progress",
        description: "Update your chapter or page and see where everyone in the group is.",
    },
    {
        icon: "💬",
        title: "Discuss by chapter",
        description: "Leave comments tied to a specific chapter or page, with threaded replies.",
    },
    {
        icon: "🗨️",
        title: "Group chat",
        description: "Every book gets its own free-flowing chat for everything else.",
    },
    {
        icon: "🔖",
        title: "Bookmarks",
        description: "Save pages and notes from the book you're reading so you can find them later.",
    },
    {
        icon: "📅",
        title: "Meetups",
        description: "Plan discussion sessions and see who's coming with simple RSVPs.",
    },
];

const steps = [
    { number: "1", title: "Create an account", text: "Sign up in seconds — it's free." },
    { number: "2", title: "Start or join a club", text: "Create a group or join one with an invite code." },
    { number: "3", title: "Read together", text: "Pick books, track progress, and talk about every chapter." },
];

function HomePage() {
    return (
        <div>
            {/* Hero */}
            <section className="mx-auto max-w-6xl px-6 py-24 text-center">
                <h1 className="mb-6 font-serif text-5xl font-bold tracking-tight md:text-6xl">
                    Reading is better together.
                </h1>
                <p className="mx-auto mb-10 max-w-2xl text-lg text-muted-foreground">
                    Bookclub is a home for your reading group. Track what you're reading,
                    what you've finished, and what's next — and talk about it chapter by chapter.
                </p>
                <div className="flex justify-center gap-4">
                    <Link
                        to="/signup"
                        className="rounded-lg bg-primary px-6 py-3 font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
                    >
                        Get started — it's free
                    </Link>
                    <Link
                        to="/login"
                        className="rounded-lg border border-border bg-card px-6 py-3 font-medium hover:bg-accent hover:text-accent-foreground"
                    >
                        Log in
                    </Link>
                </div>
            </section>

            {/* Features */}
            <section className="mx-auto max-w-6xl px-6 py-16">
                <h2 className="mb-10 text-center font-serif text-3xl font-bold">
                    Everything your club needs
                </h2>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {features.map((feature) => (
                        <FeatureCard
                            key={feature.title}
                            icon={feature.icon}
                            title={feature.title}
                            description={feature.description}
                        />
                    ))}
                </div>
            </section>

            {/* How it works */}
            <section className="border-y border-border bg-card py-16">
                <div className="mx-auto max-w-4xl px-6">
                    <h2 className="mb-10 text-center font-serif text-3xl font-bold">How it works</h2>
                    <div className="grid gap-8 md:grid-cols-3">
                        {steps.map((step) => (
                            <div key={step.number} className="text-center">
                                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-secondary font-serif text-xl font-bold text-secondary-foreground">
                                    {step.number}
                                </div>
                                <h3 className="mb-2 font-semibold">{step.title}</h3>
                                <p className="text-sm text-muted-foreground">{step.text}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Final call to action */}
            <section className="mx-auto max-w-6xl px-6 py-20 text-center">
                <h2 className="mb-4 font-serif text-3xl font-bold">Ready to start your club?</h2>
                <Link
                    to="/signup"
                    className="inline-block rounded-lg bg-primary px-6 py-3 font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
                >
                    Create your account
                </Link>
            </section>
        </div>
    );
}

export default HomePage;