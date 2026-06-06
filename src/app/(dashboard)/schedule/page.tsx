"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import {
    Clock,
    User,
    Calendar as CalendarIcon,
    ChevronLeft,
    ChevronRight,
    Users,
    Building2,
    Utensils,
    Coffee,
    Moon,
    ArrowRight,
} from "lucide-react";
import { format, addDays, startOfWeek } from "date-fns";
import { ko } from "date-fns/locale";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { cn } from "@/lib/utils";

const STORES = [
    { id: "hotel",    name: "호텔 운영",   icon: Building2, color: "bg-indigo-500" },
    { id: "gukbap",   name: "조식당",      icon: Utensils,  color: "bg-rose-500" },
    { id: "lounge6",  name: "더 테라스",   icon: Coffee,    color: "bg-amber-500" },
    { id: "loungeb1", name: "벙커 라운지", icon: Moon,      color: "bg-emerald-500" },
];

const STORE_KO_TO_ID: Record<string, string> = {
    "호텔 운영": "hotel",
    "조식당": "gukbap",
    "더 테라스": "lounge6",
    "벙커 라운지": "loungeb1",
};

interface Shift {
    id: string;
    store: string;
    worker: string;
    date: string;
    startTime: string;
    endTime: string;
}

export default function SchedulePage() {
    const [startDate, setStartDate] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));
    const [shifts, setShifts] = useState<Shift[]>([]);

    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(startDate, i));

    useEffect(() => {
        const startStr = format(weekDays[0], "yyyy-MM-dd");
        const endStr = format(weekDays[6], "yyyy-MM-dd");
        const q = query(
            collection(db, "schedules"),
            where("date", ">=", startStr),
            where("date", "<=", endStr),
        );
        const unsub = onSnapshot(q, (snap) => {
            setShifts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        });
        return () => unsub();
    }, [startDate]);

    const nextWeek = () => setStartDate(addDays(startDate, 7));
    const prevWeek = () => setStartDate(addDays(startDate, -7));

    const shiftsByStoreDay = (storeName: string, day: Date): Shift[] => {
        const dayStr = format(day, "yyyy-MM-dd");
        return shifts
            .filter((s) => s.store === storeName && s.date === dayStr)
            .sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h2 className="text-3xl font-black tracking-tight text-slate-900 flex items-center gap-3 uppercase">
                        <Users className="w-8 h-8 text-indigo-600" />
                        주간 근무표 <span className="text-slate-200">/</span> 지점별 배치
                    </h2>
                    <p className="text-slate-500 font-bold text-xs tracking-tighter mt-1 uppercase">
                        4개 지점 통합 근무 현황 (실시간)
                    </p>
                </div>

                <div className="flex items-center gap-4 bg-white p-2 rounded-2xl shadow-sm border border-slate-100">
                    <button onClick={prevWeek} className="p-2 hover:bg-slate-50 rounded-xl transition-colors">
                        <ChevronLeft className="w-5 h-5" />
                    </button>
                    <span className="text-sm font-black text-slate-700 min-w-[200px] text-center">
                        {format(weekDays[0], "MM월 dd일", { locale: ko })} - {format(weekDays[6], "MM월 dd일", { locale: ko })}
                    </span>
                    <button onClick={nextWeek} className="p-2 hover:bg-slate-50 rounded-xl transition-colors">
                        <ChevronRight className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-100 shadow-sm bg-white">
                <table className="w-full border-collapse">
                    <thead>
                        <tr className="bg-slate-900 text-white">
                            <th className="p-6 text-left text-[10px] font-black uppercase tracking-widest border-r border-slate-800 w-48">지점명</th>
                            {weekDays.map((day) => (
                                <th key={day.toString()} className="p-6 text-center border-r border-slate-800 last:border-r-0 min-w-[140px]">
                                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                        {format(day, "EEEE", { locale: ko })}
                                    </div>
                                    <div className="text-lg font-black">{format(day, "dd")}</div>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {STORES.map((store) => (
                            <tr key={store.id} className="group hover:bg-slate-50 transition-colors">
                                <td className="p-4 border-r border-slate-100 bg-slate-50/50 group-hover:bg-indigo-50/30 transition-colors">
                                    <Link href={`/stores/${store.id}/`} className="flex items-center gap-3 group/link">
                                        <div className={cn("w-2 h-10 rounded-full", store.color)} />
                                        <div className="flex-1">
                                            <div className="text-sm font-black text-slate-900 flex items-center gap-1.5 group-hover/link:text-indigo-600 transition-colors">
                                                {store.name}
                                                <ArrowRight className="w-3 h-3 opacity-0 group-hover/link:opacity-100 transition-opacity" />
                                            </div>
                                            <div className="text-[10px] font-bold text-slate-400 uppercase">근무표 관리</div>
                                        </div>
                                    </Link>
                                </td>
                                {weekDays.map((day) => {
                                    const dayShifts = shiftsByStoreDay(store.name, day);
                                    return (
                                        <td key={day.toString()} className="p-3 border-r border-slate-100 last:border-r-0 align-top">
                                            {dayShifts.length === 0 ? (
                                                <div className="p-3 bg-slate-50/30 rounded-xl border border-dashed border-slate-100 text-center">
                                                    <span className="text-[9px] font-bold text-slate-300">미배정</span>
                                                </div>
                                            ) : (
                                                <div className="space-y-1.5">
                                                    {dayShifts.map((s) => (
                                                        <div key={s.id} className="p-2.5 bg-white rounded-xl border border-slate-100 shadow-sm hover:border-indigo-200 hover:shadow-md transition-all">
                                                            <div className="flex items-center gap-1.5 mb-1">
                                                                <div className="w-5 h-5 rounded-md bg-indigo-50 flex items-center justify-center shrink-0">
                                                                    <User className="w-3 h-3 text-indigo-500" />
                                                                </div>
                                                                <span className="text-[11px] font-black text-slate-700 truncate">{s.worker}</span>
                                                            </div>
                                                            <div className="flex items-center gap-1 text-[9px] font-bold text-slate-400 tabular-nums">
                                                                <Clock className="w-2.5 h-2.5" /> {s.startTime}~{s.endTime}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {STORES.map((store) => {
                    const storeShifts = shifts.filter((s) => s.store === store.name);
                    const uniqueWorkers = new Set(storeShifts.map((s) => s.worker)).size;
                    return (
                        <Link key={store.id} href={`/stores/${store.id}/`}>
                            <Card className="rounded-2xl border border-slate-100 shadow-sm bg-white hover:shadow-md hover:border-indigo-200 transition-all cursor-pointer h-full">
                                <CardContent className="p-5">
                                    <div className="flex items-center gap-3 mb-3">
                                        <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0", store.color)}>
                                            <store.icon className="w-4 h-4" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">이번 주</p>
                                            <p className="text-sm font-black text-slate-900 truncate">{store.name}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-2xl font-black text-slate-900 tabular-nums">{storeShifts.length}</span>
                                        <span className="text-[10px] font-bold text-slate-400">건 배정</span>
                                    </div>
                                    <p className="text-[10px] font-bold text-slate-400 mt-1">{uniqueWorkers}명 근무</p>
                                </CardContent>
                            </Card>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
