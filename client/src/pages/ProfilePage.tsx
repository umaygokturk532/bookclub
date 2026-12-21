import { useEffect, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { isPasswordValid } from "@/lib/password-rules";
import PasswordChecklist from "@/components/PasswordChecklist";
import UserAvatar from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

function ProfilePage() {
    const { data: session } = authClient.useSession();
    const user = session?.user;

    // Does this user have a password (email sign-up), or only Google?
    const [hasPassword, setHasPassword] = useState<boolean | null>(null);

    useEffect(() => {
        authClient.listAccounts().then(({ data }) => {
            setHasPassword(!!data?.some((account) => account.providerId === "credential"));
        });
    }, []);

    // --- Profile form ---
    const [name, setName] = useState(user?.name ?? "");
    const [profileMessage, setProfileMessage] = useState("");
    const [profileError, setProfileError] = useState("");
    const [savingProfile, setSavingProfile] = useState(false);

    async function handleProfileSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setProfileMessage("");
        setProfileError("");

        if (!name.trim()) {
            setProfileError("Name can't be empty.");
            return;
        }

        setSavingProfile(true);
        const { error } = await authClient.updateUser({ name: name.trim() });
        setSavingProfile(false);

        if (error) {
            setProfileError(error.message ?? "Could not update your profile.");
            return;
        }
        setProfileMessage("Profile updated.");
    }

    // --- Password form ---
    const [showPasswordForm, setShowPasswordForm] = useState(false);
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [passwordMessage, setPasswordMessage] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [savingPassword, setSavingPassword] = useState(false);
    const [resetLinkSent, setResetLinkSent] = useState(false);

    function openPasswordForm() {
        setPasswordMessage("");
        setPasswordError("");
        setResetLinkSent(false);
        setShowPasswordForm(true);
    }

    function closePasswordForm() {
        setCurrentPassword("");
        setNewPassword("");
        setPasswordError("");
        setShowPasswordForm(false);
    }

    async function handlePasswordSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setPasswordMessage("");
        setPasswordError("");

        if (!isPasswordValid(newPassword)) {
            setPasswordError("Please choose a password that meets all the requirements.");
            return;
        }

        setSavingPassword(true);
        const { error } = await authClient.changePassword({
            currentPassword,
            newPassword,
            revokeOtherSessions: true,
        });
        setSavingPassword(false);

        if (error) {
            setPasswordError(error.message ?? "Could not change your password.");
            return;
        }
        closePasswordForm();
        setPasswordMessage("Password changed. Other devices have been logged out.");
    }

    async function handleSendResetLink() {
        setPasswordError("");
        const { error } = await authClient.requestPasswordReset({
            email: user!.email,
            redirectTo: `${window.location.origin}/reset-password`,
        });

        if (error) {
            setPasswordError(error.message ?? "Could not send the reset link.");
            return;
        }
        setResetLinkSent(true);
    }

    if (!user) return null;

    return (
        <div className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-12">
            <h1 className="font-serif text-3xl font-bold">Your profile</h1>

            {/* ===== Profile card ===== */}
            <Card>
                <CardHeader>
                    <CardTitle className="font-serif text-xl">Profile</CardTitle>
                    <CardDescription>This is how other members will see you.</CardDescription>
                </CardHeader>

                <form onSubmit={handleProfileSubmit}>
                    <CardContent className="flex flex-col gap-4">
                        <div className="flex items-center gap-4">
                            <UserAvatar name={user.name} image={user.image} size="lg" />
                            <div>
                                <p className="font-medium">{user.name}</p>
                                <p className="text-sm text-muted-foreground">{user.email}</p>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="name">Name</Label>
                            <Input
                                id="name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="email">Email</Label>
                            <Input id="email" value={user.email} disabled />
                            <p className="text-xs text-muted-foreground">Email can't be changed yet.</p>
                        </div>

                        {profileError && <p className="text-sm text-destructive">{profileError}</p>}
                        {profileMessage && <p className="text-sm text-success">{profileMessage}</p>}
                    </CardContent>

                    <CardFooter className="mt-6">
                        <Button type="submit" disabled={savingProfile}>
                            {savingProfile ? "Saving..." : "Save changes"}
                        </Button>
                    </CardFooter>
                </form>
            </Card>

            {/* ===== Password card: Google-only users ===== */}
            {hasPassword === false && (
                <Card>
                    <CardHeader>
                        <CardTitle className="font-serif text-xl">Password</CardTitle>
                        <CardDescription>
                            You signed in with Google, so there's no password to change.
                        </CardDescription>
                    </CardHeader>
                </Card>
            )}

            {/* ===== Password card: email/password users ===== */}
            {hasPassword && (
                <Card>
                    {!showPasswordForm ? (
                        /* --- Collapsed: just a row with a button --- */
                        <CardContent className="flex items-center justify-between gap-4">
                            <div>
                                <p className="font-serif text-xl font-semibold">Password</p>
                                <p className="text-sm tracking-widest text-muted-foreground">••••••••</p>
                                {passwordMessage && (
                                    <p className="mt-2 text-sm text-success">{passwordMessage}</p>
                                )}
                            </div>
                            <Button type="button" variant="outline" onClick={openPasswordForm}>
                                Change password
                            </Button>
                        </CardContent>
                    ) : (
                        /* --- Expanded: the full form --- */
                        <>
                            <CardHeader>
                                <CardTitle className="font-serif text-xl">Change password</CardTitle>
                                <CardDescription>You'll stay logged in on this device.</CardDescription>
                            </CardHeader>

                            <form onSubmit={handlePasswordSubmit}>
                                <CardContent className="flex flex-col gap-4">
                                    <div className="flex flex-col gap-2">
                                        <Label htmlFor="current-password">Current password</Label>
                                        <Input
                                            id="current-password"
                                            type="password"
                                            value={currentPassword}
                                            onChange={(e) => setCurrentPassword(e.target.value)}
                                            autoComplete="current-password"
                                            autoFocus
                                            required
                                        />
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <Label htmlFor="new-password">New password</Label>
                                        <Input
                                            id="new-password"
                                            type="password"
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            autoComplete="new-password"
                                            required
                                        />
                                        <PasswordChecklist password={newPassword} />
                                    </div>

                                    {passwordError && <p className="text-sm text-destructive">{passwordError}</p>}
                                </CardContent>

                                <CardFooter className="mt-6 flex flex-col items-start gap-3">
                                    <div className="flex gap-2">
                                        <Button type="submit" disabled={savingPassword}>
                                            {savingPassword ? "Changing..." : "Change password"}
                                        </Button>
                                        <Button type="button" variant="ghost" onClick={closePasswordForm}>
                                            Cancel
                                        </Button>
                                    </div>

                                    {resetLinkSent ? (
                                        <p className="text-sm text-success">
                                            Reset link sent to {user.email}. Check your inbox.
                                        </p>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={handleSendResetLink}
                                            className="text-sm text-primary hover:underline"
                                        >
                                            Forgot your current password? Email me a reset link
                                        </button>
                                    )}
                                </CardFooter>
                            </form>
                        </>
                    )}
                </Card>
            )}
        </div>
    );
}

export default ProfilePage;