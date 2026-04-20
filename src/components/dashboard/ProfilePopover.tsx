"use client";

import React, { useState } from "react";
import { 
    User, 
    LogOut, 
    Key, 
    FileText, 
    Shield, 
    ChevronDown, 
    Loader2,
    CheckCircle2
} from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { cn } from "@/lib/utils";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { updateUserProfile } from "@/lib/firebase/userService";
import { getAuth, updatePassword } from "firebase/auth";

export function ProfilePopover() {
    const { profile, logout, user } = useAuth();
    const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [isChangingPassword, setIsChangingPassword] = useState(false);
    const [passwordSuccess, setPasswordSuccess] = useState(false);

    const [isOpen, setIsOpen] = useState(false);

    if (!profile) return null;

    const handleChangePassword = async () => {
        if (newPassword !== confirmPassword) {
            setPasswordError("비밀번호가 일치하지 않습니다.");
            return;
        }
        if (newPassword.length < 6) {
            setPasswordError("비밀번호는 최소 6자 이상이어야 합니다.");
            return;
        }

        setIsChangingPassword(true);
        setPasswordError("");
        
        try {
            const auth = getAuth();
            if (auth.currentUser) {
                await updatePassword(auth.currentUser, newPassword);
                setPasswordSuccess(true);
                setTimeout(() => {
                    setIsPasswordModalOpen(false);
                    setPasswordSuccess(false);
                    setNewPassword("");
                    setConfirmPassword("");
                }, 2000);
            }
        } catch (error: any) {
            console.error("Password change error:", error);
            if (error.code === 'auth/requires-recent-login') {
                setPasswordError("보안을 위해 다시 로그인한 후 비밀번호를 변경해주세요.");
            } else {
                setPasswordError("비밀번호 변경에 실패했습니다: " + error.message);
            }
        } finally {
            setIsChangingPassword(false);
        }
    };

    return (
        <>
            <Popover open={isOpen} onOpenChange={setIsOpen}>
                <PopoverTrigger
                    render={
                        <button className={cn(
                            "flex items-center gap-3 px-3 py-1.5 rounded-full transition-all border outline-none",
                            isOpen 
                                ? "bg-indigo-50 border-indigo-200 shadow-sm shadow-indigo-100" 
                                : "hover:bg-gray-100 border-gray-200 bg-white"
                        )}>
                            <div className={cn(
                                "w-8 h-8 rounded-full flex items-center justify-center transition-colors",
                                isOpen ? "bg-indigo-600 text-white" : "bg-blue-100 text-blue-600"
                            )}>
                                <User size={18} />
                            </div>
                            <div className="flex flex-col items-start translate-y-[-1px]">
                                <span className="text-xs font-black text-gray-900 leading-tight tracking-tight">{profile.id}</span>
                                <span className="text-[10px] text-gray-500 leading-tight font-black uppercase tracking-tighter opacity-70">{profile.title}</span>
                            </div>
                            <ChevronDown size={14} className={cn("text-gray-400 ml-1 transition-transform duration-200", isOpen && "rotate-180 text-indigo-500")} />
                        </button>
                    }
                />
                
                {isOpen && (
                    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-40 animate-in fade-in duration-300" />
                )}

                <PopoverContent className="w-80 p-0 overflow-hidden border border-gray-200 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] z-50 rounded-[24px] bg-white ring-8 ring-black/5" align="end" sideOffset={8}>
                    <div className="p-5 bg-gradient-to-br from-indigo-600 to-blue-700 text-white">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white border border-white/30 shadow-inner">
                                <User size={28} />
                            </div>
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                    <h4 className="font-black text-xl tracking-tight">{profile.id}</h4>
                                    <Badge variant="outline" className="text-[9px] py-0 h-4 border-white/40 text-white bg-white/10 uppercase font-black">
                                        {profile.role}
                                    </Badge>
                                </div>
                                <span className="text-sm text-indigo-100 font-bold opacity-90">{profile.title}</span>
                            </div>
                        </div>
                    </div>

                    <div className="p-5 space-y-4">
                        <div className="grid grid-cols-1 gap-2">
                            <Button 
                                variant="outline" 
                                size="sm" 
                                className="text-sm font-bold justify-start h-11 border-gray-100 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-100 transition-all rounded-xl"
                                onClick={() => setIsPasswordModalOpen(true)}
                            >
                                <Key size={16} className="mr-3 text-indigo-500" />
                                비밀번호 수정
                            </Button>
                            
                            {profile.role === 'master' && (
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="text-sm font-bold justify-start h-11 border-gray-100 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-100 transition-all rounded-xl"
                                    onClick={() => window.location.href = '/settings/admin/'}
                                >
                                    <Shield size={16} className="mr-3 text-indigo-500" />
                                    관리자 설정 (Master)
                                </Button>
                            )}
                        </div>

                        <div className="pt-2">
                            <Button 
                                variant="ghost" 
                                size="sm" 
                                className="w-full text-sm font-bold text-red-500 hover:text-red-600 hover:bg-red-50 justify-start h-11 rounded-xl transition-all"
                                onClick={logout}
                            >
                                <LogOut size={16} className="mr-3" />
                                로그아웃 (Logout)
                            </Button>
                        </div>
                    </div>
                </PopoverContent>
            </Popover>

            <Dialog open={isPasswordModalOpen} onOpenChange={setIsPasswordModalOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle>비밀번호 수정</DialogTitle>
                        <DialogDescription>
                            새로운 비밀번호를 입력해주세요. 보안을 위해 6자 이상이어야 합니다.
                        </DialogDescription>
                    </DialogHeader>
                    
                    {passwordSuccess ? (
                        <div className="flex flex-col items-center justify-center py-8 text-center space-y-3">
                            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center text-green-600">
                                <CheckCircle2 size={32} />
                            </div>
                            <h3 className="font-bold text-lg text-gray-900">비밀번호 변경 완료</h3>
                            <p className="text-sm text-gray-500">정보가 안전하게 업데이트되었습니다.</p>
                        </div>
                    ) : (
                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label htmlFor="new-password">새 비밀번호</Label>
                                <Input 
                                    id="new-password" 
                                    type="password" 
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="새 비밀번호 입력"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="confirm-password">비밀번호 확인</Label>
                                <Input 
                                    id="confirm-password" 
                                    type="password" 
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="비밀번호 재입력"
                                />
                            </div>
                            {passwordError && (
                                <p className="text-xs text-red-600 font-medium">{passwordError}</p>
                            )}
                        </div>
                    )}

                    {!passwordSuccess && (
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setIsPasswordModalOpen(false)}>취소</Button>
                            <Button onClick={handleChangePassword} disabled={isChangingPassword}>
                                {isChangingPassword && <Loader2 size={16} className="animate-spin mr-2" />}
                                변경하기
                            </Button>
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
