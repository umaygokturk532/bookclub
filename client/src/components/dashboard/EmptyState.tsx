import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
    icon: LucideIcon;
    title: string;
    description: string;
    children?: ReactNode;
}

function EmptyState({ icon: Icon, title, description, children }: EmptyStateProps) {
    return (
        <div className="flex flex-col items-center rounded-xl border-2 border-dashed border-border px-6 py-10 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                <Icon className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="font-serif text-lg font-semibold">{title}</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
            {children && (
                <div className="mt-5 flex flex-wrap justify-center gap-3">{children}</div>
            )}
        </div>
    );
}

export default EmptyState;