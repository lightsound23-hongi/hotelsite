"use client";

import React, { useState, useEffect, ChangeEvent, Suspense } from "react";
import {
    addMemo,
    deleteMemo,
    updateMemo,
    toggleMemoCompletion,
    updateMemoStatus,
    updateSubTaskStatus,
    getMemosRealtime,
    Memo
} from "@/lib/firebase/memoService";
import { getAllUsers, UserProfile } from "@/lib/firebase/userService";
import { db } from "@/lib/firebase/config";
import { collection, query, orderBy, getDocs, Timestamp, onSnapshot } from "firebase/firestore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    ChevronLeft,
    Plus,
    Trash2,
    Edit2,
    X,
    Search,
    FileText,
    Clock,
    CheckCircle2,
    AlertCircle,
    LayoutGrid,
    ListTodo,
    Calendar as CalendarIcon,
    MessageSquare,
    ChevronRight,
    Tag,
    Trello,
    User,
    Check,
    LayoutList,
    Columns2,
    AlertTriangle,
    Flag,
    Target,
    Users
} from "lucide-react";
import { 
    format, 
    differenceInDays, 
    isToday, 
    isPast, 
    startOfDay, 
    formatDistanceToNow, 
    isSameDay, 
    parseISO,
    startOfMonth,
    endOfMonth,
    startOfWeek,
    endOfWeek,
    addDays,
    subMonths,
    addMonths,
    isSameMonth
} from "date-fns";
import { ko } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useAlert } from "@/lib/contexts/AlertContext";
import { useSearchParams, useRouter } from "next/navigation";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";

interface TaskItem {
    id: string;
    text: string;
    time: string;
    date?: Date;
    priority: 'high' | 'medium' | 'low';
    done: boolean;
    type: 'memo' | 'calendar';
    taskType?: 'instruction' | 'report';
}

const AVAILABLE_TAGS = [
    { id: 'reservation', label: '예약', color: 'bg-blue-100 text-blue-600 border-blue-200' },
    { id: 'cleaning', label: '청소', color: 'bg-emerald-100 text-emerald-600 border-emerald-200' },
    { id: 'urgent', label: '긴급', color: 'bg-rose-100 text-rose-600 border-rose-200' },
    { id: 'maintenance', label: '시설점검', color: 'bg-amber-100 text-amber-600 border-amber-200' },
    { id: 'cs', label: '고객응대', color: 'bg-purple-100 text-purple-600 border-purple-200' },
];

const PRIORITIES = [
    { value: 'low', label: '낮음', color: 'bg-slate-100 text-slate-600' },
    { value: 'medium', label: '보통', color: 'bg-indigo-50 text-indigo-600' },
    { value: 'high', label: '높음', color: 'bg-rose-50 text-rose-600' },
];

const getDDay = (dateStr: string) => {
    if (!dateStr) return null;
    const targetDate = startOfDay(new Date(dateStr));
    const today = startOfDay(new Date());
    const diff = differenceInDays(targetDate, today);

    if (isToday(targetDate)) return { label: "D-Day", color: "bg-rose-500 text-white" };
    if (isPast(targetDate)) return { label: `기한지남 (${Math.abs(diff)}일)`, color: "bg-slate-800 text-white" };
    if (diff <= 3) return { label: `D-${diff}`, color: "bg-amber-500 text-white" };
    return { label: `D-${diff}`, color: "bg-indigo-100 text-indigo-600" };
};

interface MemoSubProps {
    memo: Memo;
    staffList: UserProfile[];
    editingId: string | null;
    setEditingId: (id: string | null) => void;
    handleDeleteMemo: (id: string) => void;
    handleToggleComplete: (id: string, current: boolean) => void;
    handleToggleSubTask: (memoId: string, subTaskId: string, current: boolean) => void;
    handleUpdateMemo: (id: string, content: string, date: string, priority: 'low' | 'medium' | 'high', assigneeId: string, tags: string[], subTasks?: any, taskType?: 'instruction' | 'report') => void;
}

function MemoCard({ memo, staffList, editingId, setEditingId, handleDeleteMemo, handleToggleComplete, handleToggleSubTask, handleUpdateMemo }: MemoSubProps) {
    const isEditing = editingId === memo.id;

    return (
        <Card className="border-none shadow-premium bg-white group hover:translate-y-[-4px] transition-all duration-300 relative overflow-hidden flex flex-col h-full">
            {memo.date && (
                <div className={cn(
                    "absolute top-0 right-0 px-3 py-1 text-[9px] font-black rounded-bl-xl shadow-sm z-10",
                    getDDay(memo.date)?.color
                )}>
                    {getDDay(memo.date)?.label}
                </div>
            )}
            
            <CardHeader className="pb-2 pt-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-slate-400">
                        <Clock className="w-3.5 h-3.5" />
                        <span className="text-[10px] font-bold">
                            {memo.createdAt instanceof Timestamp
                                ? format(memo.createdAt.toDate(), "yyyy.MM.dd HH:mm", { locale: ko })
                                : "저장 중..."}
                        </span>
                        {memo.taskType && (
                            <span className={cn(
                                "text-[9px] font-black px-2 py-0.5 rounded-md uppercase ml-1",
                                memo.taskType === 'instruction' 
                                    ? "bg-indigo-50 text-indigo-600 border border-indigo-100" 
                                    : "bg-emerald-50 text-emerald-600 border border-emerald-100"
                            )}>
                                {memo.taskType === 'instruction' ? "지시" : "보고"}
                            </span>
                        )}
                    </div>
                    <button 
                        onClick={() => handleToggleComplete(memo.id, memo.completed)}
                        className={cn(
                            "h-6 w-6 rounded-lg border flex items-center justify-center transition-all",
                            memo.completed 
                                ? "bg-emerald-500 border-emerald-500 text-white" 
                                : "border-slate-200 text-transparent hover:border-indigo-400"
                        )}
                    >
                        <CheckCircle2 size={14} className={memo.completed ? "opacity-100" : "opacity-0"} />
                    </button>
                </div>
            </CardHeader>

            <CardContent className="flex-1 px-6 pb-6">
                {isEditing ? (
                    <div className="space-y-4">
                        <Textarea
                            id={`edit-content-${memo.id}`}
                            defaultValue={memo.content}
                            className="min-h-[120px] bg-slate-50 font-medium text-xs rounded-xl"
                        />
                        <div className="grid grid-cols-2 gap-2">
                            <Input
                                id={`edit-date-${memo.id}`}
                                type="date"
                                defaultValue={memo.date || ""}
                                className="h-9 bg-slate-50 font-medium text-xs rounded-xl"
                            />
                            <select 
                                id={`edit-priority-${memo.id}`}
                                className="h-9 px-3 bg-slate-50 rounded-xl font-medium text-xs outline-none"
                                defaultValue={memo.priority}
                            >
                                {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                            </select>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <select 
                                id={`edit-assigneeId-${memo.id}`}
                                className="h-9 px-3 bg-slate-50 rounded-xl font-medium text-xs outline-none"
                                defaultValue={memo.assigneeId || ""}
                            >
                                <option value="">담당자 선택</option>
                                {staffList.map(s => <option key={s.uid} value={s.uid}>{s.displayName || s.id}</option>)}
                            </select>
                            <select 
                                id={`edit-taskType-${memo.id}`}
                                className="h-9 px-3 bg-slate-50 rounded-xl font-medium text-xs outline-none"
                                defaultValue={memo.taskType || 'instruction'}
                            >
                                <option value="instruction">업무 지시</option>
                                <option value="report">업무 보고</option>
                            </select>
                        </div>
                        <div className="flex gap-2">
                            <Button 
                                size="sm" 
                                className="flex-1 bg-indigo-600 font-black text-[10px]"
                                onClick={() => {
                                    const content = (document.getElementById(`edit-content-${memo.id}`) as HTMLTextAreaElement).value;
                                    const date = (document.getElementById(`edit-date-${memo.id}`) as HTMLInputElement).value;
                                    const priority = (document.getElementById(`edit-priority-${memo.id}`) as HTMLSelectElement).value as 'low' | 'medium' | 'high';
                                    const assigneeId = (document.getElementById(`edit-assigneeId-${memo.id}`) as HTMLSelectElement).value;
                                    const taskType = (document.getElementById(`edit-taskType-${memo.id}`) as HTMLSelectElement).value as 'instruction' | 'report';
                                    handleUpdateMemo(memo.id, content, date, priority, assigneeId, memo.tags || [], undefined, taskType);
                                }}
                            >
                                저장
                            </Button>
                            <Button size="sm" variant="outline" className="flex-1 font-black text-[10px]" onClick={() => setEditingId(null)}>취소</Button>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <p className={cn(
                            "text-sm font-bold leading-relaxed whitespace-pre-wrap",
                            memo.completed ? "text-slate-400 line-through" : "text-slate-700"
                        )}>
                            {memo.content}
                        </p>
                        
                        {/* Subtasks (Checklist) */}
                        {memo.subTasks && memo.subTasks.length > 0 && (
                            <div className="space-y-1.5 pt-2">
                                {memo.subTasks.map(st => (
                                    <div 
                                        key={st.id} 
                                        className="flex items-center gap-2 group/st cursor-pointer"
                                        onClick={() => handleToggleSubTask(memo.id, st.id, st.completed)}
                                    >
                                        <div className={cn(
                                            "w-4 h-4 rounded border flex items-center justify-center transition-all",
                                            st.completed ? "bg-indigo-500 border-indigo-500 text-white" : "border-slate-200 text-transparent group-hover/st:border-indigo-300"
                                        )}>
                                            <Check size={10} />
                                        </div>
                                        <span className={cn(
                                            "text-[11px] font-bold transition-all",
                                            st.completed ? "text-slate-400 line-through" : "text-slate-600"
                                        )}>
                                            {st.text}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex flex-wrap gap-1.5">
                            {memo.tags?.map(tId => {
                                const tag = AVAILABLE_TAGS.find(at => at.id === tId);
                                if (!tag) return null;
                                return (
                                    <span key={tId} className={cn("px-2 py-0.5 rounded-lg border text-[8px] font-black uppercase tracking-tighter", tag.color)}>
                                        #{tag.label}
                                    </span>
                                );
                            })}
                        </div>
                    </div>
                )}
            </CardContent>

            <div className="px-6 pb-6 mt-auto">
                <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                    <div className="flex items-center gap-2">
                        <span className={cn(
                            "text-[9px] font-black px-2 py-0.5 rounded-full uppercase",
                            PRIORITIES.find(p => p.value === memo.priority)?.color || PRIORITIES[1].color
                        )}>
                            {PRIORITIES.find(p => p.value === memo.priority)?.label || "보통"}
                        </span>
                        {memo.assignee && (
                            <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-0.5 rounded-full border border-slate-100">
                                <div className="w-4 h-4 rounded-full bg-slate-200 flex items-center justify-center text-[8px] font-black text-slate-500 uppercase overflow-hidden">
                                    {memo.assignee.slice(0, 1)}
                                </div>
                                <span className="text-[9px] font-black text-slate-500">{memo.assignee}</span>
                            </div>
                        )}
                    </div>
                    {!isEditing && (
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setEditingId(memo.id)}
                                className="h-7 w-7 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                            >
                                <Edit2 className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteMemo(memo.id)}
                                className="h-7 w-7 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </Card>
    );
}

// Separate component to handle searchParams in Suspense boundary
function MemoContent() {
    const { showAlert } = useAlert();
    const searchParams = useSearchParams();
    const router = useRouter();
    const activeTab = searchParams.get("tab") || "tasks";

    const [memos, setMemos] = useState<Memo[]>([]);
    const [tasks, setTasks] = useState<TaskItem[]>([]);
    const [marketingTasks, setMarketingTasks] = useState<any[]>([]);
    const [staffList, setStaffList] = useState<UserProfile[]>([]);
    const [loading, setLoading] = useState(true);
    const [isAdding, setIsAdding] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [viewMode, setViewMode] = useState<'list' | 'kanban' | 'calendar'>('list');

    // Form states
    const [newContent, setNewContent] = useState("");
    const [newDate, setNewDate] = useState("");
    const [newPriority, setNewPriority] = useState<'low' | 'medium' | 'high'>('medium');
    const [newAssigneeId, setNewAssigneeId] = useState("");
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [subTaskInput, setSubTaskInput] = useState("");
    const [newSubTasks, setNewSubTasks] = useState<{ id: string; text: string; completed: boolean }[]>([]);
    const [newTaskType, setNewTaskType] = useState<'instruction' | 'report'>('instruction');
    const [calendarMode, setCalendarMode] = useState<'month' | 'week'>('month');


    useEffect(() => {
        const fetchUsers = async () => {
            const users = await getAllUsers();
            setStaffList(users);
            if (users.length > 0) setNewAssigneeId(users[0].uid);
        };
        fetchUsers();

        const q = query(collection(db, 'memos'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const memoData = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as Memo[];
            setMemos(memoData);
            setLoading(false);
        });

        const qMarketing = query(collection(db, 'calendar_tasks'));
        const unsubscribeMarketing = onSnapshot(qMarketing, (snapshot) => {
            const taskData = snapshot.docs.map(doc => ({
                id: doc.id,
                type: 'marketing',
                ...doc.data(),
                dateObj: (doc.data().date as Timestamp)?.toDate()
            }));
            setMarketingTasks(taskData);
        });

        return () => {
            unsubscribe();
            unsubscribeMarketing();
        };
    }, []);

    const handleTabChange = (tab: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set("tab", tab);
        router.push(`/memo?${params.toString()}`);
    };

    const handleAddSubTask = () => {
        if (!subTaskInput.trim()) return;
        const newSubTask = {
            id: Math.random().toString(36).substr(2, 9),
            text: subTaskInput.trim(),
            completed: false
        };
        setNewSubTasks([...newSubTasks, newSubTask]);
        setSubTaskInput("");
    };

    const removeNewSubTask = (id: string) => {
        setNewSubTasks(newSubTasks.filter(st => st.id !== id));
    };

    const handleAdd = async () => {
        if (!newContent.trim()) return;

        try {
            const assignee = staffList.find(s => s.uid === newAssigneeId)?.displayName || "";
            await addMemo(newContent, newDate, newPriority, assignee, newAssigneeId, selectedTags, newSubTasks, newTaskType);
            setNewContent("");
            setNewDate("");
            setNewPriority('medium');
            setSelectedTags([]);
            setNewSubTasks([]);
            setIsAdding(false);
        } catch (error) {
            console.error("Error adding memo:", error);
        }
    };

    const handleDeleteMemo = async (id: string) => {
        showAlert({
            title: "메모 삭제",
            message: "정말 이 업무/메모를 삭제하시겠습니까?",
            type: "warning",
            showCancel: true,
            confirmText: "삭제",
            cancelText: "취소",
            onConfirm: async () => {
                try {
                    await deleteMemo(id);
                } catch (error) {
                    console.error("Error deleting memo:", error);
                }
            }
        });
    };

    const handleToggleSubTask = async (memoId: string, subTaskId: string, current: boolean) => {
        try {
            await updateSubTaskStatus(memoId, subTaskId, !current);
        } catch (error) {
            console.error("Error toggling subtask:", error);
        }
    };

    const handleUpdateMemo = async (id: string, content: string, date: string, priority: 'low' | 'medium' | 'high', assigneeId: string, tags: string[], subTasks?: any, taskType?: 'instruction' | 'report') => {
        try {
            const assignee = staffList.find(s => s.uid === assigneeId)?.displayName || "";
            await updateMemo(id, content, date, priority, assignee, assigneeId, undefined, tags, subTasks, taskType);
            setEditingId(null);
        } catch (error) {
            console.error("Error updating memo:", error);
        }
    };

    const handleToggleComplete = async (id: string, current: boolean) => {
        try {
            await toggleMemoCompletion(id, !current);
        } catch (error) {
            console.error("Error toggling completion:", error);
        }
    };

    const filteredMemos = memos.filter(m =>
        m.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.date && m.date.includes(searchQuery))
    );

    return (
        <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
            {/* Header section with Tabs */}
            <div className="flex flex-col space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                        <h2 className="text-3xl font-black tracking-tight text-slate-900 uppercase">
                            업무 관리 센터
                        </h2>
                        <p className="text-slate-500 font-bold text-xs tracking-tighter flex items-center gap-2 mt-1">
                            <ListTodo className="w-3.5 h-3.5 text-indigo-500" /> 
                            실시간 업무 지시, 보고 및 일정 관리를 위한 통합 센터입니다.
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="bg-slate-100/80 p-1.5 rounded-2xl flex items-center gap-1">
                            <Button
                                onClick={() => handleTabChange("memo")}
                                variant={activeTab === "memo" ? "default" : "ghost"}
                                className={cn(
                                    "h-9 px-4 rounded-xl text-xs font-black transition-all",
                                    activeTab === "memo" 
                                        ? "bg-white text-indigo-600 shadow-sm hover:bg-white" 
                                        : "text-slate-500 hover:text-indigo-600 hover:bg-white/50"
                                )}
                            >
                                <LayoutGrid className="w-3.5 h-3.5 mr-2" />
                                메모장
                            </Button>
                            <Button
                                onClick={() => handleTabChange("tasks")}
                                variant={activeTab === "tasks" ? "default" : "ghost"}
                                className={cn(
                                    "h-9 px-4 rounded-xl text-xs font-black transition-all",
                                    activeTab === "tasks" 
                                        ? "bg-white text-amber-600 shadow-sm hover:bg-white" 
                                        : "text-slate-500 hover:text-amber-600 hover:bg-white/50"
                                )}
                            >
                                업무 지시/보고
                            </Button>
                        </div>
                        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl w-fit">
                            <Button 
                                variant={viewMode === 'list' ? 'default' : 'ghost'} 
                                size="sm" 
                                onClick={() => setViewMode('list')}
                                className={cn("rounded-xl text-[10px] font-black h-8 px-4 transition-all text-slate-500", viewMode === 'list' && "bg-white text-slate-900 shadow-sm")}
                            >
                                <LayoutList className="w-3.5 h-3.5 mr-1.5" /> 리스트
                            </Button>
                            <Button 
                                variant={viewMode === 'kanban' ? 'default' : 'ghost'} 
                                size="sm" 
                                onClick={() => setViewMode('kanban')}
                                className={cn("rounded-xl text-[10px] font-black h-8 px-4 transition-all text-slate-500", viewMode === 'kanban' && "bg-white text-slate-900 shadow-sm")}
                            >
                                <Columns2 className="w-3.5 h-3.5 mr-1.5" /> 칸반
                            </Button>
                            <Button 
                                variant={viewMode === 'calendar' ? 'default' : 'ghost'} 
                                size="sm" 
                                onClick={() => setViewMode('calendar')}
                                className={cn("rounded-xl text-[10px] font-black h-8 px-4 transition-all text-slate-500", viewMode === 'calendar' && "bg-white text-slate-900 shadow-sm")}
                            >
                                <CalendarIcon className="w-3.5 h-3.5 mr-1.5" /> 캘린더
                            </Button>
                        </div>
                        <div className="h-8 w-[1px] bg-slate-200 mx-1 hidden md:block" />
                        <div className="relative group">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                            <Input
                                placeholder={activeTab === 'memo' ? "메모 검색..." : "업무 검색..."}
                                className="pl-10 h-10 w-48 md:w-64 bg-white border-slate-200 rounded-xl focus:ring-4 ring-indigo-500/10 transition-all font-medium text-sm"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                        {activeTab === 'memo' && (
                            <Button
                                onClick={() => setIsAdding(true)}
                                className="bg-indigo-600 hover:bg-slate-900 text-white rounded-xl px-4 font-black text-xs h-10 shadow-lg shadow-indigo-100 transition-all active:scale-95"
                            >
                                <Plus className="w-4 h-4 mr-2" /> 새 메모 작성
                            </Button>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-9 space-y-8">
                    {activeTab === "memo" ? (
                        <>
                            {/* Add Memo Form */}
                            {isAdding && (
                                <Card className="border-2 border-indigo-100 shadow-xl shadow-indigo-50/50 bg-white overflow-hidden animate-in zoom-in-95 duration-300">
                                    <CardHeader className="bg-indigo-50/50 pb-4">
                                        <CardTitle className="text-sm font-black text-indigo-900 flex items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <span>새 업무 작성</span>
                                                <div className="flex items-center gap-1 bg-white/50 p-1 rounded-xl border border-indigo-100">
                                                    <Button
                                                        type="button"
                                                        variant={newTaskType === 'instruction' ? 'default' : 'ghost'}
                                                        size="sm"
                                                        onClick={() => setNewTaskType('instruction')}
                                                        className={cn(
                                                            "h-7 px-3 rounded-lg text-[10px] font-black transition-all",
                                                            newTaskType === 'instruction' ? "bg-indigo-600 text-white shadow-sm" : "text-indigo-400 hover:text-indigo-600"
                                                        )}
                                                    >
                                                        업무 지시
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant={newTaskType === 'report' ? 'default' : 'ghost'}
                                                        size="sm"
                                                        onClick={() => setNewTaskType('report')}
                                                        className={cn(
                                                            "h-7 px-3 rounded-lg text-[10px] font-black transition-all",
                                                            newTaskType === 'report' ? "bg-emerald-600 text-white shadow-sm" : "text-emerald-400 hover:text-emerald-600"
                                                        )}
                                                    >
                                                        업무 보고
                                                    </Button>
                                                </div>
                                            </div>
                                            <Button variant="ghost" size="icon" onClick={() => setIsAdding(false)} className="h-8 w-8 rounded-lg hover:bg-indigo-100">
                                                <X className="w-4 h-4" />
                                            </Button>
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-4">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">메모 내용</label>
                                            <Textarea
                                                placeholder="기록할 내용을 입력하세요..."
                                                className="min-h-[100px] resize-none border-slate-100 bg-slate-50/50 rounded-2xl focus:bg-white focus:ring-4 ring-indigo-500/10 transition-all font-medium"
                                                value={newContent}
                                                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNewContent(e.target.value)}
                                            />
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">목표 날짜</label>
                                                <Input
                                                    type="date"
                                                    className="h-11 border-slate-100 bg-slate-50/50 rounded-xl font-medium"
                                                    value={newDate}
                                                    onChange={(e) => setNewDate(e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">우선순위</label>
                                                <select 
                                                    className="w-full h-11 px-4 border-slate-100 bg-slate-50/50 rounded-xl font-medium text-sm outline-none focus:ring-4 ring-indigo-500/10 transition-all"
                                                    value={newPriority}
                                                    onChange={(e) => setNewPriority(e.target.value as 'low' | 'medium' | 'high')}
                                                >
                                                    {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                                                </select>
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">담당자</label>
                                                <select 
                                                    className="w-full h-11 px-4 border-slate-100 bg-slate-50/50 rounded-xl font-medium text-sm outline-none focus:ring-4 ring-indigo-500/10 transition-all"
                                                    value={newAssigneeId}
                                                    onChange={(e) => setNewAssigneeId(e.target.value)}
                                                >
                                                    {staffList.map(s => <option key={s.uid} value={s.uid}>{s.displayName || s.id}</option>)}
                                                </select>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">하위 업무 (체크리스트)</label>
                                            <div className="flex gap-2">
                                                <Input 
                                                    placeholder="하위 항목 추가..." 
                                                    value={subTaskInput}
                                                    onChange={(e) => setSubTaskInput(e.target.value)}
                                                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSubTask())}
                                                    className="border-slate-100 bg-slate-50/50 rounded-xl"
                                                />
                                                <Button onClick={(e) => { e.preventDefault(); handleAddSubTask(); }} variant="outline" className="rounded-xl shrink-0"><Plus size={16} /></Button>
                                            </div>
                                            {newSubTasks.length > 0 && (
                                                <div className="mt-3 space-y-2 bg-slate-50/50 p-3 rounded-2xl border border-slate-100">
                                                    {newSubTasks.map(st => (
                                                        <div key={st.id} className="flex items-center justify-between bg-white p-2 rounded-xl border border-slate-100 shadow-sm">
                                                            <span className="text-xs font-bold text-slate-600 flex items-center gap-2">
                                                                <CheckCircle2 size={12} className="text-slate-300" /> {st.text}
                                                            </span>
                                                            <Button variant="ghost" size="icon" onClick={() => removeNewSubTask(st.id)} className="h-6 w-6 text-slate-400 hover:text-rose-500">
                                                                <X size={14} />
                                                            </Button>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">카테고리 (태그)</label>
                                            <div className="flex flex-wrap gap-2">
                                                {AVAILABLE_TAGS.map(tag => (
                                                    <button
                                                        key={tag.id}
                                                        type="button"
                                                        onClick={() => setSelectedTags(prev => 
                                                            prev.includes(tag.id) ? prev.filter(t => t !== tag.id) : [...prev, tag.id]
                                                        )}
                                                        className={cn(
                                                            "px-3 py-1.5 rounded-xl border text-[10px] font-black transition-all flex items-center gap-1.5",
                                                            selectedTags.includes(tag.id) 
                                                                ? tag.color + " ring-2 ring-offset-2 ring-indigo-500/20" 
                                                                : "bg-white border-slate-100 text-slate-400 hover:border-slate-300"
                                                        )}
                                                    >
                                                        <Tag className="w-3 h-3" />
                                                        {tag.label}
                                                        {selectedTags.includes(tag.id) && <Check className="w-3 h-3 ml-1" />}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="flex justify-end pt-2">
                                            <Button
                                                onClick={handleAdd}
                                                className="h-12 px-10 bg-slate-900 hover:bg-indigo-600 text-white font-black text-xs rounded-xl shadow-lg transition-all"
                                            >
                                                <CheckCircle2 className="w-4 h-4 mr-2" /> 업무 리스트 저장
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            )}

                            {/* Memos List */}
                            {loading ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {[1, 2, 3, 4, 5, 6].map(i => (
                                        <div key={i} className="h-48 bg-slate-50 rounded-3xl animate-pulse" />
                                    ))}
                                </div>
                            ) : filteredMemos.length > 0 ? (
                                <>
                                    {viewMode === 'list' && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                            {filteredMemos.map((memo) => (
                                                <MemoCard 
                                                    key={memo.id} 
                                                    memo={memo} 
                                                    staffList={staffList}
                                                    editingId={editingId}
                                                    setEditingId={setEditingId}
                                                    handleDeleteMemo={handleDeleteMemo}
                                                    handleToggleComplete={handleToggleComplete}
                                                    handleToggleSubTask={handleToggleSubTask}
                                                    handleUpdateMemo={handleUpdateMemo}
                                                />
                                            ))}
                                        </div>
                                    )}
                                    {viewMode === 'kanban' && (
                                        <KanbanBoard 
                                            memos={filteredMemos} 
                                            setEditingId={setEditingId}
                                        />
                                    )}
                                    {viewMode === 'calendar' && (
                                        <CalendarView 
                                            memos={filteredMemos} 
                                            marketingTasks={marketingTasks} 
                                            setEditingId={setEditingId}
                                            calendarMode={calendarMode}
                                            setCalendarMode={setCalendarMode}
                                        />
                                    )}
                                </>
                            ) : (
                                <div className="py-20 flex flex-col items-center justify-center text-center space-y-4 bg-white/50 backdrop-blur-sm rounded-[32px] border-2 border-dashed border-slate-100 italic">
                                    <MessageSquare className="w-12 h-12 text-slate-200" />
                                    <p className="text-slate-400 font-bold text-sm uppercase tracking-tighter">등록된 업무가 없습니다.</p>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="bg-white rounded-[32px] p-12 text-center border border-slate-100 shadow-premium">
                            <h2 className="text-2xl font-black text-slate-800 mb-4">공지사항 및 알림</h2>
                            <p className="text-slate-500">현재 준비 중인 기능입니다.</p>
                        </div>
                    )}
                </div>

                {/* Assignment Side Panel (Desktop only) */}
                <div className="hidden lg:block lg:col-span-3 space-y-6">
                    <Card className="border-none shadow-premium bg-white/70 backdrop-blur-xl rounded-[32px] p-6 border border-white/40 sticky top-8">
                        <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-6 flex items-center gap-2">
                            <Users className="w-3.5 h-3.5 text-indigo-500" /> 담당자별 업무 요약
                        </h3>
                        <div className="space-y-4">
                            {staffList.map(staff => {
                                const staffMemos = filteredMemos.filter(m => m.assigneeId === staff.uid && !m.completed);
                                const urgentCount = staffMemos.filter(m => m.priority === 'high').length;
                                
                                return (
                                    <div key={staff.uid} className="p-4 rounded-2xl bg-white border border-slate-100/50 hover:shadow-md transition-all group">
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-500 uppercase">
                                                    {staff.displayName?.slice(0, 1) || "U"}
                                                </div>
                                                <span className="text-[11px] font-black text-slate-700">{staff.displayName || staff.id}</span>
                                            </div>
                                            <Badge variant="outline" className="text-[9px] font-black border-slate-100 text-slate-400">
                                                {staffMemos.length}
                                            </Badge>
                                        </div>
                                        <div className="w-full h-1 bg-slate-50 rounded-full overflow-hidden">
                                            <div 
                                                className="h-full bg-indigo-500 transition-all duration-500" 
                                                style={{ width: `${Math.min(100, (staffMemos.length / (filteredMemos.length || 1)) * 100)}%` }} 
                                            />
                                        </div>
                                        {urgentCount > 0 && (
                                            <div className="mt-2 flex items-center gap-1.5">
                                                <div className="w-1 h-1 rounded-full bg-rose-500 animate-pulse" />
                                                <span className="text-[8px] font-black text-rose-500 uppercase tracking-tighter">
                                                    {urgentCount}개의 긴급 업무 대기 중
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}

// --- Sub-components moved outside for better scoping ---

interface KanbanSubProps {
    memos: Memo[];
    setEditingId: (id: string | null) => void;
}

function KanbanBoard({ memos, setEditingId }: KanbanSubProps) {
    const statuses = [
        { id: 'todo', label: '대기 중', color: 'bg-slate-400' },
        { id: 'in-progress', label: '진행 중', color: 'bg-indigo-500' },
        { id: 'done', label: '완료됨', color: 'bg-emerald-500' }
    ] as const;

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-full min-h-[600px] items-start">
            {statuses.map((status) => (
                <div key={status.id} className="flex flex-col space-y-4">
                    <div className="flex items-center justify-between px-2">
                        <div className="flex items-center gap-2">
                            <span className={cn("w-2 h-2 rounded-full", status.color)} />
                            <h3 className="text-sm font-black text-slate-700 uppercase tracking-widest">
                                {status.label}
                            </h3>
                            <span className="text-[10px] font-bold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                                {memos.filter(m => (m.status || 'todo') === status.id).length}
                            </span>
                        </div>
                    </div>

                    <div className="flex-1 bg-slate-50/50 rounded-[32px] p-4 border border-slate-100 space-y-3 min-h-[500px]">
                        {memos
                            .filter(m => (m.status || 'todo') === status.id)
                            .map((memo) => (
                                <Card key={memo.id} className="border-none shadow-premium bg-white p-4 space-y-3 group hover:shadow-lg transition-all relative">
                                    <div className="flex justify-between items-start">
                                        <div className="flex flex-col gap-1.5">
                                            <span className={cn(
                                                "text-[9px] font-black px-2 py-0.5 rounded-full uppercase w-fit",
                                                PRIORITIES.find(p => p.value === memo.priority)?.color
                                            )}>
                                                {PRIORITIES.find(p => p.value === memo.priority)?.label}
                                            </span>
                                            {memo.taskType && (
                                                <span className={cn(
                                                    "text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase w-fit",
                                                    memo.taskType === 'instruction' ? "bg-indigo-50 text-indigo-500 border border-indigo-100" : "bg-emerald-50 text-emerald-500 border border-emerald-100"
                                                )}>
                                                    {memo.taskType === 'instruction' ? "지시" : "보고"}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex gap-1">
                                            {status.id !== 'todo' && (
                                                <Button 
                                                    variant="ghost" 
                                                    size="icon" 
                                                    className="h-6 w-6 rounded-md hover:bg-slate-100" 
                                                    onClick={() => updateMemoStatus(memo.id, status.id === 'done' ? 'in-progress' : 'todo')}
                                                >
                                                    <ChevronLeft className="w-3 h-3" />
                                                </Button>
                                            )}
                                            {status.id !== 'done' && (
                                                <Button 
                                                    variant="ghost" 
                                                    size="icon" 
                                                    className="h-6 w-6 rounded-md hover:bg-slate-100" 
                                                    onClick={() => updateMemoStatus(memo.id, status.id === 'todo' ? 'in-progress' : 'done')}
                                                >
                                                    <ChevronRight className="w-3 h-3" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                    <p className="text-xs font-bold text-slate-700 line-clamp-3">
                                        {memo.content}
                                    </p>
                                    <div className="flex items-center justify-between pt-2">
                                        <div className="flex items-center gap-1.5">
                                            {memo.assignee && (
                                                <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[8px] font-black text-slate-500" title={memo.assignee}>
                                                    {memo.assignee.slice(0, 1)}
                                                </div>
                                            )}
                                            <span className="text-[9px] font-black text-slate-400 italic">
                                                {memo.date || "기한 없음"}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => setEditingId(memo.id)}
                                                className="h-6 w-6 text-slate-300 hover:text-indigo-600"
                                            >
                                                <Edit2 className="w-2.5 h-2.5" />
                                            </Button>
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        {memos.filter(m => (m.status || 'todo') === status.id).length === 0 && (
                            <div className="h-32 flex items-center justify-center text-[10px] font-bold text-slate-300 border-2 border-dashed border-slate-100 rounded-2xl uppercase tracking-widest">
                                업무 없음
                            </div>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}

interface CalendarSubProps {
    memos: Memo[];
    marketingTasks: any[];
    setEditingId: (id: string | null) => void;
    calendarMode: 'month' | 'week';
    setCalendarMode: (mode: 'month' | 'week') => void;
}

function CalendarView({ memos, marketingTasks, setEditingId, calendarMode, setCalendarMode }: CalendarSubProps) {
    const [currentDate, setCurrentDate] = useState(new Date());
    
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const startDate = calendarMode === 'month' ? startOfWeek(monthStart) : startOfWeek(currentDate);
    const endDate = calendarMode === 'month' ? endOfWeek(monthEnd) : endOfWeek(currentDate);

    const calendarDays = [];
    let day = startDate;
    while (day <= endDate) {
        calendarDays.push(day);
        day = addDays(day, 1);
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-4">
                    <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">
                        {format(currentDate, "yyyy년 MM월", { locale: ko })}
                    </h3>
                    <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-100 shadow-sm">
                        <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 rounded-lg" 
                            onClick={() => setCurrentDate(subMonths(currentDate, 1))}
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </Button>
                        <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-8 px-3 font-black text-[10px] uppercase"
                            onClick={() => setCurrentDate(new Date())}
                        >
                            Today
                        </Button>
                        <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 rounded-lg" 
                            onClick={() => setCurrentDate(addMonths(currentDate, 1))}
                        >
                            <ChevronRight className="w-4 h-4" />
                        </Button>
                    </div>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <Button 
                        variant={calendarMode === 'month' ? 'default' : 'ghost'} 
                        size="sm" 
                        className={cn("h-8 px-4 rounded-lg text-[10px] font-black uppercase transition-all", calendarMode === 'month' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500")}
                        onClick={() => setCalendarMode('month')}
                    >
                        Month
                    </Button>
                    <Button 
                        variant={calendarMode === 'week' ? 'default' : 'ghost'} 
                        size="sm" 
                        className={cn("h-8 px-4 rounded-lg text-[10px] font-black uppercase transition-all", calendarMode === 'week' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500")}
                        onClick={() => setCalendarMode('week')}
                    >
                        Week
                    </Button>
                </div>

                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 text-[10px] font-black text-slate-400">
                        <div className="w-2 h-2 rounded-full bg-indigo-500" /> 지시
                    </div>
                    <div className="flex items-center gap-2 text-[10px] font-black text-slate-400">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" /> 보고
                    </div>
                    <div className="flex items-center gap-2 text-[10px] font-black text-slate-400">
                        <div className="w-2 h-2 rounded-full bg-rose-500" /> 마케팅
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-[32px] border border-slate-100 shadow-premium overflow-hidden">
                <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/50">
                    {['일', '월', '화', '수', '목', '금', '토'].map(d => (
                        <div key={d} className="py-3 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            {d}
                        </div>
                    ))}
                </div>
                <div className="grid grid-cols-7 gap-px bg-slate-100">
                    {calendarDays.map((day, idx) => {
                        const isCurrentMonth = isSameMonth(day, monthStart);
                        const isTodayDay = isSameDay(day, new Date());
                        const dayMemos = memos.filter(m => m.date && isSameDay(parseISO(m.date), day));
                        const dayMarketing = marketingTasks.filter(t => t.dateObj && isSameDay(t.dateObj, day));

                        return (
                            <div 
                                key={idx}
                                className={cn(
                                    calendarMode === 'month' ? "min-h-[140px]" : "min-h-[500px]",
                                    "bg-white p-3 transition-all flex flex-col gap-2",
                                    !isCurrentMonth && calendarMode === 'month' && "bg-slate-50 opacity-40",
                                    isTodayDay && "ring-2 ring-inset ring-indigo-500/20"
                                )}
                            >
                                <div className="flex items-center justify-between">
                                    <span className={cn(
                                        "text-xs font-black",
                                        isTodayDay ? "w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center -ml-1" : "text-slate-400"
                                    )}>
                                        {format(day, "d")}
                                    </span>
                                </div>

                                <div className="flex flex-col gap-1.5 overflow-y-auto max-h-[100px] scrollbar-hide">
                                    {dayMemos.map(m => (
                                        <div 
                                            key={m.id}
                                            className={cn(
                                                "px-2 py-1 rounded-lg text-[9px] font-black flex items-center gap-1.5 ring-1 ring-white cursor-pointer hover:scale-105 transition-transform",
                                                m.taskType === 'instruction' ? "bg-indigo-600 text-white" : "bg-emerald-500 text-white"
                                            )}
                                            onClick={() => setEditingId(m.id)}
                                        >
                                            <div className="w-1 h-1 rounded-full bg-white shrink-0" />
                                            <span className="truncate">{m.content}</span>
                                        </div>
                                    ))}
                                    {dayMarketing.map(t => (
                                        <div 
                                            key={t.id}
                                            className="px-2 py-1 rounded-lg bg-rose-500 text-white text-[9px] font-black flex items-center gap-1.5 ring-1 ring-white"
                                        >
                                            <Target className="w-2.5 h-2.5 shrink-0" />
                                            <span className="truncate">{t.title}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

export default function MemoPage() {
    return (
        <Suspense fallback={
            <div className="flex h-screen items-center justify-center bg-slate-50">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
            </div>
        }>
            <MemoContent />
        </Suspense>
    );
}

