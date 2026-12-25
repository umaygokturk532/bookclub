import { authClient } from "@/lib/auth-client";
import UserAvatar from "@/components/UserAvatar";
import type { ClubDetails } from "@/types/club";

interface MemberListProps {
    members: ClubDetails["members"];
}

function MemberList({ members }: MemberListProps) {
    const { data: session } = authClient.useSession();

    return (
        <ul className="flex flex-col gap-3">
            {members.map((member) => (
                <li key={member.id} className="flex items-center gap-3">
                    <div className="shrink-0">
                        <UserAvatar name={member.name} image={member.image} />
                    </div>
                    <p className="min-w-0 flex-1 truncate font-medium">
                        {member.name}
                        {member.id === session?.user.id && (
                            <span className="font-normal text-muted-foreground"> (you)</span>
                        )}
                    </p>
                    {member.role === "OWNER" && (
                        <span className="rounded-full bg-[#FFE38F] px-2.5 py-0.5 text-xs font-semibold text-[#4A3F35]">
                            Owner
                        </span>
                    )}
                </li>
            ))}
        </ul>
    );
}

export default MemberList;