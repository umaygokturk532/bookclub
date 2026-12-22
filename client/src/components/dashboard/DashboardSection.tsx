import type { ReactNode } from "react";

interface DashboardSectionProps {
    title: string;
    action?: ReactNode;
    children: ReactNode;
}

function DashboardSection({ title, action, children }: DashboardSectionProps) {
    return (
        <section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-2xl font-bold">{title}</h2>
                {action}
            </div>
            {children}
        </section>
    );
}

export default DashboardSection;