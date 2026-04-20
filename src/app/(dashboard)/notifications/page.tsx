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
    Bell,
    Send,
    Inbox,
    CheckCircle2,
    Clock,
    Plus,
    X,
    Search,
    ChevronRight,
    AlertCircle,
    Users,
    Mail,
    FileText,
    TrendingUp
} from "lucide-react";
import { format } from "date-fns";
import { enUS } from "date-fns/locale";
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

export default function NotificationsPage() {
    const { showAlert } = useAlert();
    const { user, profile } = useAuth();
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
    const [type, setType] = useState<"task" | "report" | "general">("task");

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
                title: "입력 부족",
                message: "모든 필드를 채우고 수신자를 선택해주세요.",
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
                title: "전송 성공",
                message: "메시지가 성공적으로 전송되었습니다.",
                type: "success"
            });
        } catch (error) {
            console.error("Error sending notification:", error);
            showAlert({
                title: "전송 실패",
                message: "메시지 전송 중 오류가 발생했습니다.",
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
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                        {view === "inbox" ? "Inbox" : "Sent"}
                        <span className="text-[10px] font-black bg-indigo-600 text-white px-2 py-0.5 rounded tracking-normal uppercase text-nowrap">HARMONY MESSENGER</span>
                    </h1>
                    <p className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-widest flex items-center gap-2">
                        <Mail size={12} className="text-indigo-500" /> Real-time Messenger | <Users size={12} className="text-indigo-500" /> Task Instructions & Reporting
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
                            <Inbox className="w-3 h-3 mr-1.5" /> Inbox
                        </Button>
                        <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => setView("sent")}
                            className={cn("px-4 font-black text-[10px] uppercase rounded-lg", view === "sent" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-900")}
                        >
                            <Send className="w-3 h-3 mr-1.5" /> Sent
                        </Button>
                    </div>
                    <Button
                        onClick={() => setIsComposeOpen(true)}
                        className="bg-indigo-600 hover:bg-slate-900 text-white rounded-xl px-4 font-black text-[10px] h-9 shadow-lg shadow-indigo-100 transition-all uppercase"
                    >
                        <Plus className="w-3.5 h-3.5 mr-1.5" /> Compose New Message
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Message List */}
                <div className={cn("space-y-3", selectedMessage ? "lg:col-span-4 hidden lg:block" : "lg:col-span-12")}>
                    {loading ? (
                        Array.from({ length: 5 }).map((_, i) => (
                            <div key={i} className="h-20 bg-white rounded-2xl animate-pulse border border-slate-100" />
                        ))
                    ) : notifications.length > 0 ? (
                        notifications.map((msg) => {
                            const isReadByMe = view === "sent" ? true : msg.recipients.find(r => r.uid === user?.uid)?.read;
                            return (
                                <Card 
                                    key={msg.id}
                                    onClick={() => markAsRead(msg)}
                                    className={cn(
                                        "border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer group rounded-2xl overflow-hidden",
                                        selectedMessage?.id === msg.id ? "ring-2 ring-indigo-600 border-indigo-600" : "",
                                        !isReadByMe ? "bg-indigo-50/30 border-indigo-100" : "bg-white"
                                    )}
                                >
                                    <CardContent className="p-4">
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-3 flex-1 min-w-0">
                                                <div className={cn(
                                                    "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                                                    msg.type === "task" ? "bg-rose-100 text-rose-600" : 
                                                    msg.type === "report" ? "bg-amber-100 text-amber-600" : "bg-indigo-100 text-indigo-600"
                                                )}>
                                                    {msg.type === "task" ? <AlertCircle size={20} /> : <FileText size={20} />}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className={cn(
                                                            "text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-tighter",
                                                            msg.type === "task" ? "bg-rose-600 text-white" : 
                                                            msg.type === "report" ? "bg-amber-500 text-white" : "bg-indigo-600 text-white"
                                                        )}>
                                                            {msg.type}
                                                        </span>
                                                        <span className="text-[10px] font-bold text-slate-400">
                                                            {msg.createdAt instanceof Timestamp ? format(msg.createdAt.toDate(), "MM.dd HH:mm") : "---"}
                                                        </span>
                                                        {!isReadByMe && <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-pulse" />}
                                                    </div>
                                                    <h3 className="text-sm font-black text-slate-900 truncate leading-tight group-hover:text-indigo-600 transition-colors">
                                                        {msg.title}
                                                    </h3>
                                                    <p className="text-[11px] font-bold text-slate-400 mt-1">
                                                        {view === "inbox" ? `From: ${msg.senderName}` : `To: ${msg.recipients.length} recipients`}
                                                    </p>
                                                </div>
                                                <ChevronRight className="text-slate-200 group-hover:text-indigo-400 transition-all self-center" size={16} />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })
                    ) : (
                        <div className="text-center py-20 bg-white rounded-3xl border-2 border-dashed border-slate-100">
                            <Bell className="w-10 h-10 text-slate-200 mx-auto mb-4" />
                            <p className="text-sm font-black text-slate-400">No messages to display.</p>
                        </div>
                    )}
                </div>

                {/* Message Detail View */}
                {selectedMessage && (
                    <div className="lg:col-span-8 space-y-4 animate-in slide-in-from-right-4 duration-300">
                        <Card className="border-none shadow-premium bg-white rounded-[32px] overflow-hidden min-h-[500px] flex flex-col">
                            <CardHeader className="bg-slate-50/50 border-b border-slate-100 p-8">
                                <div className="flex justify-between items-start mb-6">
                                    <div className="flex gap-2">
                                        <span className={cn(
                                            "text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest",
                                            selectedMessage.type === "task" ? "bg-rose-100 text-rose-600" : 
                                            selectedMessage.type === "report" ? "bg-amber-100 text-amber-600" : "bg-indigo-100 text-indigo-600"
                                        )}>
                                            {selectedMessage.type}
                                        </span>
                                        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-200/50 text-slate-500 text-[10px] font-bold">
                                            <Clock size={10} />
                                            {selectedMessage.createdAt instanceof Timestamp ? format(selectedMessage.createdAt.toDate(), "yyyy.MM.dd HH:mm:ss", { locale: enUS }) : "---"}
                                        </div>
                                    </div>
                                    <Button variant="ghost" size="icon" onClick={() => setSelectedMessage(null)} className="rounded-xl lg:hidden">
                                        <X size={20} />
                                    </Button>
                                </div>
                                <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-tight">
                                    {selectedMessage.title}
                                </h2>
                                <div className="flex items-center gap-4 mt-8">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white font-black text-sm shadow-lg shadow-indigo-100">
                                            {selectedMessage.senderName.substring(0, 1)}
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Author</p>
                                            <p className="text-sm font-black text-slate-900">{selectedMessage.senderName}</p>
                                        </div>
                                    </div>
                                    <div className="w-px h-10 bg-slate-200 mx-2" />
                                    <div className="flex items-center gap-4">
                                        <div>
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Recipient Status</p>
                                            <div className="flex -space-x-2">
                                                {selectedMessage.recipients.slice(0, 5).map((r, i) => (
                                                    <div key={i} className={cn(
                                                        "w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-[8px] font-black text-white shadow-sm ring-1 ring-slate-100",
                                                        r.read ? "bg-emerald-500" : "bg-slate-300"
                                                    )} title={`${r.name} (${r.read ? 'Read' : 'Unconfirmed'})`}>
                                                        {r.name.substring(0, 1)}
                                                    </div>
                                                ))}
                                                {selectedMessage.recipients.length > 5 && (
                                                    <div className="w-7 h-7 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center text-[8px] font-black text-slate-400">
                                                        +{selectedMessage.recipients.length - 5}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="p-10 flex-1 flex flex-col">
                                <div className="flex-1 text-slate-700 font-medium text-base leading-relaxed whitespace-pre-wrap py-4">
                                    {selectedMessage.message}
                                </div>

                                {view === "sent" && (
                                    <div className="mt-12 pt-8 border-t border-slate-100">
                                        <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                                            <Users size={14} /> Recipient Details ({selectedMessage.recipients.length} people)
                                        </h3>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                            {selectedMessage.recipients.map((r, i) => (
                                                <div key={i} className={cn(
                                                    "p-3 rounded-2xl border flex items-center gap-3 transition-all",
                                                    r.read ? "bg-emerald-50/50 border-emerald-100" : "bg-slate-50 border-slate-100"
                                                )}>
                                                    {r.read ? (
                                                        <CheckCircle2 className="text-emerald-500" size={16} />
                                                    ) : (
                                                        <Clock className="text-slate-300 animate-pulse" size={16} />
                                                    )}
                                                    <div>
                                                        <p className="text-[11px] font-black text-slate-900 leading-tight">{r.name}</p>
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
                                                            {r.read ? format(r.readAt, "HH:mm Read") : "Unconfirmed"}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>

            {/* Compose Modal */}
            {isComposeOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={() => setIsComposeOpen(false)} />
                    <Card className="relative w-full max-w-2xl bg-white rounded-[32px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                        <CardHeader className="bg-indigo-600 text-white p-8">
                            <div className="flex justify-between items-center">
                                <div>
                                    <CardTitle className="text-xl font-black uppercase tracking-tight">Compose New Message</CardTitle>
                                    <p className="text-indigo-200 text-xs font-bold mt-1 uppercase tracking-widest">Send person-to-person message</p>
                                </div>
                                <Button variant="ghost" size="icon" onClick={() => setIsComposeOpen(false)} className="text-white hover:bg-white/10 rounded-xl">
                                    <X size={24} />
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="p-8 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
                            {/* Type Selection */}
                            <div className="grid grid-cols-3 gap-3">
                                {(["task", "report", "general"] as const).map((t) => (
                                    <button
                                        key={t}
                                        onClick={() => setType(t)}
                                        className={cn(
                                            "flex items-center justify-center gap-2 h-10 rounded-xl border text-[10px] font-black uppercase transition-all",
                                            type === t 
                                                ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-100" 
                                                : "bg-white border-slate-100 text-slate-400 hover:border-indigo-600 hover:text-indigo-600"
                                        )}
                                    >
                                        {t === "task" ? <AlertCircle size={14} /> : <FileText size={14} />}
                                        {t === "task" ? "Instruction" : t === "report" ? "Report" : "General"}
                                    </button>
                                ))}
                            </div>

                            {/* Recipient Selection */}
                            <div className="space-y-3">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1 flex items-center gap-2">
                                    <Users size={12} /> Select Recipients ({targetUids.length} selected)
                                </label>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[160px] overflow-y-auto p-1 custom-scrollbar">
                                    {users.map((u) => (
                                        <button
                                            key={u.uid}
                                            onClick={() => toggleTarget(u.uid)}
                                            className={cn(
                                                "p-3 rounded-2xl border text-left transition-all",
                                                targetUids.includes(u.uid)
                                                    ? "bg-indigo-50 border-indigo-600 ring-1 ring-indigo-600"
                                                    : "bg-slate-50 border-slate-100 hover:border-indigo-400"
                                            )}
                                        >
                                            <p className="text-[11px] font-black text-slate-900 leading-none">{u.displayName || u.id}</p>
                                            <p className="text-[9px] font-bold text-slate-400 mt-1 uppercase tracking-tighter">{u.title || "Staff"}</p>
                                        </button>
                                    ))}
                                </div>
                                <div className="flex gap-2">
                                    <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="text-[9px] font-black h-7 rounded-lg text-indigo-600"
                                        onClick={() => setTargetUids(users.map(u => u.uid))}
                                    >Select All</Button>
                                    <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="text-[9px] font-black h-7 rounded-lg text-slate-400"
                                        onClick={() => setTargetUids([])}
                                    >Deselect All</Button>
                                </div>
                            </div>

                            {/* Title & Message */}
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Title</label>
                                    <Input
                                        placeholder="Enter title"
                                        className="h-12 border-slate-100 bg-slate-50/50 rounded-2xl focus:bg-white focus:ring-4 ring-indigo-500/10 transition-all font-bold"
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Details</label>
                                    <Textarea
                                        placeholder="Enter details..."
                                        className="min-h-[180px] resize-none border-slate-100 bg-slate-50/50 rounded-2xl focus:bg-white focus:ring-4 ring-indigo-500/10 transition-all font-medium"
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="flex gap-4 pt-4">
                                <Button
                                    onClick={() => setIsComposeOpen(false)}
                                    variant="ghost"
                                    className="flex-1 h-14 rounded-2xl font-black text-sm text-slate-400 hover:bg-slate-50"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={handleSend}
                                    className="flex-[2] h-14 bg-indigo-600 hover:bg-slate-900 text-white font-black text-sm rounded-2xl shadow-xl shadow-indigo-100 transition-all active:scale-95"
                                >
                                    <Send className="w-4 h-4 mr-2" /> Send
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
}
