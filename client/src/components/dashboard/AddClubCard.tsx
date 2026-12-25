import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AddClubCardProps {
    onAdd: () => void;
    onJoin: () => void;
}

function AddClubCard({ onAdd, onJoin }: AddClubCardProps) {
    return (
        <div className="flex min-h-52 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border p-5 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                <Plus className="h-6 w-6" aria-hidden="true" />
            </div>
            <Button size="lg" onClick={onAdd}>Add a book club</Button>
            <Button size="lg" variant="link" onClick={onJoin}>Join with an invite code</Button>
        </div>
    );
}

export default AddClubCard;