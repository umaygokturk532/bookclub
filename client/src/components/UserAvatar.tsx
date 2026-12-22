interface UserAvatarProps {
    name: string;
    image?: string | null;
    size?: "xs" | "sm" | "lg";
}

function getInitials(name: string) {
    return name
        .split(" ")
        .filter(Boolean)
        .map((word) => word[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
}

const sizeClasses = {
    xs: "h-7 w-7 text-[11px]",
    sm: "h-9 w-9 text-sm",
    lg: "h-16 w-16 text-xl",
};

function UserAvatar({ name, image, size = "sm" }: UserAvatarProps) {
    const sizeClass = sizeClasses[size];

    if (image) {
        return (
            <img
                src={image}
                alt={name}
                referrerPolicy="no-referrer"
                className={`${sizeClass} rounded-full object-cover`}
            />
        );
    }

    return (
        <div
            className={`${sizeClass} flex items-center justify-center rounded-full bg-secondary font-serif font-bold text-secondary-foreground`}
        >
            {getInitials(name)}
        </div>
    );
}

export default UserAvatar;