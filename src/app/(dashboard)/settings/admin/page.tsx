"use client";

import React, { useState, useEffect } from "react";
import { 
    Users, 
    Shield, 
    Lock, 
    Trash2, 
    CheckCircle2, 
    AlertCircle,
    Save,
    Search,
    UserPlus,
    X,
    ChevronRight,
    Loader2,
    Plus,
    Mail,
    Key,
    User
} from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { getAllUsers, updateUserProfile, deleteUserProfile, UserProfile, UserRole, createAdminAccount } from "@/lib/firebase/userService";
import { auth } from "@/lib/firebase/config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
    Card, 
    CardContent, 
    CardDescription, 
    CardFooter, 
    CardHeader, 
    CardTitle 
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useAlert } from "@/lib/contexts/AlertContext";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

const ALL_TABS = [
    { name: '대시보드', href: '/main/' },
    { name: '호텔 현황', href: '/stores/hotel/' },
    { name: '국밥 전문점', href: '/stores/gukbap/' },
    { name: '라운지 6F', href: '/stores/lounge6/' },
    { name: '라운지 B1', href: '/stores/loungeb1/' },
    { name: '이벤트/마케팅', href: '/event/' },
    { name: '통합 일정표', href: '/calendar/' },
    { name: '비상 연락처', href: '/contacts/' },
    { name: '디지털 관광지도', href: '/tour-map/' },
    { name: '주변 시세 비교', icon: Search, href: '/price-comparison/' },
    { name: '업무 메모장', href: '/memo/' },
    { name: '사내 메신저', href: '/messenger/' },
];

export default function AdminManagementPage() {
    const { showAlert } = useAlert();
    const { profile } = useAuth();
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // New User Form State
    const [newUser, setNewUser] = useState({
        id: "",
        password: "",
        role: "staff" as UserRole,
        title: "직원"
    });

    useEffect(() => {
        fetchUsers();
    }, []);

    const fetchUsers = async () => {
        try {
            const data = await getAllUsers();
            setUsers(data);
        } catch (error) {
            console.error("Failed to fetch users:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateUser = async () => {
        if (!newUser.id || !newUser.password) {
            showAlert({
                title: "입력 오류",
                message: "아이디와 비밀번호를 모두 입력해주세요.",
                type: "warning"
            });
            return;
        }

        setIsCreating(true);
        try {
            const internalEmail = `${newUser.id}@internal.harmony`;
            const creationData = {
                ...newUser,
                email: internalEmail
            };
            const idToken = await auth.currentUser?.getIdToken();
            if (!idToken) throw new Error("인증 토큰을 가져올 수 없습니다.");

            const result = await createAdminAccount(creationData, idToken);
            if (result.success) {
                showAlert({
                    title: "생성 성공",
                    message: "계정이 성공적으로 생성되었습니다.",
                    type: "success"
                });
                setIsCreateModalOpen(false);
                setNewUser({ id: "", password: "", role: "staff", title: "직원" });
                await fetchUsers();
            } else {
                showAlert({
                    title: "생성 실패",
                    message: result.error || "계정 생성에 실패했습니다.",
                    type: "error"
                });
            }
        } catch (error: any) {
            showAlert({
                title: "오류 발생",
                message: error.message || "오류가 발생했습니다.",
                type: "error"
            });
        } finally {
            setIsCreating(false);
        }
    };

    if (profile?.role !== 'master') {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center p-10">
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center text-red-600 mb-4">
                    <Shield size={32} />
                </div>
                <h1 className="text-2xl font-bold text-gray-900">접근 권한 없음</h1>
                <p className="text-gray-500 mt-2">이 페이지는 마스터 관리자만 접근할 수 있습니다.</p>
                <Button className="mt-6" onClick={() => window.location.href = '/main/'}>홈으로 돌아가기</Button>
            </div>
        );
    }

    const filteredUsers = users.filter(u => 
        u.id.toLowerCase().includes(searchTerm.toLowerCase()) || 
        u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.title.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleUpdateUser = async () => {
        if (!selectedUser) return;
        setIsSaving(true);
        try {
            await updateUserProfile(selectedUser.uid, {
                role: selectedUser.role,
                accessibleTabs: selectedUser.accessibleTabs,
                title: selectedUser.title
            });
            setSaveSuccess(true);
            await fetchUsers();
            setTimeout(() => setSaveSuccess(false), 3000);
        } catch (error) {
            console.error("Update failed:", error);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteUser = async () => {
        if (!selectedUser) return;
        if (selectedUser.id.toUpperCase() === 'MASTER') {
            showAlert({ title: "삭제 불가", message: "MASTER 계정은 삭제할 수 없습니다.", type: "error" });
            return;
        }
        if (selectedUser.uid === profile?.uid) {
            showAlert({ title: "삭제 불가", message: "본인 계정은 삭제할 수 없습니다.", type: "error" });
            return;
        }
        showAlert({
            title: "계정 삭제 확인",
            message: `'${selectedUser.id}' 계정을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.`,
            type: "warning",
            onConfirm: async () => {
                setIsDeleting(true);
                try {
                    await deleteUserProfile(selectedUser.uid);
                    setSelectedUser(null);
                    await fetchUsers();
                    showAlert({ title: "삭제 완료", message: "계정이 삭제되었습니다.", type: "success" });
                } catch (error: any) {
                    showAlert({ title: "삭제 실패", message: error.message || "오류가 발생했습니다.", type: "error" });
                } finally {
                    setIsDeleting(false);
                }
            }
        });
    };

    const toggleTab = (href: string) => {
        if (!selectedUser) return;
        const currentTabs = selectedUser.accessibleTabs || [];
        const newTabs = currentTabs.includes(href)
            ? currentTabs.filter(t => t !== href)
            : [...currentTabs, href];
        setSelectedUser({ ...selectedUser, accessibleTabs: newTabs });
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-gray-900 tracking-tight">관리자 계정 관리</h1>
                    <p className="text-gray-500 font-medium">시스템 접근 권한 및 멤버 직책을 관리합니다.</p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <Input 
                            placeholder="계정 검색..." 
                            className="pl-9 w-64 bg-white border-gray-200"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    
                    <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
                        <DialogTrigger 
                            render={
                                <Button className="bg-indigo-600 hover:bg-indigo-700 font-bold">
                                    <UserPlus size={18} className="mr-2" /> 계정 추가
                                </Button>
                            }
                        />
                        <DialogContent className="sm:max-w-[425px] rounded-3xl border-none p-0 overflow-hidden shadow-2xl">
                            <div className="bg-indigo-600 p-6 text-white">
                                <DialogTitle className="text-2xl font-black flex items-center gap-2">
                                    <UserPlus size={24} /> 신규 관리자 생성
                                </DialogTitle>
                                <DialogDescription className="text-indigo-100 font-medium mt-1">
                                    새로운 관리자 계정의 정보를 입력해주세요.
                                </DialogDescription>
                            </div>
                            <div className="p-6 space-y-5 bg-white">
                                <div className="space-y-2">
                                    <Label htmlFor="create-id" className="text-sm font-bold text-gray-700 flex items-center gap-2">
                                        <User size={14} className="text-indigo-500" /> 아이디 (ID)
                                    </Label>
                                    <Input 
                                        id="create-id"
                                        placeholder="예: admin01" 
                                        className="bg-gray-50 border-gray-100 font-bold h-11"
                                        value={newUser.id}
                                        onChange={(e) => setNewUser({...newUser, id: e.target.value})}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="create-password" className="text-sm font-bold text-gray-700 flex items-center gap-2">
                                        <Key size={14} className="text-indigo-500" /> 초기 비밀번호
                                    </Label>
                                    <Input 
                                        id="create-password"
                                        type="password"
                                        placeholder="••••••••" 
                                        className="bg-gray-50 border-gray-100 font-bold h-11"
                                        value={newUser.password}
                                        onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4 pt-2">
                                    <div className="space-y-2">
                                        <Label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                                            <Shield size={14} className="text-indigo-500" /> 권한 등급
                                        </Label>
                                        <Select 
                                            value={newUser.role} 
                                            onValueChange={(v: any) => setNewUser({...newUser, role: v})}
                                        >
                                            <SelectTrigger className="bg-gray-50 border-gray-100 font-bold h-11">
                                                <SelectValue placeholder="권한 선택" />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-xl border-gray-100 shadow-xl">
                                                <SelectItem value="staff" className="font-bold">STAFF (직원)</SelectItem>
                                                <SelectItem value="manager" className="font-bold">MANAGER (매니저)</SelectItem>
                                                <SelectItem value="admin" className="font-bold">ADMIN (어드민)</SelectItem>
                                                <SelectItem value="master" className="font-bold" disabled>MASTER (생성 불가)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                                            <User size={14} className="text-indigo-500" /> 직함
                                        </Label>
                                        <Input 
                                            placeholder="예: 매니저" 
                                            className="bg-gray-50 border-gray-100 font-bold h-11"
                                            value={newUser.title}
                                            onChange={(e) => setNewUser({...newUser, title: e.target.value})}
                                        />
                                    </div>
                                </div>
                            </div>
                            <DialogFooter className="bg-gray-50 p-4 border-t border-gray-100 sm:justify-end gap-2">
                                <Button 
                                    variant="ghost" 
                                    onClick={() => setIsCreateModalOpen(false)}
                                    className="font-bold text-gray-500"
                                >취소</Button>
                                <Button 
                                    onClick={handleCreateUser}
                                    disabled={isCreating}
                                    className="bg-indigo-600 hover:bg-indigo-700 font-bold px-8 shadow-lg shadow-indigo-100"
                                >
                                    {isCreating ? <Loader2 className="mr-2 animate-spin w-4 h-4" /> : <Plus className="mr-2 w-4 h-4" />}
                                    마스터 계정 생성
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* User List */}
                <div className="lg:col-span-1 space-y-4">
                    <Card className="border-gray-200 shadow-sm overflow-hidden">
                        <CardHeader className="bg-gray-50/50 border-b border-gray-100 py-4">
                            <CardTitle className="text-base font-bold flex items-center gap-2">
                                <Users size={18} className="text-indigo-600" /> 멤버 목록
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0 max-h-[600px] overflow-y-auto">
                            {loading ? (
                                <div className="flex flex-col items-center justify-center p-12 text-gray-400">
                                    <Loader2 className="animate-spin mb-2" />
                                    <span className="text-xs font-bold font-sans uppercase tracking-tighter">불러오는 중...</span>
                                </div>
                            ) : filteredUsers.length === 0 ? (
                                <div className="p-12 text-center text-gray-400">
                                    <p className="text-sm">검색 결과가 없습니다.</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-gray-100">
                                    {filteredUsers.map(u => (
                                        <button
                                            key={u.uid}
                                            onClick={() => setSelectedUser(u)}
                                            className={cn(
                                                "w-full text-left p-4 hover:bg-indigo-50/30 transition-colors flex items-center justify-between group",
                                                selectedUser?.uid === u.uid ? "bg-indigo-50 border-l-4 border-indigo-600 pl-3" : "pl-4"
                                            )}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={cn(
                                                    "w-10 h-10 rounded-full flex items-center justify-center text-white font-bold",
                                                    u.role === 'master' ? "bg-rose-500" : "bg-indigo-500"
                                                )}>
                                                    {u.id.substring(0, 1).toUpperCase()}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-gray-900 group-hover:text-indigo-700">{u.id}</div>
                                                    <div className="text-[10px] text-gray-500 font-medium uppercase tracking-tighter">{u.title}</div>
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                                <Badge variant={u.role === 'master' ? "destructive" : "outline"} className="text-[9px] py-0 h-4 border-slate-200">
                                                    {u.role.toUpperCase()}
                                                </Badge>
                                                <ChevronRight size={14} className={cn(
                                                    "text-gray-300 group-hover:text-indigo-400 transition-transform",
                                                    selectedUser?.uid === u.uid && "translate-x-1 text-indigo-500"
                                                )} />
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Permissions Panel */}
                <div className="lg:col-span-2 space-y-4">
                    {selectedUser ? (
                        <Card className="border-gray-200 shadow-sm">
                            <CardHeader className="border-b border-gray-100">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center text-white text-xl font-black shadow-lg shadow-indigo-100">
                                            {selectedUser.id.substring(0, 1).toUpperCase()}
                                        </div>
                                        <div>
                                            <CardTitle className="text-xl font-black text-gray-900">{selectedUser.id} <span className="text-sm font-medium text-gray-400 ml-2">#{selectedUser.uid.substring(0, 6)}</span></CardTitle>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {saveSuccess && (
                                            <div className="flex items-center gap-1.5 text-green-600 bg-green-50 px-3 py-1.5 rounded-full text-xs font-bold border border-green-100 animate-in fade-in slide-in-from-right-2">
                                                <CheckCircle2 size={14} /> 저장 완료
                                            </div>
                                        )}
                                        <Button 
                                            size="sm" 
                                            className="bg-indigo-600 hover:bg-indigo-700 font-bold"
                                            onClick={handleUpdateUser}
                                            disabled={isSaving}
                                        >
                                            {isSaving ? <Loader2 size={16} className="animate-spin mr-2" /> : <Save size={16} className="mr-2" />}
                                            설정 저장
                                        </Button>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="p-6 space-y-8">
                                {/* Role & Title */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-3">
                                        <Label className="text-sm font-bold flex items-center gap-2 text-gray-700">
                                            <Shield size={16} className="text-indigo-500" /> 접근 권한 등급
                                        </Label>
                                        <div className="grid grid-cols-2 gap-2">
                                            {(['staff', 'manager', 'admin', 'master'] as UserRole[]).map(role => {
                                                const isMasterRole = role === 'master';
                                                const canSetMaster = selectedUser.id.toUpperCase() === 'MASTER';
                                                const disabled = isMasterRole && !canSetMaster;
                                                return (
                                                <button
                                                    key={role}
                                                    onClick={() => !disabled && setSelectedUser({ ...selectedUser, role })}
                                                    disabled={disabled}
                                                    title={disabled ? 'MASTER ID를 가진 계정만 마스터 등급을 가질 수 있습니다.' : undefined}
                                                    className={cn(
                                                        "px-4 py-2 rounded-xl text-xs font-bold border transition-all text-center uppercase tracking-wider",
                                                        disabled ? "opacity-30 cursor-not-allowed bg-gray-50 text-gray-400 border-gray-100" :
                                                        selectedUser.role === role
                                                            ? "bg-indigo-600 text-white border-indigo-600 ring-4 ring-indigo-50 shadow-md shadow-indigo-100"
                                                            : "bg-white text-gray-500 border-gray-100 hover:border-gray-200"
                                                    )}
                                                >
                                                    {role}
                                                </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-sm font-bold flex items-center gap-2 text-gray-700">
                                            <X size={16} className="text-indigo-500" /> 직책 (Title)
                                        </Label>
                                        <Input 
                                            value={selectedUser.title}
                                            onChange={(e) => setSelectedUser({ ...selectedUser, title: e.target.value })}
                                            placeholder="예: 마스터, 매니저, 직원..."
                                            className="bg-gray-50/50 border-gray-100 h-10 font-bold"
                                        />
                                    </div>
                                </div>

                                {/* Tab Permissions */}
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-sm font-bold flex items-center gap-2 text-gray-700">
                                            <Lock size={16} className="text-indigo-500" /> 활성 탭 관리
                                        </Label>
                                        <div className="flex gap-2">
                                            <Button 
                                                variant="ghost" 
                                                size="xs" 
                                                className="text-[10px] font-bold text-indigo-600"
                                                onClick={() => setSelectedUser({ ...selectedUser, accessibleTabs: ALL_TABS.map(t => t.href) })}
                                            >전체 선택</Button>
                                            <Button 
                                                variant="ghost" 
                                                size="xs" 
                                                className="text-[10px] font-bold text-gray-400"
                                                onClick={() => setSelectedUser({ ...selectedUser, accessibleTabs: ['/main/'] })}
                                            >전체 해제</Button>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-gray-50/50 rounded-2xl border border-gray-100">
                                        {ALL_TABS.map(tab => (
                                            <label 
                                                key={tab.href}
                                                className={cn(
                                                    "flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer group hover:bg-white",
                                                    selectedUser.accessibleTabs?.includes(tab.href) 
                                                        ? "bg-white border-indigo-100 shadow-sm" 
                                                        : "bg-transparent border-transparent opacity-60 grayscale hover:grayscale-0 hover:opacity-100"
                                                )}
                                            >
                                                <Checkbox 
                                                    id={`tab-${tab.href}`} 
                                                    checked={selectedUser.accessibleTabs?.includes(tab.href)}
                                                    onCheckedChange={() => toggleTab(tab.href)}
                                                    className="border-gray-300 data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600"
                                                />
                                                <span className={cn(
                                                    "text-xs font-bold",
                                                    selectedUser.accessibleTabs?.includes(tab.href) ? "text-indigo-900" : "text-gray-500"
                                                )}>{tab.name}</span>
                                            </label>
                                        ))}
                                    </div>
                                    <p className="text-[11px] text-gray-400 flex items-center gap-1.5 px-1 font-medium">
                                        <AlertCircle size={12} className="text-amber-500" /> 마스터와 어드민 등급은 모든 탭에 접근할 수 있습니다.
                                    </p>
                                </div>
                            </CardContent>
                            <CardFooter className="bg-gray-50/50 border-t border-gray-100 p-4 flex justify-between">
                                <div className="text-[11px] text-gray-400 font-medium">관리자 ID: {selectedUser.id} | 고유번호: {selectedUser.uid}</div>
                                {selectedUser.id.toUpperCase() !== 'MASTER' && selectedUser.uid !== profile?.uid && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold text-xs"
                                        onClick={handleDeleteUser}
                                        disabled={isDeleting}
                                    >
                                        {isDeleting ? <Loader2 size={14} className="mr-2 animate-spin" /> : <Trash2 size={14} className="mr-2" />}
                                        계정 삭제
                                    </Button>
                                )}
                            </CardFooter>
                        </Card>
                    ) : (
                        <div className="flex flex-col items-center justify-center p-20 bg-gray-50/50 rounded-3xl border-2 border-dashed border-gray-200">
                            <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-gray-100 flex items-center justify-center text-gray-300 mb-4 transition-transform group hover:scale-110">
                                <Users size={32} />
                            </div>
                            <h3 className="text-xl font-black text-gray-900 tracking-tight">멤버를 선택해주세요</h3>
                            <p className="text-sm text-gray-500 font-medium mt-1">좌측 목록에서 권한을 설정할 관리자를 선택하십시오.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
