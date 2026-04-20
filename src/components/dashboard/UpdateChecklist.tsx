"use client";

import React, { useState } from 'react';
import { CheckSquare, ChevronDown, ChevronUp, CheckCircle2, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function UpdateChecklist() {
    const [isOpen, setIsOpen] = useState(true);

    const updates = [
        { id: 1, text: "Reorganized 'HARMONY HOTEL' branding", done: true },
        { id: 2, text: "Removed sidebar logout button", done: true },
        { id: 3, text: "Restored map polygon style", done: true },
        { id: 4, text: "Direct coupon issuance by store", done: true },
        { id: 5, text: "Implemented Update Checklist", done: true },
    ];

    return (
        <div className="fixed bottom-6 left-6 z-[100] w-64">
            <div className={cn(
                "bg-slate-900/90 backdrop-blur-md border border-slate-700 rounded-2xl shadow-2xl transition-all duration-300 overflow-hidden",
                isOpen ? "max-h-[300px]" : "max-h-[48px]"
            )}>
                <div 
                    className="p-3 px-4 flex items-center justify-between cursor-pointer border-b border-slate-700/50"
                    onClick={() => setIsOpen(!isOpen)}
                >
                    <div className="flex items-center gap-2">
                        <CheckSquare className="w-4 h-4 text-emerald-400" />
                        <span className="text-[11px] font-black text-white uppercase tracking-wider">Update Tracker</span>
                    </div>
                    {isOpen ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronUp className="w-4 h-4 text-slate-400" />}
                </div>

                <div className="p-4 space-y-2.5">
                    {updates.map((item) => (
                        <div key={item.id} className="flex items-center gap-3 group">
                            <div className={cn(
                                "w-4 h-4 rounded-md border flex items-center justify-center transition-colors",
                                item.done ? "bg-emerald-500 border-emerald-500" : "bg-slate-800 border-slate-600"
                            )}>
                                {item.done && <CheckCircle2 className="w-3 h-3 text-white" />}
                            </div>
                            <span className={cn(
                                "text-[10px] font-bold transition-colors",
                                item.done ? "text-slate-300" : "text-slate-500"
                            )}>
                                {item.text}
                            </span>
                        </div>
                    ))}
                    <div className="pt-2 mt-2 border-t border-slate-700/50 flex items-center justify-between">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">System v1.10.6</span>
                        <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-emerald-500" />
                            <span className="text-[9px] font-bold text-emerald-500 uppercase">Live</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
