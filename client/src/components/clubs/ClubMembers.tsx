import { useState } from "react";
import { UserPlus } from "lucide-react";
import InviteCode from "@/components/clubs/InviteCode";
import MemberList from "@/components/clubs/MemberList";
import Modal from "@/components/Modal";
import UserAvatar from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import type { ClubDetails } from "@/types/club";

const MAX_AVATARS = 4;

interface ClubMembersProps {
    club: ClubDetails;
}

// The members' pictures and the invite button at the top of the club page
function ClubMembers({ club }: ClubMembersProps) {
    const [openModal, setOpenModal] = useState<"members" | "invite" | null>(null);
    const count = club.members.length;

    return (
        <div className="flex flex-wrap items-center gap-3">
            <button
                type="button"
                className="flex cursor-pointer items-center gap-2.5 rounded-lg py-1 pr-2 hover:underline"
                onClick={() => setOpenModal("members")}
            >
                <span className="flex -space-x-2" aria-hidden="true">
                    {club.members.slice(0, MAX_AVATARS).map((member) => (
                        <span key={member.id} className="rounded-full ring-2 ring-background">
                            <UserAvatar name={member.name} image={member.image} />
                        </span>
                    ))}
                </span>
                <span className="text-sm font-medium">
                    {count} {count === 1 ? "member" : "members"}
                </span>
            </button>

            <Button size="lg" onClick={() => setOpenModal("invite")}>
                <UserPlus /> Invite
            </Button>

            {openModal === "members" && (
                <Modal title="Members" onClose={() => setOpenModal(null)}>
                    <MemberList members={club.members} />
                </Modal>
            )}

            {openModal === "invite" && (
                <Modal
                    title="Invite friends"
                    description="Anyone with this code or link can join the club."
                    onClose={() => setOpenModal(null)}
                >
                    <InviteCode code={club.inviteCode} />
                </Modal>
            )}
        </div>
    );
}

export default ClubMembers;