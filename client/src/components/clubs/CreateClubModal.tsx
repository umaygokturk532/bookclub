import { useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import InviteCode from "@/components/clubs/InviteCode";
import { createClub, type CreatedClub } from "@/lib/clubs";

interface CreateClubModalProps {
    onClose: () => void;
    onCreated: () => void;
}

function CreateClubModal({ onClose, onCreated }: CreateClubModalProps) {
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [createdClub, setCreatedClub] = useState<CreatedClub | null>(null);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        if (!name.trim()) {
            setError("Your club needs a name.");
            return;
        }

        setSaving(true);

        try {
            setCreatedClub(await createClub(name, description));
            onCreated();
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    }

    // After the club is created, show its invite code instead of the form
    if (createdClub) {
        return (
            <Modal
                title={`${createdClub.name} is ready!`}
                description="Send this code to your friends so they can join."
                onClose={onClose}
            >
                <InviteCode code={createdClub.inviteCode} />
                <div className="mt-5 flex justify-end">
                    <Button size="lg" onClick={onClose}>Done</Button>
                </div>
            </Modal>
        );
    }

    return (
        <Modal
            title="Add a book club"
            description="You'll be the owner, and you can invite friends after."
            onClose={onClose}
        >
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                    <Label htmlFor="club-name">Name</Label>
                    <Input
                        id="club-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Sunday Pages"
                        maxLength={60}
                    />
                </div>

                <div className="flex flex-col gap-2">
                    <Label htmlFor="club-description">Description (optional)</Label>
                    <Textarea
                        id="club-description"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="What do you like to read together?"
                        maxLength={300}
                    />
                </div>

                {error && <p className="text-sm text-destructive">{error}</p>}

                <div className="flex justify-end gap-2">
                    <Button type="button" size="lg" variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" size="lg" disabled={saving}>
                        {saving ? "Creating..." : "Create club"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export default CreateClubModal;