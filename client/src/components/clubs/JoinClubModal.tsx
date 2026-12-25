import { useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { joinClub } from "@/lib/clubs";

interface JoinClubModalProps {
    onClose: () => void;
    onJoined: () => void;
}

function JoinClubModal({ onClose, onJoined }: JoinClubModalProps) {
    const [code, setCode] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        if (!code.trim()) {
            setError("Type the invite code first.");
            return;
        }

        setSaving(true);

        try {
            await joinClub(code);
            onJoined();
            onClose();
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    }

    return (
        <Modal
            title="Join a book club"
            description="Ask a friend in the club for the invite code."
            onClose={onClose}
        >
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                    <Label htmlFor="invite-code">Invite code</Label>
                    <Input
                        id="invite-code"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="ABCD2345"
                        autoComplete="off"
                        className="h-11 font-mono text-lg tracking-widest uppercase md:text-lg"
                    />
                </div>

                {error && <p className="text-sm text-destructive">{error}</p>}

                <div className="flex justify-end gap-2">
                    <Button type="button" size="lg" variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" size="lg" disabled={saving}>
                        {saving ? "Joining..." : "Join club"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export default JoinClubModal;