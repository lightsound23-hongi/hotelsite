"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { MessageCircle, X, Send, Loader2, Plus, Trash2, Users, ChevronDown, Check } from "lucide-react";
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/lib/auth/AuthContext";
import {
    collection, query, orderBy, limit, onSnapshot, addDoc,
    serverTimestamp, Timestamp, getDocs, writeBatch, doc,
    setDoc, getDoc, updateDoc, arrayUnion, where
} from "firebase/firestore";
import { format, isToday, isYesterday, isSameDay } from "date-fns";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────
interface ChatMessage {
    id: string;
    roomId: string;
    senderUid: string;
    senderName: string;
    text: string;
    createdAt: Date;
    readBy: string[];
}

interface ChatRoom {
    id: string;           // "global" | sorted uid pair "uid1__uid2"
    type: "global" | "dm";
    participants: string[];
    displayNames: Record<string, string>;
    lastMsg: string;
    lastMsgAt: Date | null;
    hiddenFor: string[];
}

interface UserEntry {
    uid: string;
    name: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function dmRoomId(uid1: string, uid2: string) {
    return [uid1, uid2].sort().join("__");
}

function roomDisplayName(room: ChatRoom, myUid: string): string {
    if (room.type === "global") return "전체 채팅";
    const other = room.participants.find((p) => p !== myUid);
    return other ? (room.displayNames[other] || "알 수 없음") : "채팅";
}

function roomInitial(room: ChatRoom, myUid: string): string {
    if (room.type === "global") return "전";
    const name = roomDisplayName(room, myUid);
    return name.slice(0, 1);
}

function dateDividerLabel(date: Date): string {
    if (isToday(date)) return "오늘";
    if (isYesterday(date)) return "어제";
    return format(date, "yyyy년 M월 d일");
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function FloatingChat() {
    const { user, profile } = useAuth();
    const myName = profile?.displayName || user?.email?.split("@")[0] || "익명";

    const [open, setOpen] = useState(false);
    const [rooms, setRooms] = useState<ChatRoom[]>([]);
    const [activeRoomId, setActiveRoomId] = useState<string>("global");
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState("");
    const [sending, setSending] = useState(false);
    const [totalUnread, setTotalUnread] = useState(0);
    const [unreadPerRoom, setUnreadPerRoom] = useState<Record<string, number>>({});
    const [allUsers, setAllUsers] = useState<UserEntry[]>([]);
    const [showUserPicker, setShowUserPicker] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);
    const pickerRef = useRef<HTMLDivElement>(null);

    // ── Ensure global room exists ────────────────────────────────────────────
    useEffect(() => {
        if (!user) return;
        const globalRef = doc(db, "chat_rooms", "global");
        getDoc(globalRef).then((snap) => {
            if (!snap.exists()) {
                setDoc(globalRef, {
                    type: "global",
                    participants: [],
                    displayNames: {},
                    lastMsg: "",
                    lastMsgAt: null,
                    hiddenFor: [],
                });
            }
        });
    }, [user]);

    // ── Fetch all users for DM picker ────────────────────────────────────────
    useEffect(() => {
        if (!user) return;
        getDocs(collection(db, "users")).then((snap) => {
            const list: UserEntry[] = snap.docs
                .map((d) => ({ uid: d.data().uid || d.id, name: d.data().displayName || d.data().title || d.id }))
                .filter((u) => u.uid !== user.uid);
            setAllUsers(list);
        });
    }, [user]);

    // ── Listen to rooms ──────────────────────────────────────────────────────
    useEffect(() => {
        if (!user) return;
        // global room
        const globalUnsub = onSnapshot(doc(db, "chat_rooms", "global"), (snap) => {
            if (snap.exists()) {
                const d = snap.data();
                setRooms((prev) => {
                    const others = prev.filter((r) => r.id !== "global");
                    return [
                        {
                            id: "global", type: "global",
                            participants: d.participants || [],
                            displayNames: d.displayNames || {},
                            lastMsg: d.lastMsg || "",
                            lastMsgAt: d.lastMsgAt instanceof Timestamp ? d.lastMsgAt.toDate() : null,
                            hiddenFor: d.hiddenFor || [],
                        },
                        ...others,
                    ];
                });
            }
        });

        // DM rooms where user is participant
        const dmQuery = query(
            collection(db, "chat_rooms"),
            where("participants", "array-contains", user.uid),
            where("type", "==", "dm")
        );
        const dmUnsub = onSnapshot(dmQuery, (snap) => {
            const dmRooms: ChatRoom[] = snap.docs.map((d) => {
                const data = d.data();
                return {
                    id: d.id, type: "dm",
                    participants: data.participants || [],
                    displayNames: data.displayNames || {},
                    lastMsg: data.lastMsg || "",
                    lastMsgAt: data.lastMsgAt instanceof Timestamp ? data.lastMsgAt.toDate() : null,
                    hiddenFor: data.hiddenFor || [],
                };
            });
            setRooms((prev) => {
                const globals = prev.filter((r) => r.type === "global");
                return [...globals, ...dmRooms];
            });
        });

        return () => { globalUnsub(); dmUnsub(); };
    }, [user]);

    // ── Listen to messages of active room ────────────────────────────────────
    useEffect(() => {
        if (!user || !activeRoomId) return;
        const q = query(
            collection(db, "chat_messages"),
            where("roomId", "==", activeRoomId),
            orderBy("createdAt", "asc"),
            limit(80)
        );
        const unsub = onSnapshot(q, (snap) => {
            const msgs: ChatMessage[] = snap.docs.map((d) => {
                const data = d.data();
                return {
                    id: d.id,
                    roomId: data.roomId,
                    senderUid: data.senderUid,
                    senderName: data.senderName,
                    text: data.text,
                    createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(),
                    readBy: data.readBy || [],
                };
            });
            setMessages(msgs);
        });
        return () => unsub();
    }, [user, activeRoomId]);

    // ── Mark messages as read when room is opened ────────────────────────────
    const markAsRead = useCallback(async (roomId: string) => {
        if (!user) return;
        const q = query(
            collection(db, "chat_messages"),
            where("roomId", "==", roomId),
            orderBy("createdAt", "desc"),
            limit(50)
        );
        const snap = await getDocs(q);
        const batch = writeBatch(db);
        snap.docs.forEach((d) => {
            const data = d.data();
            if (!data.readBy?.includes(user.uid)) {
                batch.update(d.ref, { readBy: arrayUnion(user.uid) });
            }
        });
        await batch.commit();
    }, [user]);

    useEffect(() => {
        if (open && activeRoomId) markAsRead(activeRoomId);
    }, [open, activeRoomId, markAsRead]);

    // ── Compute unread counts ────────────────────────────────────────────────
    useEffect(() => {
        if (!user) return;
        const visibleRooms = rooms.filter((r) => !r.hiddenFor?.includes(user.uid));
        if (visibleRooms.length === 0) return;

        const unsubscribes = visibleRooms.map((room) => {
            const q = query(
                collection(db, "chat_messages"),
                where("roomId", "==", room.id),
                orderBy("createdAt", "desc"),
                limit(30)
            );
            return onSnapshot(q, (snap) => {
                const unread = snap.docs.filter((d) => {
                    const data = d.data();
                    return data.senderUid !== user.uid && !data.readBy?.includes(user.uid);
                }).length;
                setUnreadPerRoom((prev) => ({ ...prev, [room.id]: unread }));
            });
        });

        return () => unsubscribes.forEach((u) => u());
    }, [rooms, user]);

    useEffect(() => {
        setTotalUnread(Object.values(unreadPerRoom).reduce((s, n) => s + n, 0));
    }, [unreadPerRoom]);

    // ── Auto-scroll ──────────────────────────────────────────────────────────
    useEffect(() => {
        if (open) setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
    }, [messages, open, activeRoomId]);

    // ── Send message ─────────────────────────────────────────────────────────
    const handleSend = async () => {
        if (!input.trim() || !user || sending) return;
        const text = input.trim();
        setInput("");
        setSending(true);
        try {
            const activeRoom = rooms.find((r) => r.id === activeRoomId);
            const participants = activeRoom?.type === "dm"
                ? activeRoom.participants
                : [];

            await addDoc(collection(db, "chat_messages"), {
                roomId: activeRoomId,
                senderUid: user.uid,
                senderName: myName,
                text,
                createdAt: serverTimestamp(),
                readBy: [user.uid],
                participants,
            });

            // Update room lastMsg
            const roomRef = doc(db, "chat_rooms", activeRoomId);
            await updateDoc(roomRef, {
                lastMsg: text.slice(0, 30),
                lastMsgAt: serverTimestamp(),
                hiddenFor: [],
            });
        } finally {
            setSending(false);
        }
    };

    // ── Open/Create DM ───────────────────────────────────────────────────────
    const openDM = async (target: UserEntry) => {
        if (!user) return;
        const roomId = dmRoomId(user.uid, target.uid);
        const roomRef = doc(db, "chat_rooms", roomId);
        const snap = await getDoc(roomRef);
        if (!snap.exists()) {
            await setDoc(roomRef, {
                type: "dm",
                participants: [user.uid, target.uid],
                displayNames: { [user.uid]: myName, [target.uid]: target.name },
                lastMsg: "",
                lastMsgAt: null,
                hiddenFor: [],
            });
        } else if (snap.data().hiddenFor?.includes(user.uid)) {
            await updateDoc(roomRef, { hiddenFor: snap.data().hiddenFor.filter((u: string) => u !== user.uid) });
        }
        setActiveRoomId(roomId);
        setShowUserPicker(false);
    };

    // ── Delete (hide) room ───────────────────────────────────────────────────
    const hideRoom = async (roomId: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!user || roomId === "global") return;
        const roomRef = doc(db, "chat_rooms", roomId);
        await updateDoc(roomRef, { hiddenFor: arrayUnion(user.uid) });
        if (activeRoomId === roomId) setActiveRoomId("global");
    };

    // ── Outside click for user picker ────────────────────────────────────────
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setShowUserPicker(false);
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    const visibleRooms = rooms.filter((r) => !r.hiddenFor?.includes(user?.uid || ""));
    const activeRoom = visibleRooms.find((r) => r.id === activeRoomId) || visibleRooms[0];
    const totalParticipants = activeRoom?.type === "dm" ? 2 : Math.max(allUsers.length + 1, 1);

    return (
        <div className="fixed bottom-6 right-6 z-[9998] flex flex-col items-end gap-3 print:hidden">
            {open && (
                <div
                    className="bg-white rounded-2xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-300"
                    style={{ width: "520px", height: "480px" }}
                >
                    {/* ── Header ── */}
                    <div className="flex items-center justify-between px-4 py-3 bg-indigo-600 text-white shrink-0">
                        <div className="flex items-center gap-2">
                            <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
                            <span className="text-xs font-black tracking-tight">스태프 채팅</span>
                        </div>
                        <button onClick={() => setOpen(false)} className="hover:bg-indigo-700 p-1 rounded-full transition-colors">
                            <X size={14} />
                        </button>
                    </div>

                    {/* ── Body: Left panel + Right panel ── */}
                    <div className="flex flex-1 overflow-hidden">
                        {/* Left: Conversation list */}
                        <div className="w-36 shrink-0 border-r border-slate-100 flex flex-col bg-slate-50/50">
                            <div className="flex-1 overflow-y-auto custom-scrollbar">
                                {visibleRooms.map((room) => {
                                    const isActive = room.id === activeRoomId;
                                    const unread = unreadPerRoom[room.id] || 0;
                                    return (
                                        <div
                                            key={room.id}
                                            onClick={() => { setActiveRoomId(room.id); markAsRead(room.id); }}
                                            className={cn(
                                                "group relative flex items-center gap-2 px-2.5 py-2.5 cursor-pointer transition-all",
                                                isActive ? "bg-indigo-50 border-r-2 border-indigo-500" : "hover:bg-white"
                                            )}
                                        >
                                            {/* Avatar */}
                                            <div className={cn(
                                                "w-8 h-8 rounded-xl flex items-center justify-center text-[10px] font-black shrink-0",
                                                room.type === "global" ? "bg-indigo-100 text-indigo-600" : "bg-slate-200 text-slate-700"
                                            )}>
                                                {room.type === "global" ? <Users size={14} /> : roomInitial(room, user?.uid || "")}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className={cn("text-[10px] font-black truncate", isActive ? "text-indigo-700" : "text-slate-700")}>
                                                    {roomDisplayName(room, user?.uid || "")}
                                                </p>
                                                {room.lastMsg && (
                                                    <p className="text-[8px] text-slate-400 truncate">{room.lastMsg}</p>
                                                )}
                                            </div>
                                            {/* Unread badge */}
                                            {unread > 0 && (
                                                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 bg-rose-500 text-white text-[8px] font-black rounded-full flex items-center justify-center px-0.5">
                                                    {unread > 9 ? "9+" : unread}
                                                </span>
                                            )}
                                            {/* Delete button (only DMs) */}
                                            {room.type === "dm" && (
                                                <button
                                                    onClick={(e) => hideRoom(room.id, e)}
                                                    className="absolute bottom-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity p-0.5 hover:text-rose-500 text-slate-300"
                                                >
                                                    <Trash2 size={9} />
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            {/* New DM button */}
                            <div className="p-2 border-t border-slate-100 relative" ref={pickerRef}>
                                <button
                                    onClick={() => setShowUserPicker((p) => !p)}
                                    className="w-full flex items-center justify-center gap-1 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-600 text-[9px] font-black transition-colors"
                                >
                                    <Plus size={10} /> 새 대화
                                </button>
                                {showUserPicker && (
                                    <div className="absolute bottom-full left-0 mb-1 w-40 bg-white border border-slate-100 rounded-xl shadow-xl overflow-hidden z-10">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest px-3 py-2 border-b border-slate-50">대화 상대 선택</p>
                                        <div className="max-h-40 overflow-y-auto">
                                            {allUsers.length === 0 && (
                                                <p className="text-[9px] text-slate-400 text-center py-3">등록된 스태프 없음</p>
                                            )}
                                            {allUsers.map((u) => (
                                                <button
                                                    key={u.uid}
                                                    onClick={() => openDM(u)}
                                                    className="w-full text-left px-3 py-2 text-[10px] font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors flex items-center gap-2"
                                                >
                                                    <div className="w-5 h-5 bg-slate-100 rounded-lg flex items-center justify-center text-[8px] font-black shrink-0">
                                                        {u.name.slice(0, 1)}
                                                    </div>
                                                    {u.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Right: Messages */}
                        <div className="flex-1 flex flex-col overflow-hidden">
                            {/* Room title */}
                            <div className="px-3 py-2 border-b border-slate-100 bg-white shrink-0">
                                <p className="text-[10px] font-black text-slate-700">
                                    {activeRoom ? roomDisplayName(activeRoom, user?.uid || "") : "채팅"}
                                </p>
                                <p className="text-[8px] text-slate-400">
                                    {activeRoom?.type === "global" ? "전체 스태프" : "1:1 대화"}
                                </p>
                            </div>

                            {/* Messages */}
                            <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar bg-slate-50/30">
                                {messages.length === 0 && (
                                    <div className="text-center py-8 text-slate-400 text-[10px]">첫 메시지를 보내보세요!</div>
                                )}
                                {messages.map((msg, idx) => {
                                    const isMe = msg.senderUid === user?.uid;
                                    const unreadCount = totalParticipants - msg.readBy.length;
                                    const prevMsg = messages[idx - 1];
                                    const showDateDivider = !prevMsg || !isSameDay(prevMsg.createdAt, msg.createdAt);
                                    return (
                                        <div key={msg.id}>
                                        {showDateDivider && (
                                            <div className="flex items-center gap-2 my-3">
                                                <div className="flex-1 h-px bg-slate-200" />
                                                <span className="text-[8px] font-black text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full shrink-0">
                                                    {dateDividerLabel(msg.createdAt)}
                                                </span>
                                                <div className="flex-1 h-px bg-slate-200" />
                                            </div>
                                        )}
                                        <div className={cn("flex flex-col gap-0.5", isMe ? "items-end" : "items-start")}>
                                            {!isMe && (
                                                <span className="text-[8px] font-bold text-slate-400 px-1">{msg.senderName}</span>
                                            )}
                                            <div className={cn("flex items-end gap-1.5", isMe ? "flex-row-reverse" : "flex-row")}>
                                                <div className={cn(
                                                    "px-3 py-2 rounded-2xl text-[11px] max-w-[220px] leading-relaxed font-medium break-words",
                                                    isMe
                                                        ? "bg-indigo-600 text-white rounded-br-none"
                                                        : "bg-white text-slate-800 border border-slate-100 rounded-bl-none shadow-sm"
                                                )}>
                                                    {msg.text}
                                                </div>
                                                {/* Read receipt: KakaoTalk style */}
                                                <div className="flex flex-col items-end gap-0.5 shrink-0">
                                                    {isMe && unreadCount > 0 && (
                                                        <span className="text-[8px] font-black text-amber-500 leading-none">{unreadCount}</span>
                                                    )}
                                                    <span className="text-[7px] text-slate-300 leading-none">
                                                        {format(msg.createdAt, "HH:mm")}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        </div>
                                    );
                                })}
                                <div ref={bottomRef} />
                            </div>

                            {/* Input */}
                            <div className="p-2.5 border-t border-slate-100 flex gap-2 bg-white shrink-0">
                                <input
                                    className="flex-1 text-[11px] border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-400 bg-slate-50 placeholder:text-slate-300"
                                    placeholder="메시지 입력... (Enter 전송)"
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                                />
                                <button
                                    onClick={handleSend}
                                    disabled={sending || !input.trim()}
                                    className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-40 transition-all shrink-0"
                                >
                                    {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Floating button */}
            <button
                onClick={() => { setOpen((p) => !p); }}
                className={cn(
                    "w-14 h-14 text-white rounded-full shadow-lg hover:shadow-xl transition-all flex items-center justify-center relative",
                    open ? "bg-slate-700 hover:bg-slate-800" : "bg-indigo-600 hover:bg-indigo-700"
                )}
            >
                {/* Ping ring — only when unread & closed */}
                {!open && totalUnread > 0 && (
                    <>
                        <span className="absolute inset-0 rounded-full bg-indigo-500 animate-ping opacity-60" />
                        <span className="absolute inset-0 rounded-full bg-indigo-400 animate-pulse opacity-30" />
                    </>
                )}
                {open ? <X size={22} /> : <MessageCircle size={22} />}
                {!open && totalUnread > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white text-[9px] font-black rounded-full flex items-center justify-center border-2 border-white animate-bounce">
                        {totalUnread > 9 ? "9+" : totalUnread}
                    </span>
                )}
            </button>
        </div>
    );
}
