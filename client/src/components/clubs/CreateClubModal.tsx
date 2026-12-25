import { useState } from "react";
import Modal from "@/components/Modal";
import ClubForm from "@/components/clubs/ClubForm";
import InviteCode from "@/components/clubs/InviteCode";
import { Button } from "@/components/ui/button";
import { createClub, type CreatedClub } from "@/lib/clubs";

interface CreateClubModalProps {
    onClose: () => void;
    onCreated: () => void;
}

function CreateClubModal({ onClose, onCreated }: CreateClubModalProps) {
    const [createdClub, setCreatedClub] = useState<CreatedClub | null>(null);

    async function handleCreate(name: string, description: string) {
        setCreatedClub(await createClub(name, description));
        onCreated();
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
            <ClubForm submitLabel="Create club" onSubmit={handleCreate} onCancel={onClose} />
        </Modal>
    );
}

export default CreateClubModal;