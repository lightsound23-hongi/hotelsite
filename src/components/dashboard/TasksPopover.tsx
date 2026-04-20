"use client";

import { useEffect, useState, useRef } from "react";
import { Clock, X, CheckCircle2, AlertCircle, Calendar, MessageSquare, ChevronRight, Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { db } from "@/lib/firebase/config";
import { 
    collection, 
    query, 
    onSnapshot, 
    orderBy, 
    Timestamp,
    addDoc,
    serverTimestamp
} from "firebase/firestore";
import { format, isAfter, isBefore, startOfDay, addDays } from "date-fns";
import Link from "next/link";

interface PopoverTask {
    id: string;
    text: string;
    time: string;
    date?: Date;
    priority: 'high' | 'medium' | 'low';
    done: boolean;
    type: 'memo' | 'calendar';
}

interface TasksPopoverProps {
    onClose: () => void;
}

export default function TasksPopover({ onClose }: TasksPopoverProps) {
    const [tasks, setTasks] = useState<PopoverTask[]>([]);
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

    const [activeTab, setActiveTab] = useState<'work' | 'memo'>('work');
    const [quickNote, setQuickNote] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    const handleQuickSave = async () => {
        if (!quickNote.trim()) return;
        setIsSaving(true);
        try {
            if (activeTab === 'work') {
                await addDoc(collection(db, "calendar_tasks"), {
                    title: quickNote,
                    date: Timestamp.fromDate(new Date()),
                    status: 'todo',
                    createdAt: serverTimestamp(),
                    priority: 'medium',
                    assignee: "Manager"
                });
            } else {
                await addDoc(collection(db, "memos"), {
                    content: quickNote,
                    date: format(new Date(), "yyyy-MM-dd"),
                    completed: false,
                    status: 'todo',
                    priority: 'medium',
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
            }
            setQuickNote("");
        } catch (error) {
            console.error("Error saving note:", error);
        } finally {
            setIsSaving(false);
        }
    };

    useEffect(() => {
        const today = startOfDay(new Date());
        const tenDaysLater = addDays(today, 10);

        // 1. Fetch Memos (Real-time)
        const memosQuery = query(
            collection(db, "memos"),
            orderBy("date", "asc")
        );

        // 2. Fetch Calendar Tasks (Real-time)
        const calendarQuery = query(
            collection(db, "calendar_tasks"),
            orderBy("date", "asc")
        );

        const currentMemos = new Map<string, PopoverTask>();
        const currentCalendar = new Map<string, PopoverTask>();

        const updateAll = () => {
            const allTasks = [
                ...Array.from(currentMemos.values()),
                ...Array.from(currentCalendar.values())
            ];

            // Filter Memos: Date >= Today
            const filteredMemos = allTasks
                .filter(t => t.type === 'memo' && (!t.date || !isBefore(startOfDay(t.date), today)));
            
            // Filter Calendar: Date within [Today, Today+10]
            const filteredCalendar = allTasks
                .filter(t => t.type === 'calendar' && !isBefore(startOfDay(t.date!), today) && !isAfter(startOfDay(t.date!), tenDaysLater))
                .sort((a, b) => {
                    // Sort by priority (high first) then date
                    const priorityScore = { high: 0, medium: 1, low: 2 };
                    if (priorityScore[a.priority] !== priorityScore[b.priority]) {
                        return priorityScore[a.priority] - priorityScore[b.priority];
                    }
                    return a.date!.getTime() - b.date!.getTime();
                })
                .slice(0, 5); // Limit to 5 calendar tasks

            const finalTasks = [...filteredMemos.slice(0, 5), ...filteredCalendar].sort((a, b) => {
                if (!a.date) return 1;
                if (!b.date) return -1;
                return a.date.getTime() - b.date.getTime();
            });

            setTasks(finalTasks);
            setLoading(false);
        };

        const unsubMemos = onSnapshot(memosQuery, (snapshot) => {
            currentMemos.clear();
            snapshot.forEach(doc => {
                const data = doc.data();
                const taskDate = data.date ? new Date(data.date) : null;
                currentMemos.set(doc.id, {
                    id: doc.id,
                    text: data.content,
                    time: data.date || "No date",
                    date: taskDate || undefined,
                    priority: 'medium',
                    done: false,
                    type: 'memo'
                });
            });
            updateAll();
        });

        const unsubCalendar = onSnapshot(calendarQuery, (snapshot) => {
            currentCalendar.clear();
            snapshot.forEach(doc => {
                const data = doc.data();
                const taskDate = data.date instanceof Timestamp ? data.date.toDate() : new Date(data.date);
                currentCalendar.set(doc.id, {
                    id: doc.id,
                    text: data.title,
                    time: format(taskDate, "yyyy-MM-dd"),
                    date: taskDate,
                    priority: data.priority || 'medium',
                    done: data.completed || false,
                    type: 'calendar'
                });
            });
            updateAll();
        });

        return () => {
            unsubMemos();
            unsubCalendar();
        };
    }, []);

    return (
        <div 
            ref={popoverRef}
            className="absolute top-full right-0 mt-3 w-80 bg-white border-2 border-slate-100 rounded-[32px] shadow-[0_20px_60px_-15px_rgba(79,70,229,0.25)] z-[100] overflow-hidden animate-in fade-in zoom-in-95 duration-200 origin-top-right ring-1 ring-black/[0.02]"
        >
            <div className="p-6 pb-2 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-100">
                        <Clock className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <span className="text-sm font-black text-slate-900 tracking-tight block">관리자 워크 센터</span>
                        <span className="text-[10px] font-bold text-slate-400">실시간 통합 업무 & 메모</span>
                    </div>
                </div>
                <Button variant="ghost" size="icon" onClick={onClose} className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400">
                    <X className="w-4 h-4" />
                </Button>
            </div>

            {/* Quick Entry Notepad Integration */}
            <div className="px-6 py-2">
                <div className="bg-slate-50 rounded-[24px] p-2 flex gap-1 mb-3 ring-1 ring-slate-100">
                    <button 
                        onClick={() => setActiveTab('work')}
                        className={cn(
                            "flex-1 py-1.5 rounded-2xl text-[9px] font-black uppercase tracking-widest transition-all",
                            activeTab === 'work' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                        )}
                    >
                        Work
                    </button>
                    <button 
                        onClick={() => setActiveTab('memo')}
                        className={cn(
                            "flex-1 py-1.5 rounded-2xl text-[9px] font-black uppercase tracking-widest transition-all",
                            activeTab === 'memo' ? "bg-white text-emerald-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                        )}
                    >
                        Memo
                    </button>
                </div>
                <div className="relative group/box">
                    <textarea 
                        value={quickNote}
                        onChange={(e) => setQuickNote(e.target.value)}
                        placeholder={activeTab === 'work' ? "캘린더 연동 업무 입력..." : "개인 기억 메모 입력..."}
                        className="w-full min-h-[60px] bg-slate-50 border-none rounded-2xl p-3 text-[11px] font-bold placeholder:text-slate-300 focus:ring-2 ring-indigo-500/10 resize-none transition-all"
                    />
                    <Button 
                        size="icon"
                        variant="ghost"
                        disabled={isSaving || !quickNote.trim()}
                        onClick={handleQuickSave}
                        className={cn(
                            "absolute bottom-2 right-2 w-7 h-7 rounded-lg transition-all",
                            activeTab === 'work' ? "text-indigo-600 hover:bg-indigo-50" : "text-emerald-600 hover:bg-emerald-50"
                        )}
                    >
                        {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-4 h-4" />}
                    </Button>
                </div>
            </div>

            <div className="px-6 pt-2">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">실시간 업무 현황</span>
            </div>

            <div className="p-6 pt-2 space-y-4 max-h-[300px] overflow-y-auto custom-scrollbar">
                {loading ? (
                    <div className="space-y-4 py-4">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="flex gap-4 animate-pulse">
                                <div className="w-6 h-6 rounded-full bg-slate-100 shrink-0" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-4 bg-slate-100 rounded-lg w-3/4" />
                                    <div className="h-3 bg-slate-50 rounded-lg w-1/2" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : tasks.length > 0 ? (
                    tasks.map((item) => (
                        <div 
                            key={item.id} 
                            className="flex items-start gap-3 group -mx-2 px-2 py-2 rounded-xl transition-all hover:bg-slate-50"
                        >
                            <div className={cn(
                                "mt-1 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0",
                                item.done 
                                    ? "bg-emerald-500 border-emerald-500" 
                                    : "bg-white border-slate-200"
                            )}>
                                {item.done ? (
                                    <CheckCircle2 className="w-3 h-3 text-white" />
                                ) : (
                                    <div className={cn(
                                        "w-2 h-2 rounded-full",
                                        item.type === 'memo' ? "bg-amber-400" : "bg-indigo-400"
                                    )} />
                                )}
                            </div>
                            <div className="flex-1 min-w-0">
                                <span className={cn(
                                    "text-xs font-bold block leading-snug break-words",
                                    item.done ? "text-slate-400 line-through" : "text-slate-700"
                                )}>
                                    {item.text}
                                </span>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter shrink-0">
                                        {item.type === 'memo' ? (
                                            <span className="flex items-center gap-1"><MessageSquare className="w-2.5 h-2.5" /> Memo</span>
                                        ) : (
                                            <span className="flex items-center gap-1"><Calendar className="w-2.5 h-2.5" /> Calendar</span>
                                        )}
                                    </span>
                                    <span className="text-[10px] font-bold text-slate-300 tabular-nums truncate">{item.time}</span>
                                </div>
                                {!item.done && item.priority === 'high' && (
                                    <div className="flex items-center gap-1 mt-1">
                                        <AlertCircle className="w-2.5 h-2.5 text-rose-500" />
                                        <span className="text-[9px] font-black text-rose-500 uppercase">Emergency</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="py-12 flex flex-col items-center justify-center text-slate-400 text-center">
                        <CheckCircle2 className="w-10 h-10 text-slate-100 mb-3" />
                        <p className="text-xs font-black text-slate-600">현재 예정된 업무가 없습니다.</p>
                        <p className="text-[10px] font-bold text-slate-400 mt-1">업무 메모나 일정을 추가해 보세요.</p>
                    </div>
                )}
            </div>

            <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100">
                <Link href="/notifications/" onClick={onClose} className="w-full">
                    <Button 
                        variant="ghost" 
                        className="w-full rounded-xl h-10 text-[11px] font-black text-indigo-600 hover:text-white hover:bg-indigo-600 transition-all gap-2"
                    >
                        전체 알림 보기
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                </Link>
            </div>
            
            <div className="px-6 py-3 bg-white border-t border-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Live Sync</span>
                </div>
                <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Harmony Dashboard</span>
            </div>
        </div>
    );
}
