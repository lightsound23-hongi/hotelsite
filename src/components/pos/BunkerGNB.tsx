"use client";

import React, { useState, useEffect } from 'react';
import { Settings, Maximize2, Minimize2, TrendingUp, Clock, Sun, Moon } from 'lucide-react';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { db } from '@/lib/firebase/config';
import { collection, query, where, Timestamp, onSnapshot } from 'firebase/firestore';
import { getBusinessDateString, getBusinessDayBounds } from '@/lib/utils/businessDay';

interface BunkerGNBProps {
    onSettingsClick: () => void;
    isAdminMode: boolean;
    theme: 'dark' | 'light';
    onThemeToggle: () => void;
}

export default function BunkerGNB({ onSettingsClick, isAdminMode, theme, onThemeToggle }: BunkerGNBProps) {
    const [time, setTime] = useState(new Date());
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [todaySales, setTodaySales] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const { start, end } = getBusinessDayBounds(getBusinessDateString());

        const q = query(
            collection(db, "pos_bunker_sales"),
            where("paidAt", ">=", Timestamp.fromDate(start)),
            where("paidAt", "<=", Timestamp.fromDate(end))
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const total = snapshot.docs.reduce((sum, doc) => sum + (doc.data().finalAmount ?? doc.data().totalAmount ?? 0), 0);
            setTodaySales(total);
        });

        return () => unsubscribe();
    }, []);

    const toggleFullScreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
            setIsFullScreen(true);
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
                setIsFullScreen(false);
            }
        }
    };

    return (
        <header className={cn(
            "h-20 border-b flex items-center justify-between px-8 z-50 shadow-2xl transition-colors duration-500",
            theme === 'dark' ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
        )}>
            {/* Left: Time */}
            <div className="flex items-center gap-6">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2 text-slate-400 mb-0.5">
                        <Clock size={12} className="text-indigo-400" />
                        <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">System Status: Active</span>
                    </div>
                    <div className={cn(
                        "text-xl font-bold tracking-tighter tabular-nums",
                        theme === 'dark' ? "text-white" : "text-slate-900"
                    )}>
                        {format(time, "yyyy년 MM월 dd일 HH:mm:ss", { locale: ko })}
                    </div>
                </div>
            </div>

            {/* Center: Sales */}
            <div className={cn(
                "absolute left-1/2 -translate-x-1/2 flex items-center gap-4 px-8 py-3 rounded-2xl border backdrop-blur-md transition-all",
                theme === 'dark' ? "bg-slate-800/50 border-white/5" : "bg-slate-50 border-slate-200"
            )}>
                <div className="p-2 bg-indigo-500/10 rounded-xl">
                    <TrendingUp className="text-indigo-400" size={20} />
                </div>
                <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest leading-none mb-1 text-center">BUNKER TODAY SALES</span>
                    <span className={cn(
                        "text-2xl font-bold tracking-tighter leading-none text-center",
                        theme === 'dark' ? "text-white" : "text-slate-900"
                    )}>
                        ₩{todaySales.toLocaleString()}
                    </span>
                </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-3">
                <button
                    onClick={onThemeToggle}
                    className={cn(
                        "w-12 h-12 flex items-center justify-center rounded-2xl transition-all border active:scale-95",
                        theme === 'dark' ? "bg-slate-800 text-amber-400 border-white/5 hover:bg-slate-700" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    )}
                    title={theme === 'dark' ? '라이트 모드' : '다크 모드'}
                >
                    {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
                </button>
                <button
                    onClick={toggleFullScreen}
                    className={cn(
                        "w-12 h-12 flex items-center justify-center rounded-2xl transition-all border active:scale-95 text-slate-400 hover:text-indigo-500",
                        theme === 'dark' ? "bg-slate-800 border-white/5 hover:bg-slate-700" : "bg-white border-slate-200 hover:bg-slate-50"
                    )}
                    title="전체화면"
                >
                    {isFullScreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
                </button>
                <button
                    onClick={onSettingsClick}
                    className={cn(
                        "flex items-center gap-3 px-6 h-12 rounded-2xl font-bold transition-all border active:scale-95",
                        isAdminMode 
                            ? "bg-rose-500 text-white border-rose-400 shadow-lg shadow-rose-500/20" 
                            : (theme === 'dark' ? "bg-slate-800 text-slate-400 border-white/5 hover:text-white" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50")
                    )}
                >
                    <Settings size={20} className={cn(isAdminMode && "animate-spin-slow")} />
                    <span className="text-sm tracking-tight">{isAdminMode ? "POS 닫고 나가기" : "관리자 설정"}</span>
                </button>
            </div>

            <style jsx global>{`
                @keyframes spin-slow {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                .animate-spin-slow {
                    animation: spin-slow 8s linear infinite;
                }
            `}</style>
        </header>
    );
}
