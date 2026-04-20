"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { saveUserProfile } from "@/lib/firebase/userService";
import { updateEmail, updatePassword, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { auth } from "@/lib/firebase/config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { User, Lock, Save, Loader2, AlertCircle } from "lucide-react";
import { useAlert } from "@/lib/contexts/AlertContext";

export default function ProfileSettings() {
    const { profile, logout } = useAuth();
    const [isUpdating, setIsUpdating] = useState(false);
    const [currentPassword, setCurrentPassword] = useState("");
    const { showAlert } = useAlert();

    // ID State
    const [newId, setNewId] = useState(profile?.id || "");

    // Password State
    const [newPass, setNewPass] = useState("");
    const [confirmPass, setConfirmPass] = useState("");

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!auth.currentUser || !profile) return;
        if (!currentPassword) {
            showAlert({
                title: "비밀번호 확인",
                message: "변경사항을 적용하려면 현재 비밀번호를 입력해야 합니다.",
                type: "warning"
            });
            return;
        }

        setIsUpdating(true);
        try {
            // 1. Re-authenticate
            const credential = EmailAuthProvider.credential(auth.currentUser.email!, currentPassword);
            await reauthenticateWithCredential(auth.currentUser, credential);

            // 2. Update ID if changed
            if (newId !== profile.id) {
                const newEmail = `${newId}@internal.com`;
                await updateEmail(auth.currentUser, newEmail);
                await saveUserProfile({
                    ...profile,
                    id: newId,
                    email: newEmail
                });
            }

            // 3. Update Password if provided
            if (newPass) {
                if (newPass !== confirmPass) {
                    throw new Error("New passwords do not match.");
                }
                await updatePassword(auth.currentUser, newPass);
            }

            showAlert({
                title: "업데이트 성공",
                message: "계정 정보가 성공적으로 변경되었습니다. 보안을 위해 다시 로그인해주세요.",
                type: "success",
                onConfirm: async () => {
                    await logout();
                }
            });
        } catch (error: any) {
            console.error("Update Profile Error:", error);
            showAlert({
                title: "업데이트 실패",
                message: `프로필 업데이트 중 오류가 발생했습니다: ${error.message}`,
                type: "error"
            });
        } finally {
            setIsUpdating(false);
        }
    };

    if (!profile) return <div className="p-8"><Loader2 className="animate-spin" /></div>;

    return (
        <div className="p-6 max-w-2xl mx-auto space-y-6">
            <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-indigo-100 rounded-lg">
                    <User className="w-5 h-5 text-indigo-600" />
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Account Settings</h1>
                    <p className="text-sm text-slate-500">Manage your login ID and password.</p>
                </div>
            </div>

            <Card className="border-indigo-100 shadow-xl shadow-indigo-500/5">
                <CardHeader>
                    <CardTitle className="text-lg">Edit Security Information</CardTitle>
                    <CardDescription>For security, current password verification is required whenever you change your information.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleUpdateProfile} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="current-pw">Current Password <span className="text-rose-500">*</span></Label>
                            <Input
                                id="current-pw"
                                type="password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                placeholder="Enter current password"
                                required
                            />
                        </div>

                        <hr className="my-6 border-slate-100" />

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="new-id">Login ID</Label>
                                <Input
                                    id="new-id"
                                    value={newId}
                                    onChange={(e) => setNewId(e.target.value)}
                                    placeholder="New ID"
                                />
                                <p className="text-[10px] text-slate-400">Your login email will also be updated upon change.</p>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="new-pw">New Password (Optional)</Label>
                                <Input
                                    id="new-pw"
                                    type="password"
                                    value={newPass}
                                    onChange={(e) => setNewPass(e.target.value)}
                                    placeholder="Only if changing"
                                />
                            </div>

                            <div className="space-y-2 md:col-start-2">
                                <Label htmlFor="confirm-pw">Confirm New Password</Label>
                                <Input
                                    id="confirm-pw"
                                    type="password"
                                    value={confirmPass}
                                    onChange={(e) => setConfirmPass(e.target.value)}
                                    placeholder="Re-enter password"
                                />
                            </div>
                        </div>

                        <div className="pt-4 flex justify-end">
                            <Button
                                type="submit"
                                disabled={isUpdating}
                                className="bg-indigo-600 hover:bg-indigo-700"
                            >
                                {isUpdating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                                Save Settings
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>

            <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg flex gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                <div className="text-sm text-amber-800">
                    <p className="font-bold mb-1">Important Notice</p>
                    <p>Changing your ID or password will terminate the current session, and you must log in again with the new information.</p>
                </div>
            </div>
        </div>
    );
}
