"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/lib/auth/AuthContext';
import { db } from '@/lib/firebase/config';
import {
    collection, query, onSnapshot, addDoc, updateDoc, deleteDoc, doc, Timestamp
} from 'firebase/firestore';
import {
    format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
    eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, parseISO
} from 'date-fns';
import { ko } from 'date-fns/locale';
import {
    Plus, Calendar as CalendarIcon, Tag, Users, ChevronLeft, ChevronRight,
    Search, Target, Zap, MessageSquare, X, Edit3, Trash2, Save, AlertCircle,
    Flag, Clock, User, Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useAlert } from '@/lib/contexts/AlertContext';

const FESTIVALS_2026 = [
    { id: 'f1', title: '전주 국제 영화제', start: new Date(2026,3,29), end: new Date(2026,4,8), type: 'festival', color: 'bg-indigo-600', strategy: '영화제 방문객 대상 패키지 구성 (티켓 지참시 10% 할인), 심야 영화 관람객을 위한 레이트 체크아웃 상품 기획 필요' },
    { id: 'f2', title: '전북 연극제', start: new Date(2026,2,26), end: new Date(2026,2,28), type: 'festival', color: 'bg-emerald-600', strategy: '연극인 및 관람객 선호 조식 포함 패키지 강화, 공연장 근처 셔틀 서비스 홍보' },
    { id: 'f3', title: '임재범 콘서트 (전주)', start: new Date(2026,3,25), end: new Date(2026,3,25), type: 'concert', color: 'bg-purple-600', strategy: '팬클럽 대상 단체 투숙 프로모션, 공연 전후 도보 이동 가능성 강조 마케팅' },
    { id: 'f4', title: '전주 재즈 페스타', start: new Date(2026,3,6), end: new Date(2026,3,6), type: 'festival', color: 'bg-amber-600', strategy: '호텔 로비 미니 재즈 공연 기획 또는 와인 바 프로모션 연동' },
    { id: 'f5', title: '전주 비빔밥 축제', start: new Date(2026,9,15), end: new Date(2026,9,20), type: 'festival', color: 'bg-rose-600', strategy: '전통 문화 체험 패키지, 한복 대여 업체 제휴 리플렛 비치' },
    { id: 'f6', title: '전주 가맥 축제', start: new Date(2026,7,7), end: new Date(2026,7,9), type: 'festival', color: 'bg-blue-600', strategy: '객실 내 프리미엄 가맥 세트(마른안주+맥주) 제공 이벤트, 축제장 이동 편의 제공' },
];

const HOLIDAYS_2026 = [
    { date: new Date(2026,0,1), title: '신정' },
    { date: new Date(2026,1,16), title: '설날 연휴' },
    { date: new Date(2026,1,17), title: '설날' },
    { date: new Date(2026,1,18), title: '설날 연휴' },
    { date: new Date(2026,2,1), title: '삼일절' },
    { date: new Date(2026,2,2), title: '대체공휴일' },
    { date: new Date(2026,4,1), title: '근로자의날' },
    { date: new Date(2026,4,5), title: '어린이날' },
    { date: new Date(2026,4,8), title: '어버이날' },
    { date: new Date(2026,4,15), title: '스승의날' },
    { date: new Date(2026,4,24), title: '부처님오신날' },
    { date: new Date(2026,5,6), title: '현충일' },
    { date: new Date(2026,7,15), title: '광복절' },
    { date: new Date(2026,9,3), title: '개천절' },
    { date: new Date(2026,9,9), title: '한글날' },
    { date: new Date(2026,9,25), title: '추석 연휴' },
    { date: new Date(2026,9,26), title: '추석' },
    { date: new Date(2026,9,27), title: '추석 연휴' },
    { date: new Date(2026,11,25), title: '성탄절' },
];

const EVENT_COLORS = [
    { label: '인디고', value: 'bg-indigo-600' },
    { label: '에메랄드', value: 'bg-emerald-600' },
    { label: '앰버', value: 'bg-amber-500' },
    { label: '로즈', value: 'bg-rose-500' },
    { label: '퍼플', value: 'bg-purple-600' },
    { label: '블루', value: 'bg-blue-600' },
    { label: '슬레이트', value: 'bg-slate-700' },
];

type ModalMode = 'day' | 'add' | 'edit' | 'view-festival' | null;

export default function CalendarPage() {
    const { user, profile } = useAuth();
    const { showAlert } = useAlert();
    const [currentDate, setCurrentDate] = useState(new Date());
    const [tasks, setTasks] = useState<any[]>([]);
    const [memos, setMemos] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState('');

    // Modal state
    const [modalMode, setModalMode] = useState<ModalMode>(null);
    const [selectedDay, setSelectedDay] = useState<Date | null>(null);
    const [selectedEvent, setSelectedEvent] = useState<any>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Form state
    const [form, setForm] = useState({
        title: '', description: '', assignee: '', date: '', color: 'bg-indigo-600', category: 'task'
    });

    useEffect(() => {
        const qTasks = query(collection(db, 'calendar_tasks'));
        const unsubTasks = onSnapshot(qTasks, (snap) => {
            setTasks(snap.docs.map(d => ({
                id: d.id, type: 'task', ...d.data(),
                date: (d.data().date as Timestamp)?.toDate() || new Date()
            })));
        });
        const qMemos = query(collection(db, 'memos'));
        const unsubMemos = onSnapshot(qMemos, (snap) => {
            setMemos(snap.docs.map(d => {
                const data = d.data();
                return { id: d.id, type: 'memo', ...data, dateObj: data.date ? new Date(data.date) : null };
            }).filter(m => m.dateObj));
        });
        return () => { unsubTasks(); unsubMemos(); };
    }, []);

    const monthStart = startOfMonth(currentDate);
    const days = eachDayOfInterval({ start: startOfWeek(monthStart), end: endOfWeek(endOfMonth(monthStart)) });

    const openDayModal = (day: Date) => {
        setSelectedDay(day);
        setModalMode('day');
    };

    const openAddModal = (day?: Date) => {
        const d = day || new Date();
        setForm({ title: '', description: '', assignee: '', date: format(d, 'yyyy-MM-dd'), color: 'bg-indigo-600', category: 'task' });
        setSelectedDay(d);
        setModalMode('add');
    };

    const openEditModal = (task: any) => {
        setSelectedEvent(task);
        setForm({
            title: task.title || '',
            description: task.description || '',
            assignee: task.assignee || '',
            date: format(task.date instanceof Date ? task.date : task.date.toDate(), 'yyyy-MM-dd'),
            color: task.color || 'bg-indigo-600',
            category: task.category || 'task'
        });
        setModalMode('edit');
    };

    const openFestivalModal = (festival: any) => {
        setSelectedEvent(festival);
        setModalMode('view-festival');
    };

    const closeModal = () => {
        setModalMode(null);
        setSelectedEvent(null);
        setSelectedDay(null);
    };

    const handleSave = async () => {
        if (!form.title.trim()) return;
        setIsSaving(true);
        try {
            const dateObj = parseISO(form.date);
            const payload = {
                title: form.title, description: form.description,
                assignee: form.assignee, color: form.color, category: form.category,
                date: Timestamp.fromDate(dateObj), updatedAt: Timestamp.now()
            };
            if (modalMode === 'add') {
                await addDoc(collection(db, 'calendar_tasks'), { ...payload, createdAt: Timestamp.now(), status: 'todo' });
            } else if (modalMode === 'edit' && selectedEvent?.id) {
                await updateDoc(doc(db, 'calendar_tasks', selectedEvent.id), payload);
            }
            closeModal();
        } catch (e) {
            console.error(e);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = (task: any) => {
        showAlert({
            title: '일정 삭제',
            message: `'${task.title}' 일정을 삭제하시겠습니까?`,
            type: 'warning',
            onConfirm: async () => {
                await deleteDoc(doc(db, 'calendar_tasks', task.id));
                if (modalMode === 'edit') closeModal();
            }
        });
    };

    const getDayEvents = (day: Date) => ({
        festivals: FESTIVALS_2026.filter(f => day >= f.start && day <= f.end),
        holidays: HOLIDAYS_2026.filter(h => isSameDay(h.date, day)),
        tasks: tasks.filter(t => isSameDay(t.date, day)),
        memos: memos.filter(m => m.dateObj && isSameDay(m.dateObj, day)),
    });

    const filteredTasks = useMemo(() =>
        tasks.filter(t => t.title?.toLowerCase().includes(searchQuery.toLowerCase()) || t.assignee?.toLowerCase().includes(searchQuery.toLowerCase())),
        [tasks, searchQuery]
    );

    return (
        <div className="flex flex-col gap-8 p-8 min-h-screen bg-[#f8fafc]">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-2">
                    <Badge variant="outline" className="text-[9px] font-black tracking-[0.2em] border-amber-200 text-amber-700 bg-amber-50 rounded-full px-4 py-1 uppercase">통합 일정표 v3.0</Badge>
                    <h1 className="text-5xl font-black text-slate-900 tracking-tighter flex items-center gap-4">
                        <div className="w-16 h-16 bg-slate-900 rounded-[28px] flex items-center justify-center shadow-2xl rotate-3">
                            <CalendarIcon className="w-8 h-8 text-white -rotate-3" />
                        </div>
                        운영 일정 & 마케팅
                    </h1>
                </div>
                <div className="flex items-center gap-3">
                    <div className="px-6 py-3 bg-white rounded-2xl border border-slate-100 shadow-sm text-sm font-black text-slate-500">
                        {format(new Date(), 'yyyy년 MM월 dd일 (EEE)', { locale: ko })}
                    </div>
                    <Button
                        onClick={() => openAddModal()}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[11px] uppercase tracking-widest px-8 h-12 rounded-2xl shadow-xl shadow-indigo-100"
                    >
                        <Plus className="w-4 h-4 mr-2" /> 일정 추가
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Main Calendar */}
                <div className="lg:col-span-8 space-y-6">
                    <Card className="border-none shadow-xl bg-white/70 backdrop-blur-xl rounded-[40px] overflow-hidden">
                        <CardContent className="p-10">
                            <div className="flex items-center justify-between mb-10">
                                <div className="flex items-center gap-4">
                                    <Button variant="outline" size="sm" className="h-9 px-4 font-black text-[10px] uppercase tracking-widest border-slate-200 text-slate-500 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-600 transition-all rounded-xl" onClick={() => setCurrentDate(new Date())}>Today</Button>
                                    <div className="flex items-center gap-3">
                                        <button onClick={() => setCurrentDate(subMonths(currentDate, 1))} className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 transition-colors">
                                            <ChevronLeft className="w-5 h-5 text-slate-600" />
                                        </button>
                                        <h3 className="text-2xl font-black text-slate-900 tracking-tighter min-w-[160px] text-center">
                                            {format(currentDate, 'yyyy년 M월', { locale: ko })}
                                        </h3>
                                        <button onClick={() => setCurrentDate(addMonths(currentDate, 1))} className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 transition-colors">
                                            <ChevronRight className="w-5 h-5 text-slate-600" />
                                        </button>
                                    </div>
                                </div>
                                <div className="hidden md:flex items-center gap-4">
                                    {[{ color: 'bg-rose-500', label: '공휴일' }, { color: 'bg-amber-500', label: '축제' }, { color: 'bg-indigo-500', label: '일정' }].map(l => (
                                        <div key={l.label} className="flex items-center gap-1.5 text-[10px] font-black text-slate-400">
                                            <div className={cn("w-2 h-2 rounded-full", l.color)} />{l.label}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-7 mb-4 text-[10px] font-black tracking-widest text-center">
                                {['일','월','화','수','목','금','토'].map((d, i) => (
                                    <div key={d} className={cn(i===0?"text-rose-500":i===6?"text-blue-500":"text-slate-400")}>{d}</div>
                                ))}
                            </div>

                            <div className="grid grid-cols-7 gap-px bg-slate-100 border border-slate-100 rounded-[28px] overflow-hidden">
                                {days.map((day, idx) => {
                                    const isCurrentMonth = isSameMonth(day, monthStart);
                                    const isToday = isSameDay(day, new Date());
                                    const { festivals, holidays, tasks: dayTasks, memos: dayMemos } = getDayEvents(day);
                                    const hasEvents = festivals.length + holidays.length + dayTasks.length + dayMemos.length > 0;

                                    return (
                                        <div
                                            key={day.toString()}
                                            className={cn(
                                                "min-h-[120px] p-3 bg-white transition-all duration-200 hover:bg-indigo-50/30 cursor-pointer group relative",
                                                !isCurrentMonth && "bg-slate-50/60 opacity-50",
                                                isToday && "ring-2 ring-inset ring-indigo-500"
                                            )}
                                            onClick={() => openDayModal(day)}
                                        >
                                            <div className="flex justify-between items-start mb-2">
                                                <span className={cn(
                                                    "text-xs font-black w-7 h-7 flex items-center justify-center rounded-lg",
                                                    isToday ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" :
                                                    holidays.length > 0 || idx % 7 === 0 ? "text-rose-500" :
                                                    idx % 7 === 6 ? "text-blue-500" : "text-slate-700"
                                                )}>{format(day,'d')}</span>
                                                <button
                                                    className="opacity-0 group-hover:opacity-100 w-5 h-5 bg-indigo-600 text-white rounded-full flex items-center justify-center transition-all hover:bg-indigo-700"
                                                    onClick={(e) => { e.stopPropagation(); openAddModal(day); }}
                                                    title="일정 추가"
                                                >
                                                    <Plus className="w-3 h-3" />
                                                </button>
                                            </div>
                                            <div className="space-y-1">
                                                {holidays.slice(0,1).map((h,i) => (
                                                    <div key={i} className="px-1.5 py-0.5 rounded bg-rose-50 text-[9px] font-black text-rose-500 truncate">{h.title}</div>
                                                ))}
                                                {festivals.slice(0,1).map(f => (
                                                    <div key={f.id} className={cn("px-1.5 py-0.5 rounded text-[9px] font-black text-white truncate", f.color)}>{f.title}</div>
                                                ))}
                                                {dayTasks.slice(0,2).map(t => (
                                                    <div key={t.id} className={cn("px-1.5 py-0.5 rounded text-[9px] font-black text-white truncate", t.color || 'bg-indigo-500')}>{t.title}</div>
                                                ))}
                                                {(holidays.length + festivals.length + dayTasks.length + dayMemos.length) > 3 && (
                                                    <div className="text-[9px] font-black text-slate-400">+{(holidays.length + festivals.length + dayTasks.length + dayMemos.length) - 3}개 더보기</div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Sidebar */}
                <div className="lg:col-span-4 space-y-6">
                    <Card className="border-none shadow-xl bg-white/70 backdrop-blur-xl rounded-[32px] p-6 space-y-6">
                        <div className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                            <Input placeholder="일정 검색..." className="pl-10 h-12 bg-slate-50 border-none rounded-2xl font-bold" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">등록된 일정 ({filteredTasks.length})</p>
                            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                                {filteredTasks.length === 0 ? (
                                    <div className="text-center py-8 text-slate-300 text-sm font-bold">등록된 일정이 없습니다</div>
                                ) : filteredTasks.map(t => (
                                    <div key={t.id} className="flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-100 hover:border-indigo-100 hover:shadow-sm transition-all group">
                                        <div className={cn("w-2 h-8 rounded-full shrink-0", t.color || 'bg-indigo-500')} />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-black text-slate-800 truncate">{t.title}</p>
                                            <p className="text-[10px] text-slate-400 font-medium">{format(t.date, 'MM/dd (EEE)', { locale: ko })}{t.assignee && ` · ${t.assignee}`}</p>
                                        </div>
                                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button onClick={() => openEditModal(t)} className="p-1.5 hover:bg-indigo-50 rounded-lg text-indigo-500 transition-colors"><Edit3 className="w-3 h-3" /></button>
                                            <button onClick={() => handleDelete(t)} className="p-1.5 hover:bg-rose-50 rounded-lg text-rose-400 transition-colors"><Trash2 className="w-3 h-3" /></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">다가오는 축제</p>
                            <div className="space-y-2">
                                {FESTIVALS_2026.filter(f => f.end >= new Date()).slice(0,3).map(f => (
                                    <button key={f.id} onClick={() => openFestivalModal(f)} className="w-full flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-100 hover:border-indigo-100 hover:shadow-sm transition-all text-left">
                                        <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0", f.color)}>
                                            <Zap className="w-4 h-4" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-black text-slate-800 truncate">{f.title}</p>
                                            <p className="text-[10px] text-slate-400">{format(f.start,'MM/dd')} ~ {format(f.end,'MM/dd')}</p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </Card>
                </div>
            </div>

            {/* ── 날짜 상세 팝업 ── */}
            {modalMode === 'day' && selectedDay && (() => {
                const { festivals, holidays, tasks: dt, memos: dm } = getDayEvents(selectedDay);
                return (
                    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[2000] flex items-center justify-center p-4" onClick={closeModal}>
                        <div className="bg-white w-full max-w-md rounded-[32px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{format(selectedDay,'yyyy년', {locale:ko})}</p>
                                    <h2 className="text-2xl font-black text-slate-900">{format(selectedDay,'M월 d일 (EEE)',{locale:ko})}</h2>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button onClick={() => openAddModal(selectedDay)} className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-black hover:bg-indigo-700 transition-colors">
                                        <Plus className="w-3.5 h-3.5" /> 추가
                                    </button>
                                    <button onClick={closeModal} className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-slate-100 transition-colors">
                                        <X className="w-5 h-5 text-slate-400" />
                                    </button>
                                </div>
                            </div>
                            <div className="p-6 space-y-3 max-h-[60vh] overflow-y-auto">
                                {holidays.length === 0 && festivals.length === 0 && dt.length === 0 && dm.length === 0 && (
                                    <div className="py-12 text-center text-slate-300">
                                        <CalendarIcon className="w-10 h-10 mx-auto mb-3 opacity-30" />
                                        <p className="text-sm font-bold">등록된 일정이 없습니다</p>
                                        <button onClick={() => openAddModal(selectedDay)} className="mt-3 text-xs font-black text-indigo-600 hover:underline">+ 일정 추가하기</button>
                                    </div>
                                )}
                                {holidays.map((h,i) => (
                                    <div key={i} className="flex items-center gap-3 p-3 bg-rose-50 rounded-2xl border border-rose-100">
                                        <div className="w-8 h-8 bg-rose-500 rounded-xl flex items-center justify-center"><Flag className="w-4 h-4 text-white" /></div>
                                        <div><p className="text-xs font-black text-rose-700">{h.title}</p><p className="text-[10px] text-rose-400">공휴일</p></div>
                                    </div>
                                ))}
                                {festivals.map(f => (
                                    <button key={f.id} onClick={() => openFestivalModal(f)} className="w-full flex items-center gap-3 p-3 rounded-2xl border border-slate-100 hover:border-indigo-100 hover:shadow-sm transition-all text-left">
                                        <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0", f.color)}><Zap className="w-4 h-4" /></div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-black text-slate-800">{f.title}</p>
                                            <p className="text-[10px] text-slate-400">{format(f.start,'MM/dd')} ~ {format(f.end,'MM/dd')} · 축제</p>
                                        </div>
                                        <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                                    </button>
                                ))}
                                {dt.map(t => (
                                    <div key={t.id} className="flex items-center gap-3 p-3 rounded-2xl border border-slate-100 group">
                                        <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0", t.color || 'bg-indigo-500')}><Tag className="w-4 h-4" /></div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-black text-slate-800">{t.title}</p>
                                            {t.description && <p className="text-[10px] text-slate-400 truncate">{t.description}</p>}
                                            {t.assignee && <p className="text-[10px] text-slate-400">담당: {t.assignee}</p>}
                                        </div>
                                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                            <button onClick={() => openEditModal(t)} className="p-1.5 hover:bg-indigo-50 rounded-lg text-indigo-500"><Edit3 className="w-3.5 h-3.5" /></button>
                                            <button onClick={() => handleDelete(t)} className="p-1.5 hover:bg-rose-50 rounded-lg text-rose-400"><Trash2 className="w-3.5 h-3.5" /></button>
                                        </div>
                                    </div>
                                ))}
                                {dm.map(m => (
                                    <button key={m.id} onClick={() => { window.location.href = `/memo?id=${m.id}`; }} className="w-full flex items-center gap-3 p-3 rounded-2xl border border-slate-100 hover:border-emerald-100 hover:bg-emerald-50/30 transition-all text-left">
                                        <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0", m.taskType === 'instruction' ? 'bg-indigo-600' : 'bg-emerald-500')}><MessageSquare className="w-4 h-4" /></div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-black text-slate-800 truncate">{m.content}</p>
                                            <p className="text-[10px] text-slate-400">{m.taskType === 'instruction' ? '지시' : '보고'} · 메모</p>
                                        </div>
                                        <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ── 일정 추가/수정 모달 ── */}
            {(modalMode === 'add' || modalMode === 'edit') && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[2100] flex items-center justify-center p-4" onClick={closeModal}>
                    <div className="bg-white w-full max-w-md rounded-[32px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                        <div className={cn("p-6 flex items-center justify-between", modalMode === 'add' ? "bg-indigo-600" : "bg-slate-800")}>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-white/20 rounded-2xl flex items-center justify-center">
                                    {modalMode === 'add' ? <Plus className="w-5 h-5 text-white" /> : <Edit3 className="w-5 h-5 text-white" />}
                                </div>
                                <div>
                                    <h2 className="text-lg font-black text-white">{modalMode === 'add' ? '일정 추가' : '일정 수정'}</h2>
                                    {selectedDay && <p className="text-xs text-white/70">{format(selectedDay,'yyyy년 M월 d일',{locale:ko})}</p>}
                                </div>
                            </div>
                            <button onClick={closeModal} className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center hover:bg-white/30 transition-colors">
                                <X className="w-5 h-5 text-white" />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">제목 *</label>
                                <Input value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))} placeholder="일정 제목을 입력하세요" className="h-12 bg-slate-50 border-slate-100 rounded-2xl font-bold" />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">상세 내용</label>
                                <textarea
                                    value={form.description}
                                    onChange={e => setForm(f => ({...f, description: e.target.value}))}
                                    placeholder="상세 내용 (선택)"
                                    rows={3}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-medium resize-none focus:outline-none focus:ring-2 focus:ring-indigo-100"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1"><User className="w-3 h-3" /> 담당자</label>
                                    <Input value={form.assignee} onChange={e => setForm(f => ({...f, assignee: e.target.value}))} placeholder="이름" className="h-11 bg-slate-50 border-slate-100 rounded-xl font-bold" />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1"><Clock className="w-3 h-3" /> 날짜</label>
                                    <input type="date" value={form.date} onChange={e => setForm(f => ({...f, date: e.target.value}))} className="w-full h-11 px-3 bg-slate-50 border border-slate-100 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-100" />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">색상</label>
                                <div className="flex gap-2 flex-wrap">
                                    {EVENT_COLORS.map(c => (
                                        <button key={c.value} onClick={() => setForm(f => ({...f, color: c.value}))}
                                            className={cn("w-8 h-8 rounded-xl transition-all", c.value, form.color === c.value ? "ring-2 ring-offset-2 ring-slate-500 scale-110" : "opacity-60 hover:opacity-100")}
                                            title={c.label}
                                        />
                                    ))}
                                </div>
                            </div>
                            <div className="flex gap-3 pt-2">
                                {modalMode === 'edit' && (
                                    <button onClick={() => handleDelete(selectedEvent)} className="flex items-center gap-1.5 px-4 py-3 bg-rose-50 text-rose-500 rounded-2xl text-sm font-black hover:bg-rose-100 transition-colors">
                                        <Trash2 className="w-4 h-4" /> 삭제
                                    </button>
                                )}
                                <button onClick={closeModal} className="flex-1 py-3 bg-slate-100 text-slate-500 rounded-2xl text-sm font-black hover:bg-slate-200 transition-colors">취소</button>
                                <button onClick={handleSave} disabled={!form.title.trim() || isSaving}
                                    className="flex-[2] py-3 bg-indigo-600 text-white rounded-2xl text-sm font-black hover:bg-indigo-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2">
                                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                    {modalMode === 'add' ? '추가하기' : '저장하기'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── 축제 상세 모달 ── */}
            {modalMode === 'view-festival' && selectedEvent && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[2100] flex items-center justify-center p-4" onClick={closeModal}>
                    <div className="bg-white w-full max-w-md rounded-[32px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                        <div className={cn("p-8 text-white", selectedEvent.color)}>
                            <div className="flex justify-between items-start">
                                <div>
                                    <Badge className="bg-white/20 text-white border-none text-[9px] font-black uppercase tracking-widest mb-3">{selectedEvent.type}</Badge>
                                    <h2 className="text-2xl font-black">{selectedEvent.title}</h2>
                                    <p className="text-white/80 text-sm font-bold mt-1">
                                        {format(selectedEvent.start,'yyyy.MM.dd')} ~ {format(selectedEvent.end,'MM.dd')}
                                    </p>
                                </div>
                                <button onClick={closeModal} className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center hover:bg-white/30 transition-colors">
                                    <X className="w-5 h-5 text-white" />
                                </button>
                            </div>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-2 mb-2">
                                    <Target className="w-4 h-4 text-indigo-600" />
                                    <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">마케팅 전략</span>
                                </div>
                                <p className="text-sm font-medium text-slate-600 leading-relaxed">{selectedEvent.strategy}</p>
                            </div>
                            <button onClick={closeModal} className="w-full py-3 bg-slate-100 text-slate-500 rounded-2xl text-sm font-black hover:bg-slate-200 transition-colors">닫기</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
