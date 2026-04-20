"use client";

import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
    Clock,
    User,
    Calendar as CalendarIcon,
    ChevronLeft,
    ChevronRight,
    Search,
    MapPin,
    Users
} from 'lucide-react';
import { format, addDays, startOfWeek } from 'date-fns';
import { ko } from 'date-fns/locale';

const STORES = ['전주관광호텔', '1층 국밥 레스토랑', '6층 라운지 바', 'B1 VIP 라운지'];
const MANAGERS = ['철수 (관리자)', '영희 (매니저)', '민수 (관리자)', '지현 (매니저)'];

export default function SchedulePage() {
    const [startDate, setStartDate] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));

    // Generate 7 days
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(startDate, i));

    const nextWeek = () => setStartDate(addDays(startDate, 7));
    const prevWeek = () => setStartDate(addDays(startDate, -7));

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h2 className="text-3xl font-black tracking-tight text-slate-900 flex items-center gap-3 uppercase">
                        <Users className="w-8 h-8 text-indigo-600" />
                        주간 근무표 <span className="text-slate-200">/</span> 지점 순환 근무
                    </h2>
                    <p className="text-slate-500 font-bold text-xs tracking-tighter mt-1 uppercase">
                        4개 지점별 인원 배치 및 당직 일정 (2026)
                    </p>
                </div>

                <div className="flex items-center gap-4 bg-white p-2 rounded-2xl shadow-premium-sm border border-slate-100">
                    <button onClick={prevWeek} className="p-2 hover:bg-slate-50 rounded-xl transition-colors"><ChevronLeft className="w-5 h-5" /></button>
                    <span className="text-sm font-black text-slate-700 min-w-[200px] text-center">
                        {format(weekDays[0], 'MM월 dd일', { locale: ko })} - {format(weekDays[6], 'MM월 dd일', { locale: ko })}
                    </span>
                    <button onClick={nextWeek} className="p-2 hover:bg-slate-50 rounded-xl transition-colors"><ChevronRight className="w-5 h-5" /></button>
                </div>
            </div>

            <div className="overflow-x-auto rounded-[32px] border border-slate-100 shadow-premium-xl bg-white">
                <table className="w-full border-collapse">
                    <thead>
                        <tr className="bg-slate-900 text-white">
                            <th className="p-6 text-left text-[10px] font-black uppercase tracking-widest border-r border-slate-800 w-48">지점명</th>
                            {weekDays.map((day) => (
                                <th key={day.toString()} className="p-6 text-center border-r border-slate-800 last:border-r-0 min-w-[140px]">
                                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                        {format(day, 'EEEE', { locale: ko })}
                                    </div>
                                    <div className="text-lg font-black">{format(day, 'dd')}</div>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {STORES.map((store, sIdx) => (
                            <tr key={store} className="group hover:bg-slate-50 transition-colors">
                                <td className="p-6 border-r border-slate-100 bg-slate-50/50 group-hover:bg-indigo-50/30 transition-colors">
                                    <div className="flex items-center gap-3">
                                        <div className="w-2 h-10 rounded-full bg-indigo-500" />
                                        <div>
                                            <div className="text-sm font-black text-slate-900">{store}</div>
                                            <div className="text-[10px] font-bold text-slate-400 uppercase">Primary Site</div>
                                        </div>
                                    </div>
                                </td>
                                {weekDays.map((day, dIdx) => {
                                    // Pseudo-random assignment for demo
                                    const manager = MANAGERS[(sIdx + dIdx) % MANAGERS.length];
                                    return (
                                        <td key={day.toString()} className="p-4 border-r border-slate-100 last:border-r-0">
                                            <div className="p-3 bg-white rounded-2xl border border-slate-100 shadow-sm transition-all group-hover:shadow-md hover:border-indigo-300 cursor-pointer">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <div className="w-6 h-6 rounded-lg bg-indigo-50 flex items-center justify-center">
                                                        <User className="w-3.5 h-3.5 text-indigo-500" />
                                                    </div>
                                                    <span className="text-[11px] font-black text-slate-700">{manager}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 text-[9px] font-bold text-slate-400">
                                                    <Clock className="w-3 h-3" /> 09:00 - 18:00
                                                </div>
                                            </div>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card className="rounded-[2rem] border-none shadow-premium bg-slate-900 text-white p-8 overflow-hidden relative group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/20 rounded-full blur-3xl -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700" />
                    <h3 className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-4">근무 통계</h3>
                    <div className="text-4xl font-black mb-2">240시간+</div>
                    <p className="text-xs font-bold text-slate-400">이번 달 총 직원 운영 시간</p>
                </Card>

                <Card className="rounded-[2rem] border-none shadow-premium bg-indigo-600 text-white p-8">
                    <h3 className="text-[10px] font-black uppercase tracking-widest text-indigo-200 mb-4">현재 근무 중</h3>
                    <div className="flex -space-x-3 mb-4">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className="w-10 h-10 rounded-full border-2 border-indigo-500 bg-slate-100 overflow-hidden shadow-lg">
                                <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${i + 10}`} alt="avatar" />
                            </div>
                        ))}
                        <div className="w-10 h-10 rounded-full border-2 border-indigo-500 bg-indigo-800 flex items-center justify-center text-[10px] font-black">+2</div>
                    </div>
                    <p className="text-xs font-bold text-indigo-100">4개 지점 모두 정상 운영 중</p>
                </Card>
            </div>
        </div>
    );
}
