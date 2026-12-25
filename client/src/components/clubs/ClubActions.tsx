import { useState } from "react";
import { useNavigate } from "react-router";
import { LogOut, Pencil, Trash2 } from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import Modal from "@/components/Modal";
import ClubForm from "@/components/clubs/ClubForm";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { deleteClub, leaveClub, updateClub } from "@/lib/clubs";
import type { ClubDetails } from "@/types/club";

interface ClubActionsProps {
    club: ClubDetails;
    onUpdated: (changes: Pick<ClubDetails, "name" | "description">) => void;
}

function ClubActions({ club, onUpdated }: ClubActionsProps) {
    const { data: session } = authClient.useSession();
    const navigate = useNavigate();
    const [openModal, setOpenModal] = useState<"edit" | "delete" | "leave" | null>(null);

    const you = club.members.find((member) => member.id === session?.user.id);
    const closeModal = () => setOpenModal(null);

    async function handleEdit(name: string, description: string) {
        onUpdated(await updateClub(club.id, name, description));
        closeModal();
    }

    async function handleDelete() {
        await deleteClub(club.id);
        navigate("/dashboard", { replace: true });
    }

    async function handleLeave() {
        await leaveClub(club.id);
        navigate("/dashboard", { replace: true });
    }

    return (
        <div className="flex shrink-0 gap-2">
            {you?.role === "OWNER" && (
                <>
                    <Button size="lg" variant="outline" onClick={() => setOpenModal("edit")}>
                        <Pencil /> Edit
                    </Button>
                    <Button size="lg" variant="destructive" onClick={() => setOpenModal("delete")}>
                        <Trash2 /> Delete
                    </Button>
                </>
            )}

            {you?.role === "MEMBER" && (
                <Button size="lg" variant="outline" onClick={() => setOpenModal("leave")}>
                    <LogOut /> Leave club
                </Button>
            )}

            {openModal === "edit" && (
                <Modal title="Edit your club" onClose={closeModal}>
                    <ClubForm
                        startName={club.name}
                        startDescription={club.description ?? ""}
                        submitLabel="Save changes"
                        onSubmit={handleEdit}
                        onCancel={closeModal}
                    />
                </Modal>
            )}

            {openModal === "delete" && (
                <ConfirmModal
                    title={`Delete ${club.name}?`}
                    description="The club will be deleted for all its members. You can't undo this."
                    confirmLabel="Delete club"
                    onConfirm={handleDelete}
                    onClose={closeModal}
                />
            )}

            {openModal === "leave" && (
                <ConfirmModal
                    title={`Leave ${club.name}?`}
                    description="You can join again later with the invite code."
                    confirmLabel="Leave club"
                    onConfirm={handleLeave}
                    onClose={closeModal}
                />
            )}
        </div>
    );
}

export default ClubActions;