"use client";

import { useState, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2, X, Check, UserPlus, Settings, Loader2, ArrowLeft, Clock } from "lucide-react";
import { format, startOfWeek, addDays, subWeeks, addWeeks, isSameDay } from "date-fns";
import { ko } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

// ── Types ──────────────────────────────────────────────────────────────────────
interface Shift {
    id: string;
    store: string;
    worker: string;
    date: string;
    startTime: string;
    endTime: string;
    memo: string;
}

// ── Constants ──────────────────────────────────────────────────────────────────
const STORE_NAME_MAP: Record<string, string> = {
    hotel: "호텔 운영", gukbap: "조식당", lounge6: "더 테라스", loungeb1: "벙커 라운지",
};
const DOW_KO = ["월", "화", "수", "목", "금", "토", "일"];
const HOUR_START = 6;   // 6시부터
const HOUR_END = 24;    // 24시까지
const TOTAL_HOURS = HOUR_END - HOUR_START;

const SHIFT_COLORS = [
    "#6366f1", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6",
    "#06b6d4", "#f97316", "#ec4899", "#84cc16", "#14b8a6",
];

const TIME_OPTIONS: string[] = [];
for (let h = 0; h < 25; h++) {
    TIME_OPTIONS.push(`${String(h).padStart(2, "0")}:00`);
    if (h < 24) TIME_OPTIONS.push(`${String(h).padStart(2, "0")}:30`);
}

// ── DUMMY DATA (추후 삭제 예정) ────────────────────────────────────────────────
const DUMMY_WORKERS = ["장석윤", "공유란", "박인애", "이영희", "최지수"];
const DUMMY_SHIFT_TEMPLATES = [
    { worker: "장석윤", dow: [0, 1, 2, 3, 4], startTime: "08:00", endTime: "16:00", memo: "" },
    { worker: "공유란", dow: [1, 2, 3, 4, 5], startTime: "12:00", endTime: "21:00", memo: "" },
    { worker: "박인애", dow: [0, 2, 4],        startTime: "07:00", endTime: "13:00", memo: "오전" },
    { worker: "박인애", dow: [0, 2, 4],        startTime: "16:00", endTime: "20:00", memo: "저녁" },
    { worker: "이영희", dow: [5, 6],            startTime: "09:00", endTime: "17:00", memo: "" },
    { worker: "최지수", dow: [0, 1, 2],        startTime: "10:00", endTime: "19:00", memo: "" },
];

function buildDummyShifts(weekStart: Date): Shift[] {
    const result: Shift[] = [];
    let id = 1;
    DUMMY_SHIFT_TEMPLATES.forEach(tmpl => {
        tmpl.dow.forEach(d => {
            result.push({
                id: `dummy_${id++}`,
                store: "DUMMY",
                worker: tmpl.worker,
                date: format(addDays(weekStart, d), "yyyy-MM-dd"),
                startTime: tmpl.startTime,
                endTime: tmpl.endTime,
                memo: tmpl.memo,
            });
        });
    });
    return result;
}

// ── Time helpers ───────────────────────────────────────────────────────────────
function timeToFrac(t: string): number {
    const [h, m] = t.split(":").map(Number);
    return ((h + m / 60) - HOUR_START) / TOTAL_HOURS;
}

function hourLabel(h: number) {
    return h < 12 ? `오전${h}시` : h === 12 ? "정오" : `오후${h - 12}시`;
}

// ── Shift Edit Modal ───────────────────────────────────────────────────────────
interface ShiftModalProps {
    shift: Partial<Shift> & { date: string; worker: string };
    workerColor: string;
    isNew: boolean;
    onSave: (s: Omit<Shift, "id">) => Promise<void>;
    onDelete?: () => Promise<void>;
    onClose: () => void;
}
function ShiftModal({ shift, workerColor, isNew, onSave, onDelete, onClose }: ShiftModalProps) {
    const [startTime, setStartTime] = useState(shift.startTime || "09:00");
    const [endTime, setEndTime] = useState(shift.endTime || "18:00");
    const [memo, setMemo] = useState(shift.memo || "");
    const [saving, setSaving] = useState(false);

    const handleSave = async () => {
        setSaving(true);
        try {
            await onSave({ store: shift.store || "", worker: shift.worker, date: shift.date, startTime, endTime, memo });
            onClose();
        } finally { setSaving(false); }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white rounded-2xl shadow-2xl w-80 mx-4 overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="px-5 py-4" style={{ background: workerColor }}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-white font-black text-sm">{shift.worker}</p>
                            <p className="text-white/70 text-[10px] font-bold mt-0.5">
                                {format(new Date(shift.date), "M월 d일 (EEE)", { locale: ko })}
                            </p>
                        </div>
                        <button onClick={onClose} className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 transition-colors">
                            <X className="w-3.5 h-3.5 text-white" />
                        </button>
                    </div>
                </div>
                <div className="p-5 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        {[
                            { label: "시작 시간", value: startTime, set: setStartTime },
                            { label: "종료 시간", value: endTime, set: setEndTime },
                        ].map(({ label, value, set }) => (
                            <div key={label}>
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider block mb-1">{label}</label>
                                <select
                                    value={value}
                                    onChange={e => set(e.target.value)}
                                    className="w-full text-sm font-bold border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:border-indigo-400"
                                >
                                    {TIME_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>
                        ))}
                    </div>
                    <div>
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider block mb-1">메모</label>
                        <Input
                            value={memo}
                            onChange={e => setMemo(e.target.value)}
                            placeholder="특이사항 (선택)"
                            className="text-sm border-slate-200 rounded-xl h-9"
                        />
                    </div>
                    {/* Duration preview */}
                    <div className="bg-slate-50 rounded-xl px-3 py-2">
                        <div className="h-3 rounded-full bg-slate-200 relative overflow-hidden">
                            <div
                                className="absolute top-0 bottom-0 rounded-full"
                                style={{
                                    left: `${Math.max(0, timeToFrac(startTime)) * 100}%`,
                                    width: `${Math.max(0, (timeToFrac(endTime) - timeToFrac(startTime))) * 100}%`,
                                    background: workerColor,
                                }}
                            />
                        </div>
                        <p className="text-[9px] text-slate-400 font-bold mt-1 text-center">{startTime} ~ {endTime}</p>
                    </div>
                    <div className="flex gap-2 pt-1">
                        {!isNew && onDelete && (
                            <button onClick={onDelete} className="text-xs font-bold text-rose-400 hover:text-rose-600 px-3 py-2 rounded-xl hover:bg-rose-50 transition-colors">
                                삭제
                            </button>
                        )}
                        <div className="flex-1" />
                        <Button variant="outline" onClick={onClose} className="text-xs h-9 rounded-xl font-bold">취소</Button>
                        <Button
                            onClick={handleSave}
                            disabled={saving}
                            className="text-xs h-9 rounded-xl font-black text-white"
                            style={{ background: workerColor }}
                        >
                            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><Check className="w-3.5 h-3.5 mr-1" /> 저장</>}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function ScheduleTable({ storeId }: { storeId: string }) {
    const storeName = STORE_NAME_MAP[storeId] || storeId;
    const [currentDate, setCurrentDate] = useState(new Date());
    const [mounted, setMounted] = useState(false);
    const [shifts, setShifts] = useState<Shift[]>([]);
    const [loading, setLoading] = useState(true);
    const [workers, setWorkers] = useState<string[]>(DUMMY_WORKERS);
    const [view, setView] = useState<"gantt" | "manage">("gantt");
    const [modal, setModal] = useState<{ shift: Partial<Shift> & { date: string; worker: string }; isNew: boolean } | null>(null);
    const [newWorkerName, setNewWorkerName] = useState("");
    const [addingWorker, setAddingWorker] = useState(false);

    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

    useEffect(() => { setMounted(true); }, []);

    useEffect(() => {
        if (!mounted) return;
        const ref = doc(db, "schedule_config", `${storeId}_workers`);
        getDoc(ref).then(snap => {
            if (snap.exists() && snap.data().workers?.length > 0) setWorkers(snap.data().workers);
        });
    }, [mounted, storeId]);

    const saveWorkers = async (list: string[]) => {
        setWorkers(list);
        await setDoc(doc(db, "schedule_config", `${storeId}_workers`), { workers: list });
    };

    const fetchShifts = async () => {
        setLoading(true);
        try {
            const startDate = format(weekStart, "yyyy-MM-dd");
            const endDate = format(addDays(weekStart, 6), "yyyy-MM-dd");
            const q = query(collection(db, "schedules"), where("store", "==", storeName), where("date", ">=", startDate), where("date", "<=", endDate));
            const snap = await getDocs(q);
            const real = snap.docs.map(d => ({ id: d.id, ...d.data() } as Shift));
            // 더미 데이터 병합 (추후 삭제 예정)
            const dummy = buildDummyShifts(weekStart);
            const dummyFiltered = dummy.filter(ds => !real.some(r => r.worker === ds.worker && r.date === ds.date && r.startTime === ds.startTime));
            setShifts([...real, ...dummyFiltered]);
        } catch {
            // Firestore composite index 미생성 시 더미 데이터만 표시
            setShifts(buildDummyShifts(weekStart));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { if (mounted) fetchShifts(); }, [currentDate, storeId, mounted]);

    const getWorkerColor = (worker: string) => SHIFT_COLORS[workers.indexOf(worker) % SHIFT_COLORS.length] || "#6366f1";

    const getShiftsFor = (worker: string, day: Date) => {
        const dateStr = format(day, "yyyy-MM-dd");
        return shifts.filter(s => s.worker === worker && s.date === dateStr);
    };

    const handleSaveShift = async (s: Omit<Shift, "id">) => {
        if (modal?.isNew) {
            await addDoc(collection(db, "schedules"), { ...s, store: storeName, createdAt: serverTimestamp() });
        } else if (modal?.shift.id && !modal.shift.id.startsWith("dummy_")) {
            await updateDoc(doc(db, "schedules", modal.shift.id), { startTime: s.startTime, endTime: s.endTime, memo: s.memo });
        } else {
            // Was dummy - save as real
            await addDoc(collection(db, "schedules"), { ...s, store: storeName, createdAt: serverTimestamp() });
        }
        fetchShifts();
    };

    const handleDeleteShift = async () => {
        if (!modal?.shift.id || modal.shift.id.startsWith("dummy_")) { setModal(null); fetchShifts(); return; }
        await deleteDoc(doc(db, "schedules", modal.shift.id));
        setModal(null);
        fetchShifts();
    };

    const addWorker = async () => {
        const name = newWorkerName.trim();
        if (!name || workers.includes(name)) return;
        await saveWorkers([...workers, name]);
        setNewWorkerName("");
        setAddingWorker(false);
    };

    const removeWorker = async (name: string) => { await saveWorkers(workers.filter(w => w !== name)); };

    if (!mounted) return <div className="flex justify-center py-16"><Loader2 className="w-7 h-7 animate-spin text-indigo-500" /></div>;

    // ── MANAGE VIEW ─────────────────────────────────────────────────────────────
    if (view === "manage") return (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-100">
                <button onClick={() => setView("gantt")} className="p-2 rounded-xl hover:bg-slate-100 transition-colors">
                    <ArrowLeft className="w-4 h-4 text-slate-600" />
                </button>
                <h2 className="text-sm font-black text-slate-900">직원 관리</h2>
            </div>
            <div className="p-6 space-y-3">
                {workers.map((w, i) => (
                    <div key={w} className="flex items-center gap-3 bg-slate-50 rounded-xl px-4 py-3">
                        <div className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-[11px] font-black shrink-0" style={{ background: SHIFT_COLORS[i % SHIFT_COLORS.length] }}>
                            {w.slice(0, 1)}
                        </div>
                        <span className="flex-1 text-sm font-black text-slate-800">{w}</span>
                        <div className="flex items-center gap-1.5">
                            <div className="w-3 h-3 rounded-full shrink-0" style={{ background: SHIFT_COLORS[i % SHIFT_COLORS.length] }} />
                            <span className="text-[9px] font-bold text-slate-400">컬러</span>
                        </div>
                        <button onClick={() => removeWorker(w)} className="p-1.5 text-slate-300 hover:text-rose-400 hover:bg-rose-50 rounded-lg transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    </div>
                ))}
                {addingWorker ? (
                    <div className="flex items-center gap-2 bg-indigo-50 rounded-xl px-4 py-3">
                        <Input
                            autoFocus
                            value={newWorkerName}
                            onChange={e => setNewWorkerName(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") addWorker(); if (e.key === "Escape") setAddingWorker(false); }}
                            placeholder="이름 입력"
                            className="flex-1 h-8 text-sm border-indigo-200 rounded-lg bg-white"
                        />
                        <button onClick={addWorker} className="p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
                            <Check className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setAddingWorker(false)} className="p-2 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors">
                            <X className="w-3.5 h-3.5 text-slate-400" />
                        </button>
                    </div>
                ) : (
                    <button
                        onClick={() => setAddingWorker(true)}
                        className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-slate-200 rounded-xl text-xs font-black text-slate-400 hover:border-indigo-300 hover:text-indigo-500 transition-colors"
                    >
                        <UserPlus className="w-4 h-4" /> 직원 추가
                    </button>
                )}
            </div>
        </div>
    );

    // ── GANTT VIEW ──────────────────────────────────────────────────────────────
    const hourTicks = Array.from({ length: TOTAL_HOURS + 1 }, (_, i) => HOUR_START + i);

    return (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-indigo-600" />
                    <h2 className="text-sm font-black text-slate-900">근무 스케줄</h2>
                    <span className="text-[9px] font-bold text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded-full">더미 데이터</span>
                </div>
                <div className="flex items-center gap-2">
                    {/* Week nav */}
                    <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                        <button onClick={() => setCurrentDate(subWeeks(currentDate, 1))} className="p-1.5 rounded-lg hover:bg-white transition-colors">
                            <ChevronLeft className="w-3.5 h-3.5 text-slate-600" />
                        </button>
                        <span className="text-[11px] font-black text-slate-700 px-2 min-w-[120px] text-center">
                            {format(weekStart, "M월 d일", { locale: ko })} ~ {format(addDays(weekStart, 6), "M월 d일", { locale: ko })}
                        </span>
                        <button onClick={() => setCurrentDate(addWeeks(currentDate, 1))} className="p-1.5 rounded-lg hover:bg-white transition-colors">
                            <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                        </button>
                    </div>
                    <button onClick={() => setView("manage")} className="flex items-center gap-1.5 text-[10px] font-black text-slate-600 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition-colors">
                        <Settings className="w-3.5 h-3.5" /> 직원 관리
                    </button>
                </div>
            </div>

            <div className="overflow-x-auto">
                <div style={{ minWidth: 900 }}>
                    {/* Day headers */}
                    <div className="flex border-b border-slate-100">
                        <div className="w-24 shrink-0" />
                        {weekDays.map((day, i) => {
                            const isToday = isSameDay(day, new Date());
                            return (
                                <div key={i} className={cn(
                                    "flex-1 text-center py-2 text-[10px] font-black border-l border-slate-100",
                                    isToday ? "bg-indigo-50 text-indigo-600" : i >= 5 ? "text-rose-400" : "text-slate-500"
                                )}>
                                    <div>{DOW_KO[i]}</div>
                                    <div className="text-[9px] font-bold opacity-60">{format(day, "M/d")}</div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Time ruler */}
                    <div className="flex border-b border-slate-100 bg-slate-50/50">
                        <div className="w-24 shrink-0 px-3 py-1.5 text-[8px] font-black text-slate-300 uppercase tracking-wider">시간대</div>
                        {weekDays.map((day, di) => {
                            const isToday = isSameDay(day, new Date());
                            return (
                                <div key={di} className={cn("flex-1 relative border-l border-slate-100 h-7", isToday && "bg-indigo-50/30")}>
                                    <div className="absolute inset-0 flex">
                                        {hourTicks.slice(0, -1).map((h, hi) => (
                                            <div key={hi} className="flex-1 border-r border-slate-100/50 flex items-center justify-start pl-0.5">
                                                {h % 2 === 0 && <span className="text-[7px] font-bold text-slate-300">{h}</span>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Workers rows */}
                    {loading ? (
                        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-indigo-400" /></div>
                    ) : (
                        workers.map((worker, wi) => {
                            const color = getWorkerColor(worker);
                            return (
                                <div key={worker} className="flex border-b border-slate-50 last:border-0 hover:bg-slate-50/30 group/row">
                                    {/* Worker label */}
                                    <div className="w-24 shrink-0 flex items-center gap-2 px-3 py-2">
                                        <div className="w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-black text-white shrink-0" style={{ background: color }}>
                                            {worker.slice(0, 1)}
                                        </div>
                                        <span className="text-[10px] font-black text-slate-700 leading-tight">{worker}</span>
                                    </div>

                                    {/* Day cells */}
                                    {weekDays.map((day, di) => {
                                        const dayShifts = getShiftsFor(worker, day);
                                        const isToday = isSameDay(day, new Date());
                                        return (
                                            <div
                                                key={di}
                                                className={cn(
                                                    "flex-1 border-l border-slate-100 relative cursor-pointer transition-colors",
                                                    isToday ? "bg-indigo-50/20" : "hover:bg-slate-50"
                                                )}
                                                style={{ height: 44 }}
                                                onClick={() => {
                                                    if (dayShifts.length === 0) {
                                                        setModal({ shift: { worker, date: format(day, "yyyy-MM-dd"), startTime: "09:00", endTime: "18:00", memo: "" }, isNew: true });
                                                    }
                                                }}
                                            >
                                                {/* Hour grid lines */}
                                                <div className="absolute inset-0 flex pointer-events-none">
                                                    {hourTicks.slice(0, -1).map((_, hi) => (
                                                        <div key={hi} className="flex-1 border-r border-slate-100/50" />
                                                    ))}
                                                </div>

                                                {/* Shift bars */}
                                                {dayShifts.map((shift, si) => {
                                                    const left = Math.max(0, timeToFrac(shift.startTime)) * 100;
                                                    const width = Math.max(0, (timeToFrac(shift.endTime) - timeToFrac(shift.startTime))) * 100;
                                                    const isDummy = shift.id.startsWith("dummy_");
                                                    return (
                                                        <div
                                                            key={si}
                                                            className="absolute top-1.5 bottom-1.5 rounded-lg flex items-center justify-center overflow-hidden cursor-pointer hover:brightness-110 transition-all shadow-sm group/bar"
                                                            style={{
                                                                left: `${left}%`,
                                                                width: `${Math.max(width, 2)}%`,
                                                                background: color,
                                                                opacity: isDummy ? 0.75 : 1,
                                                            }}
                                                            onClick={e => {
                                                                e.stopPropagation();
                                                                setModal({ shift, isNew: false });
                                                            }}
                                                        >
                                                            <div className="px-1.5 text-center overflow-hidden w-full">
                                                                {width > 10 && (
                                                                    <p className="text-[8px] font-black text-white/90 truncate tabular-nums">
                                                                        {shift.startTime}~{shift.endTime}
                                                                    </p>
                                                                )}
                                                                {shift.memo && width > 15 && (
                                                                    <p className="text-[7px] text-white/70 truncate">{shift.memo}</p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}

                                                {/* + Add hint on empty hover */}
                                                {dayShifts.length === 0 && (
                                                    <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity pointer-events-none">
                                                        <Plus className="w-3 h-3 text-slate-300" />
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* Footer legend */}
            <div className="px-5 py-3 border-t border-slate-100 flex items-center gap-4 flex-wrap">
                {workers.map((w, i) => (
                    <div key={w} className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ background: SHIFT_COLORS[i % SHIFT_COLORS.length] }} />
                        <span className="text-[9px] font-bold text-slate-500">{w}</span>
                    </div>
                ))}
                <span className="text-[9px] text-slate-300 ml-auto">빈 칸 클릭: 추가 · 바 클릭: 수정</span>
            </div>

            {modal && (
                <ShiftModal
                    shift={modal.shift}
                    workerColor={getWorkerColor(modal.shift.worker)}
                    isNew={modal.isNew}
                    onSave={handleSaveShift}
                    onDelete={modal.isNew ? undefined : handleDeleteShift}
                    onClose={() => setModal(null)}
                />
            )}
        </div>
    );
}
