"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { db } from "@/lib/firebase/config";
import { getAllUsers, UserProfile } from "@/lib/firebase/userService";
import {
    collection,
    addDoc,
    query,
    where,
    orderBy,
    onSnapshot,
    serverTimestamp,
    doc,
    updateDoc,
    Timestamp
} from "firebase/firestore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    Send,
    Inbox,
    CheckCircle2,
    Clock,
    Plus,
    X,
    ChevronRight,
    AlertCircle,
    Users,
    Mail,
    FileText,
    MessageSquare,
    Eye
} from "lucide-react";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useAlert } from "@/lib/contexts/AlertContext";

interface Notification {
    id: string;
    senderId: string;
    senderName: string;
    title: string;
    message: string;
    type: "task" | "report" | "general";
    createdAt: any;
    recipientUids: string[];
    recipients: {
        uid: string;
        name: string;
        role: string;
        read: boolean;
        readAt?: any;
    }[];
}

export default function MessengerPage() {
    const { user, profile } = useAuth();
    const { showAlert } = useAlert();
    const [view, setView] = useState<"inbox" | "sent">("inbox");
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [loading, setLoading] = useState(true);
    const [isComposeOpen, setIsComposeOpen] = useState(false);
    const [selectedMessage, setSelectedMessage] = useState<Notification | null>(null);

    // Compose form state
    const [targetUids, setTargetUids] = useState<string[]>([]);
    const [title, setTitle] = useState("");
    const [message, setMessage] = useState("");
    const [type, setType] = useState<"task" | "report" | "general">("general");

    useEffect(() => {
        if (!user) return;

        setLoading(true);
        const q = view === "inbox"
            ? query(
                collection(db, "notifications"),
                where("recipientUids", "array-contains", user.uid),
                orderBy("createdAt", "desc")
            )
            : query(
                collection(db, "notifications"),
                where("senderId", "==", user.uid),
                orderBy("createdAt", "desc")
            );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as Notification[];
            setNotifications(data);
            setLoading(false);
        });

        getAllUsers().then(u => {
            setUsers(u.filter(item => item.uid !== user.uid));
        });

        return () => unsubscribe();
    }, [user, view]);

    const handleSend = async () => {
        if (!user || !profile || targetUids.length === 0 || !title || !message) {
            showAlert({
                title: "입력 정보 부족",
                message: "모든 항목을 입력하고 수신인을 선택해 주세요.",
                type: "warning"
            });
            return;
        }

        try {
            const recipientObjects = users
                .filter(u => targetUids.includes(u.uid))
                .map(u => ({
                    uid: u.uid,
                    name: u.displayName || u.id,
                    role: u.role,
                    read: false
                }));

            await addDoc(collection(db, "notifications"), {
                senderId: user.uid,
                senderName: profile.displayName || profile.id,
                title,
                message,
                type,
                createdAt: serverTimestamp(),
                recipientUids: targetUids,
                recipients: recipientObjects
            });

            setIsComposeOpen(false);
            setTitle("");
            setMessage("");
            setTargetUids([]);
            showAlert({
                title: "전송 완료",
                message: "성공적으로 전송되었습니다.",
                type: "info"
            });
        } catch (error) {
            console.error("Error sending message:", error);
            showAlert({
                title: "전송 오류",
                message: "전송 중 오류가 발생했습니다.",
                type: "error"
            });
        }
    };

    const markAsRead = async (msg: Notification) => {
        if (!user) return;
        
        const myStatus = msg.recipients.find(r => r.uid === user.uid);
        if (myStatus && !myStatus.read) {
            const updatedRecipients = msg.recipients.map(r => {
                if (r.uid === user.uid) {
                    return { ...r, read: true, readAt: Date.now() };
                }
                return r;
            });

            try {
                await updateDoc(doc(db, "notifications", msg.id), {
                    recipients: updatedRecipients
                });
            } catch (error) {
                console.error("Error marking as read:", error);
            }
        }
        setSelectedMessage(msg);
    };

    const toggleTarget = (uid: string) => {
        setTargetUids(prev => 
            prev.includes(uid) ? prev.filter(u => u !== uid) : [...prev, uid]
        );
    };

    return (
        <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-700">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-2 border-b border-slate-200">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3 uppercase">
                        {view === "inbox" ? "수신 메시지" : "발신 메시지"}
                        <span className="text-[10px] font-black bg-indigo-600 text-white px-2 py-0.5 rounded tracking-normal uppercase text-nowrap">HARMONY MESSENGER</span>
                    </h1>
                    <p className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-widest flex items-center gap-2">
                        <MessageSquare size={12} className="text-indigo-500" /> 업무용 메신저 | <Users size={12} className="text-indigo-500" /> 내부 커뮤니케이션
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="flex bg-slate-100 p-1 rounded-xl">
                        <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => setView("inbox")}
                            className={cn("px-4 font-black text-[10px] uppercase rounded-lg", view === "inbox" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-900")}
                        >
                            <Inbox className="w-3.5 h-3.5 mr-1.5" /> 받은 편지함
                        </Button>
                        <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => setView("sent")}
                            className={cn("px-4 font-black text-[10px] uppercase rounded-lg", view === "sent" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-900")}
                        >
                            <Send className="w-3.5 h-3.5 mr-1.5" /> 보낸 편지함
                        </Button>
                    </div>
                    <Button
                        onClick={() => setIsComposeOpen(true)}
                        className="bg-indigo-600 hover:bg-slate-900 text-white rounded-xl px-5 font-black text-[11px] h-10 shadow-lg shadow-indigo-100 transition-all uppercase tracking-tight"
                    >
                        <Plus className="w-4 h-4 mr-2" /> 새 메시지 작성
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Message List */}
                <div className={cn("space-y-3", selectedMessage ? "lg:col-span-4 hidden lg:block" : "lg:col-span-12")}>
                    {loading ? (
                        Array.from({ length: 5 }).map((_, i) => (
                            <div key={i} className="h-24 bg-white rounded-2xl animate-pulse border border-slate-100" />
                        ))
                    ) : notifications.length > 0 ? (
                        notifications.map((msg) => {
                            const isReadByMe = view === "sent" ? true : msg.recipients.find(r => r.uid === user?.uid)?.read;
                            const readCount = msg.recipients.filter(r => r.read).length;
                            const totalRecipients = msg.recipients.length;

                            return (
                                <Card 
                                    key={msg.id}
                                    onClick={() => markAsRead(msg)}
                                    className={cn(
                                        "border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer group rounded-2xl overflow-hidden",
                                        selectedMessage?.id === msg.id ? "ring-2 ring-indigo-600 border-indigo-600" : "",
                                        !isReadByMe ? "bg-indigo-50/40 border-indigo-100" : "bg-white"
                                    )}
                                >
                                    <CardContent className="p-4">
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-3 flex-1 min-w-0">
                                                <div className={cn(
                                                    "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm font-black text-sm",
                                                    msg.type === "task" ? "bg-rose-100 text-rose-600" : 
                                                    msg.type === "report" ? "bg-amber-100 text-amber-600" : "bg-indigo-100 text-indigo-600"
                                                )}>
                                                    {msg.senderName.substring(0, 1).toUpperCase()}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className={cn(
                                                            "text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-tighter shadow-sm",
                                                            msg.type === "task" ? "bg-rose-600 text-white" : 
                                                            msg.type === "report" ? "bg-amber-500 text-white" : "bg-indigo-600 text-white"
                                                        )}>
                                                            {msg.type === "task" ? "업무지시" : msg.type === "report" ? "보고" : "일반"}
                                                        </span>
                                                        <span className="text-[10px] font-bold text-slate-400">
                                                            {msg.createdAt instanceof Timestamp ? format(msg.createdAt.toDate(), "MM.dd HH:mm") : "Sending..."}
                                                        </span>
                                                        {!isReadByMe && <span className="w-2 h-2 bg-indigo-600 rounded-full animate-pulse shadow-sm shadow-indigo-200" />}
                                                    </div>
                                                    <h3 className="text-sm font-black text-slate-900 truncate leading-tight group-hover:text-indigo-600 transition-colors">
                                                        {msg.title}
                                                    </h3>
                                                    <div className="flex items-center justify-between mt-2">
                                                        <p className="text-[11px] font-bold text-slate-400 capitalize">
                                                            {view === "inbox" ? `보낸 이: ${msg.senderName}` : `수신인: ${totalRecipients}명`}
                                                        </p>
                                                        {view === "sent" && (
                                                            <div className="flex items-center gap-1">
                                                                <Eye size={10} className="text-slate-300" />
                                                                <span className={cn(
                                                                    "text-[9px] font-black",
                                                                    readCount === totalRecipients ? "text-emerald-500" : "text-slate-400"
                                                                )}>
                                                                    {readCount}/{totalRecipients} 읽음
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                <ChevronRight className="text-slate-200 group-hover:text-indigo-400 transition-all self-center ml-2" size={18} />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })
                    ) : (
                        <div className="text-center py-20 bg-white rounded-[32px] border-2 border-dashed border-slate-100">
                            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
                                <Inbox className="w-8 h-8 text-slate-200" />
                            </div>
                            <p className="text-sm font-black text-slate-400 uppercase tracking-widest">{view === "inbox" ? "받은 메시지가 없습니다." : "보낸 메시지가 없습니다."}</p>
                        </div>
                    )}
                </div>

                {/* Message Detail View */}
                {selectedMessage && (
                    <div className="lg:col-span-8 space-y-4 animate-in slide-in-from-right-4 duration-300">
                        <Card className="border-none shadow-premium bg-white rounded-[40px] overflow-hidden min-h-[500px] flex flex-col">
                            <CardHeader className="bg-slate-50/50 border-b border-slate-100 p-8 lg:p-12">
                                <div className="flex justify-between items-start mb-8">
                                    <div className="flex gap-2">
                                        <span className={cn(
                                            "text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest shadow-sm",
                                            selectedMessage.type === "task" ? "bg-rose-600 text-white" : 
                                            selectedMessage.type === "report" ? "bg-amber-500 text-white" : "bg-indigo-600 text-white"
                                        )}>
                                            {selectedMessage.type === "task" ? "업무지시" : selectedMessage.type === "report" ? "보고" : "일반"}
                                        </span>
                                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200/50 text-slate-500 text-[10px] font-bold">
                                            <Clock size={12} />
                                            {selectedMessage.createdAt instanceof Timestamp ? format(selectedMessage.createdAt.toDate(), "yyyy.MM.dd HH:mm:ss", { locale: ko }) : "처리 중..."}
                                        </div>
                                    </div>
                                    <Button variant="ghost" size="icon" onClick={() => setSelectedMessage(null)} className="rounded-2xl lg:hidden hover:bg-slate-200">
                                        <X size={20} />
                                    </Button>
                                </div>
                                <h2 className="text-3xl font-black text-slate-900 tracking-tight leading-tight">
                                    {selectedMessage.title}
                                </h2>
                                <div className="flex items-center gap-6 mt-10">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white font-black text-lg shadow-xl shadow-indigo-200">
                                            {selectedMessage.senderName.substring(0, 1).toUpperCase()}
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">발신인</p>
                                            <p className="text-base font-black text-slate-900">{selectedMessage.senderName}</p>
                                        </div>
                                    </div>
                                    <div className="w-px h-12 bg-slate-200" />
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">수신인 ({selectedMessage.recipients.length}명)</p>
                                        <div className="flex -space-x-2.5">
                                            {selectedMessage.recipients.slice(0, 5).map((r, i) => (
                                                <div key={i} className={cn(
                                                    "w-9 h-9 rounded-full border-2 border-white flex items-center justify-center text-[10px] font-black text-white shadow-md ring-1 ring-slate-100",
                                                    r.read ? "bg-emerald-500" : "bg-slate-300"
                                                )} title={`${r.name} (${r.read ? '확인됨' : '미확인'})`}>
                                                    {r.name.substring(0, 1).toUpperCase()}
                                                </div>
                                            ))}
                                            {selectedMessage.recipients.length > 5 && (
                                                <div className="w-9 h-9 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-400 ring-1 ring-slate-100">
                                                    +{selectedMessage.recipients.length - 5}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="p-8 lg:p-12 flex-1 flex flex-col">
                                <div className="flex-1 text-slate-700 font-medium text-lg leading-relaxed whitespace-pre-wrap py-4 italic bg-slate-50/30 rounded-3xl p-6 border border-slate-100/50">
                                    "{selectedMessage.message}"
                                </div>

                                <div className="mt-12 pt-8 border-t border-slate-100">
                                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                                        <Users size={14} /> 수신자 확인 현황
                                    </h3>
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                        {selectedMessage.recipients.map((r, i) => (
                                            <div key={i} className={cn(
                                                "p-4 rounded-[24px] border flex items-center justify-between transition-all",
                                                r.read ? "bg-emerald-50 border-emerald-100" : "bg-slate-50 border-slate-100"
                                            )}>
                                                <div className="flex items-center gap-3">
                                                    <div className={cn(
                                                        "w-8 h-8 rounded-xl flex items-center justify-center text-[10px] font-black text-white",
                                                        r.read ? "bg-emerald-500" : "bg-slate-300"
                                                    )}>
                                                        {r.name.substring(0, 1).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <p className="text-[11px] font-black text-slate-900 leading-tight">{r.name}</p>
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
                                                            {r.role}
                                                        </p>
                                                    </div>
                                                </div>
                                                {r.read ? (
                                                    <div className="text-right">
                                                        <CheckCircle2 className="text-emerald-500 ml-auto" size={14} />
                                                        <p className="text-[8px] font-black text-emerald-600 mt-1">{format(r.readAt, "HH:mm")}</p>
                                                    </div>
                                                ) : (
                                                    <Clock className="text-slate-300 animate-pulse" size={14} />
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                
                                <div className="mt-12 flex justify-end">
                                    <Button variant="outline" className="rounded-2xl border-slate-200 text-slate-500 font-black text-xs uppercase h-10 px-6">
                                        메시지 보관
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>

            {/* Compose Modal */}
            {isComposeOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-md" onClick={() => setIsComposeOpen(false)} />
                    <Card className="relative w-full max-w-2xl bg-white rounded-[40px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 border-none">
                        <CardHeader className="bg-indigo-600 text-white p-10">
                            <div className="flex justify-between items-center">
                                <div>
                                    <CardTitle className="text-2xl font-black uppercase tracking-tight">새 메시지 작성</CardTitle>
                                    <p className="text-indigo-200 text-xs font-bold mt-1 uppercase tracking-widest">수신자를 선택하고 메시지를 작성해 주세요</p>
                                </div>
                                <Button variant="ghost" size="icon" onClick={() => setIsComposeOpen(false)} className="text-white hover:bg-white/10 rounded-2xl w-12 h-12">
                                    <X size={28} />
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="p-10 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                            {/* Type Selection */}
                            <div className="space-y-3">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">메시지 분류</label>
                                <div className="grid grid-cols-3 gap-3">
                                    {(["task", "report", "general"] as const).map((t) => (
                                        <button
                                            key={t}
                                            onClick={() => setType(t)}
                                            className={cn(
                                                "flex items-center justify-center gap-2 h-12 rounded-2xl border text-[11px] font-black uppercase transition-all shadow-sm",
                                                type === t 
                                                    ? "bg-indigo-600 border-indigo-600 text-white shadow-xl shadow-indigo-200 scale-[1.02]" 
                                                    : "bg-white border-slate-100 text-slate-400 hover:border-indigo-400 hover:text-indigo-600"
                                            )}
                                        >
                                            {t === "task" ? <AlertCircle size={14} /> : t === "report" ? <FileText size={14} /> : <Mail size={14} />}
                                            {t === "task" ? "업무지시" : t === "report" ? "보고" : "일반"}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Recipient Selection */}
                            <div className="space-y-4">
                                <div className="flex justify-between items-center px-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <Users size={12} /> 수신자 선택 ({targetUids.length}명)
                                    </label>
                                    <div className="flex gap-3">
                                        <button 
                                            className="text-[10px] font-black text-indigo-600 hover:text-slate-900 transition-colors uppercase tracking-tight"
                                            onClick={() => setTargetUids(users.map(u => u.uid))}
                                        >전체 선택</button>
                                        <button 
                                            className="text-[10px] font-black text-slate-400 hover:text-rose-600 transition-colors uppercase tracking-tight"
                                            onClick={() => setTargetUids([])}
                                        >초기화</button>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[180px] overflow-y-auto p-1 custom-scrollbar">
                                    {users.map((u) => (
                                        <button
                                            key={u.uid}
                                            onClick={() => toggleTarget(u.uid)}
                                            className={cn(
                                                "p-4 rounded-[20px] border text-left transition-all relative group shadow-sm",
                                                targetUids.includes(u.uid)
                                                    ? "bg-indigo-50 border-indigo-600 ring-2 ring-indigo-500/20"
                                                    : "bg-slate-50 border-slate-100 hover:border-indigo-300"
                                            )}
                                        >
                                            <p className="text-xs font-black text-slate-900 leading-tight">{u.displayName || u.id}</p>
                                            <p className="text-[9px] font-bold text-slate-400 mt-1 uppercase tracking-tighter">{u.title || "Staff"}</p>
                                            {targetUids.includes(u.uid) && (
                                                <div className="absolute top-2 right-2">
                                                    <CheckCircle2 size={12} className="text-indigo-600" />
                                                </div>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Title & Message */}
                            <div className="space-y-6">
                                <div className="space-y-2.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">메시지 제목</label>
                                    <Input
                                        placeholder="메시지 제목을 입력해 주세요..."
                                        className="h-14 border-slate-100 bg-slate-50/50 rounded-2xl focus:bg-white focus:ring-8 ring-indigo-500/5 transition-all font-black text-base px-6 shadow-sm"
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">상세 내용</label>
                                    <Textarea
                                        placeholder="여기에 메시지 내용을 입력하세요..."
                                        className="min-h-[220px] resize-none border-slate-100 bg-slate-50/50 rounded-[32px] focus:bg-white focus:ring-8 ring-indigo-500/5 transition-all font-medium text-slate-700 p-8 shadow-sm text-base leading-relaxed"
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="flex gap-4 pt-6">
                                <Button
                                    onClick={() => setIsComposeOpen(false)}
                                    variant="ghost"
                                    className="flex-1 h-16 rounded-[24px] font-black text-sm text-slate-400 hover:bg-slate-100 uppercase tracking-widest"
                                >
                                    취소
                                </Button>
                                <Button
                                    onClick={handleSend}
                                    className="flex-[2.5] h-16 bg-indigo-600 hover:bg-slate-900 text-white font-black text-sm rounded-[24px] shadow-2xl shadow-indigo-200 transition-all active:scale-95 uppercase tracking-widest"
                                >
                                    <Send className="w-5 h-5 mr-3" /> 메시지 전송
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
}
