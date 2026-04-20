"use client";

import React, { useState } from 'react';
import { Bell, ChevronDown, ChevronUp, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function NotificationsWindow() {
    const [isOpen, setIsOpen] = useState(true);

    const tasks = [
        { id: 1, text: "오전 객실 점검 완료 확인", time: "09:00", priority: "high", done: false },
        { id: 2, text: "식당 자재 발주 체크", time: "11:30", priority: "medium", done: true },
        { id: 3, text: "VIP 고객 체크인 준비", time: "14:00", priority: "high", done: false },
        { id: 4, text: "라운지 메뉴 업데이트 공지", time: "16:00", priority: "low", done: false },
    ];

    return (
        <div className="fixed bottom-6 left-6 z-[100] w-72">
            <div className={cn(
                "bg-white/95 backdrop-blur-xl border border-indigo-100 rounded-3xl shadow-[0_20px_50px_rgba(79,70,229,0.15)] transition-all duration-500 overflow-hidden",
                isOpen ? "max-h-[400px]" : "max-h-[56px]"
            )}>
                <div 
                    className="p-4 px-5 flex items-center justify-between cursor-pointer border-b border-indigo-50/50 hover:bg-indigo-50/30 transition-colors"
                    onClick={() => setIsOpen(!isOpen)}
                >
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
                            <Bell className="w-4 h-4 text-white animate-pulse" />
                        </div>
                        <span className="text-[12px] font-black text-slate-900 uppercase tracking-tight">관리자 업무 할 일</span>
                    </div>
                    {isOpen ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronUp className="w-4 h-4 text-slate-400" />}
                </div>

                <div className="p-5 space-y-3.5">
                    {tasks.map((item) => (
                        <div key={item.id} className="flex items-start gap-3 group animate-in fade-in slide-in-from-bottom-2 duration-300">
                            <div className={cn(
                                "mt-0.5 w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-all duration-300 shrink-0",
                                item.done 
                                    ? "bg-emerald-500 border-emerald-500 shadow-lg shadow-emerald-100" 
                                    : "bg-white border-slate-200 group-hover:border-indigo-400"
                            )}>
                                {item.done ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                                ) : (
                                    item.priority === 'high' && <div className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                                )}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                    <span className={cn(
                                        "text-[11px] font-bold truncate transition-colors",
                                        item.done ? "text-slate-400 line-through" : "text-slate-800"
                                    )}>
                                        {item.text}
                                    </span>
                                    <span className="text-[9px] font-black text-slate-300 tabular-nums shrink-0">{item.time}</span>
                                </div>
                                {!item.done && item.priority === 'high' && (
                                    <div className="flex items-center gap-1 mt-0.5">
                                        <AlertCircle className="w-2.5 h-2.5 text-rose-500" />
                                        <span className="text-[9px] font-black text-rose-500 uppercase tracking-wider">High Priority</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                    
                    <div className="pt-3 mt-3 border-t border-slate-50 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">System Online</span>
                        </div>
                        <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-lg uppercase tracking-wider">V1.10.6</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
