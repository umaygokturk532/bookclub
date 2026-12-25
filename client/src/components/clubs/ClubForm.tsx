import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface ClubFormProps {
    startName?: string;
    startDescription?: string;
    submitLabel: string;
    onSubmit: (name: string, description: string) => Promise<void>;
    onCancel: () => void;
}

function ClubForm({
    startName = "",
    startDescription = "",
    submitLabel,
    onSubmit,
    onCancel,
}: ClubFormProps) {
    const [name, setName] = useState(startName);
    const [description, setDescription] = useState(startDescription);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        if (!name.trim()) {
            setError("Your club needs a name.");
            return;
        }

        setSaving(true);

        try {
            await onSubmit(name, description);
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    }

    return (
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
                <Button type="button" size="lg" variant="ghost" onClick={onCancel}>
                    Cancel
                </Button>
                <Button type="submit" size="lg" disabled={saving}>
                    {saving ? "Saving..." : submitLabel}
                </Button>
            </div>
        </form>
    );
}

export default ClubForm;