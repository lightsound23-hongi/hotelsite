"use client";

import { useEffect, useState, useRef } from "react";
import { MessageSquare, X, ChevronRight, User, Clock, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/lib/auth/AuthContext";
import { 
    collection, 
    query, 
    where, 
    orderBy, 
    onSnapshot, 
    limit,
    Timestamp 
} from "firebase/firestore";
import { format } from "date-fns";
import Link from "next/link";

interface PopoverMessage {
    id: string;
    senderName: string;
    title: string;
    message: string;
    type: "task" | "report" | "general";
    createdAt: Date;
    read: boolean;
}

interface MessengerPopoverProps {
    onClose: () => void;
}

export default function MessengerPopover({ onClose }: MessengerPopoverProps) {
    const { user } = useAuth();
    const [messages, setMessages] = useState<PopoverMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const popoverRef = useRef<HTMLDivElement>(null);

    // Handle outside click
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
                onClose();
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [onClose]);

    useEffect(() => {
        if (!user) return;

        const q = query(
            collection(db, "notifications"),
            where("recipientUids", "array-contains", user.uid),
            orderBy("createdAt", "desc"),
            limit(5)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => {
                const item = doc.data();
                const myStatus = item.recipients?.find((r: any) => r.uid === user.uid);
                return {
                    id: doc.id,
                    senderName: item.senderName,
                    title: item.title,
                    message: item.message,
                    type: item.type,
                    createdAt: item.createdAt instanceof Timestamp ? item.createdAt.toDate() : new Date(),
                    read: myStatus ? myStatus.read : false
                };
            }) as PopoverMessage[];
            setMessages(data);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user]);

    return (
        <div 
            ref={popoverRef}
            className="absolute top-full right-0 mt-3 w-80 bg-white border-2 border-slate-100 rounded-[32px] shadow-[0_20px_60px_-15px_rgba(79,70,229,0.25)] z-[100] overflow-hidden animate-in fade-in zoom-in-95 duration-200 origin-top-right ring-1 ring-black/[0.02]"
        >
            <div className="p-6 pb-2 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-100">
                        <MessageSquare className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <span className="text-sm font-black text-slate-900 tracking-tight block">사내 메시지 요약</span>
                        <span className="text-[10px] font-bold text-slate-400">최근 도착한 메시지</span>
                    </div>
                </div>
                <Button variant="ghost" size="icon" onClick={onClose} className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400">
                    <X className="w-4 h-4" />
                </Button>
            </div>

            <div className="p-6 space-y-4 max-h-[400px] overflow-y-auto custom-scrollbar">
                {loading ? (
                    <div className="space-y-4 py-4">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="flex gap-4 animate-pulse">
                                <div className="w-10 h-10 rounded-xl bg-slate-100 shrink-0" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-4 bg-slate-100 rounded-lg w-3/4" />
                                    <div className="h-3 bg-slate-50 rounded-lg w-1/2" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : messages.length > 0 ? (
                    messages.map((item) => (
                        <Link 
                            key={item.id} 
                            href="/messenger/" 
                            onClick={onClose}
                            className={cn(
                                "flex items-start gap-3 group -mx-2 px-2 py-2.5 rounded-2xl transition-all hover:bg-slate-50 relative",
                                !item.read && "bg-indigo-50/30"
                            )}
                        >
                            <div className={cn(
                                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-black text-xs shadow-sm",
                                item.type === "task" ? "bg-rose-100 text-rose-600" : 
                                item.type === "report" ? "bg-amber-100 text-amber-600" : "bg-indigo-100 text-indigo-600"
                            )}>
                                {item.senderName.substring(0, 1).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between mb-0.5">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                                        {item.senderName}
                                    </span>
                                    <span className="text-[9px] font-bold text-slate-300 tabular-nums">
                                        {format(item.createdAt, "MM.dd HH:mm")}
                                    </span>
                                </div>
                                <h4 className={cn(
                                    "text-xs font-bold truncate leading-tight",
                                    !item.read ? "text-slate-900" : "text-slate-500"
                                )}>
                                    {item.title}
                                </h4>
                                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                    {item.message}
                                </p>
                            </div>
                            {!item.read && (
                                <span className="absolute top-3 right-2 w-1.5 h-1.5 bg-rose-500 rounded-full border border-white shadow-sm" />
                            )}
                        </Link>
                    ))
                ) : (
                    <div className="py-12 flex flex-col items-center justify-center text-slate-400 text-center">
                        <Bell className="w-10 h-10 text-slate-100 mb-3" />
                        <p className="text-xs font-black text-slate-600">도착한 메시지가 없습니다.</p>
                        <p className="text-[10px] font-bold text-slate-400 mt-1">업무 공유가 필요하면 메시지를 보내보세요.</p>
                    </div>
                )}
            </div>

            <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100">
                <Link href="/messenger/" onClick={onClose} className="w-full">
                    <Button 
                        variant="ghost" 
                        className="w-full rounded-xl h-10 text-[11px] font-black text-indigo-600 hover:text-white hover:bg-indigo-600 transition-all gap-2"
                    >
                        메신저 전체 보기
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                </Link>
            </div>
            
            <div className="px-6 py-3 bg-white border-t border-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <User className="w-3 h-3 text-slate-300" />
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Internal Communication</span>
                </div>
                <div className="flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5 text-slate-300" />
                    <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Secured</span>
                </div>
            </div>
        </div>
    );
}
