"use client";

import React, { useEffect, useState } from 'react';
import { POSTable, POSOrder } from '@/lib/firebase/posService';
import { cn } from '@/lib/utils';
import { Users, Clock, Beer } from 'lucide-react';
import { db } from '@/lib/firebase/config';
import { doc, onSnapshot } from 'firebase/firestore';

interface BunkerTableMapProps {
    tables: POSTable[];
    activeOrders: POSOrder[];
    onTableClick: (table: POSTable) => void;
    theme: 'dark' | 'light';
}

function TableTimer({ createdAt }: { createdAt: Date }) {
    const [elapsed, setElapsed] = useState('00:00');

    useEffect(() => {
        const update = () => {
            const diff = Math.max(0, Date.now() - createdAt.getTime());
            const hours = Math.floor(diff / 3600000);
            const minutes = Math.floor((diff % 3600000) / 60000);
            const seconds = Math.floor((diff % 60000) / 1000);
            
            setElapsed(
                `${hours > 0 ? hours + ':' : ''}${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
            );
        };

        update();
        const interval = setInterval(update, 1000);
        return () => clearInterval(interval);
    }, [createdAt]);

    return <span className="text-[10px] font-bold tracking-tight tabular-nums">{elapsed}</span>;
}

export default function BunkerTableMap({ tables, activeOrders, onTableClick, theme }: BunkerTableMapProps) {
    const [cardSize, setCardSize] = useState(80);
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
        const unsub = onSnapshot(doc(db, "pos_bunker_config", "layout"), (snap) => {
            if (snap.exists()) {
                const data = snap.data();
                if (data.cardSize) setCardSize(data.cardSize);
            }
            // Mark as loaded after getting the config
            setIsLoaded(true);
        });
        return () => unsub();
    }, []);

    // No-op for scale as it is now managed globally in page.tsx
    const scale = 1;

    // Sort tables by numerical ID
    const sortedTables = [...tables].sort((a, b) => {
        const idA = parseInt(a.id.replace(/[^0-9]/g, '')) || 0;
        const idB = parseInt(b.id.replace(/[^0-9]/g, '')) || 0;
        return idA - idB;
    });

    // Calculate actual bounding box of tables to center them automatically
    const tableBounds = tables.length > 0 ? tables.reduce((acc, t: any) => ({
        minX: Math.min(acc.minX, t.x || 0),
        maxX: Math.max(acc.maxX, (t.x || 0) + 120),
        minY: Math.min(acc.minY, t.y || 0),
        maxY: Math.max(acc.maxY, (t.y || 0) + 120)
    }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }) : { minX: 0, maxX: 1400, minY: 0, maxY: 900 };

    const contentWidth = tableBounds.maxX - tableBounds.minX;
    const contentHeight = tableBounds.maxY - tableBounds.minY;
    const offsetX = (1400 - contentWidth) / 2 - tableBounds.minX;
    const offsetY = (900 - contentHeight) / 2 - tableBounds.minY;

    return (
        <div className={cn(
            "flex-1 relative transition-colors duration-500 flex items-center justify-center overflow-hidden pt-4",
            theme === 'dark' 
                ? "bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black" 
                : "bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white via-slate-50 to-slate-100"
        )}>
            {/* Grid background — Matches AdminLayout */}
            <div className={cn(
                "absolute inset-0 pointer-events-none transition-opacity duration-500",
                theme === 'dark' ? "opacity-[0.03]" : "opacity-[0.05]"
            )} style={{ 
                backgroundImage: theme === 'dark' 
                    ? `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`
                    : `linear-gradient(rgba(0,0,0,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.1) 1px, transparent 1px)`,
                backgroundSize: '40px 40px' 
            }} />

            {/* Scale Wrapper for automatic fitting - centered in screen */}
            <div 
                className="relative transition-all duration-500 ease-in-out shrink-0"
                style={{
                    width: '1400px',
                    height: '900px',
                    transform: `translate(${offsetX}px, ${offsetY}px)`, // Shift the whole stage to center tables
                    opacity: isLoaded ? 1 : 0
                }}
            >
                {sortedTables.map((table) => {
                    const order = activeOrders.find(o => o.tableId === table.id);
                    const isActive = !!order;

                    // Use stored coordinates
                    const x = table.x !== undefined ? table.x : 0;
                    const y = table.y !== undefined ? table.y : 0;

                    // Unified card sizing logic with AdminLayout
                    const gridStep = 40;
                    const cardW = Math.ceil((cardSize + 64) / gridStep) * gridStep;
                    const cardH = Math.ceil((cardSize + 104) / gridStep) * gridStep;

                    return (
                        <button
                            key={table.id}
                            onClick={() => onTableClick(table)}
                            style={{
                                position: 'absolute',
                                left: `${x}px`,
                                top: `${y}px`,
                                width: `${cardW}px`,
                                height: `${cardH}px`,
                                transition: isLoaded ? 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1)' : 'none',
                                opacity: isLoaded ? 1 : 0
                            }}
                            className={cn(
                                "rounded-[2.5rem] border-2 group flex flex-col items-center justify-between p-6 active:scale-95 overflow-hidden select-none",
                                isActive 
                                    ? "bg-indigo-600/10 border-indigo-500 shadow-[0_0_50px_-12px_rgba(99,102,241,0.5)] z-20" 
                                    : (theme === 'dark' ? "bg-slate-900/40 border-slate-800 hover:border-slate-500 z-10" : "bg-white border-slate-200 hover:border-slate-400 hover:shadow-2xl z-10")
                            )}
                        >
                            {/* Glow Effect */}
                            {isActive && (
                                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 to-transparent pointer-events-none" />
                            )}

                            {/* Table Header */}
                            <div className="w-full flex justify-between items-start z-10">
                                <span className={cn(
                                    "text-xl font-black tracking-tighter transition-colors",
                                    isActive 
                                        ? (theme === 'dark' ? "text-indigo-400" : "text-indigo-600")
                                        : (theme === 'dark' ? "text-slate-500 group-hover:text-slate-300" : "text-slate-900")
                                )}>
                                    T{table.id}
                                </span>
                                {isActive && (
                                    <div className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse shadow-[0_0_8px_rgba(129,140,248,0.8)]" />
                                )}
                            </div>

                            {/* Center Content */}
                            <div className="flex flex-col items-center gap-3 z-10">
                                <div className={cn(
                                    "w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500",
                                    isActive 
                                        ? "bg-indigo-500 text-white shadow-xl shadow-indigo-500/20" 
                                        : (theme === 'dark' ? "bg-slate-800 text-slate-600 group-hover:bg-slate-700 group-hover:text-slate-400" : "bg-slate-100 text-slate-800 group-hover:bg-slate-200")
                                )}>
                                    <Beer size={24} strokeWidth={2.5} />
                                </div>
                                <div className="flex flex-col items-center">
                                    <span className={cn(
                                        "text-[9px] font-black tracking-widest uppercase transition-colors",
                                        isActive 
                                            ? (theme === 'dark' ? "text-indigo-200" : "text-indigo-600")
                                            : (theme === 'dark' ? "text-slate-700 group-hover:text-slate-500" : "text-slate-900")
                                    )}>
                                        {isActive ? "Serving" : "Available"}
                                    </span>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="w-full z-10">
                                {isActive ? (
                                    <div className={cn(
                                        "backdrop-blur-md rounded-2xl py-2 px-3 flex flex-col items-center border transition-all",
                                        theme === 'dark' ? "bg-slate-950/40 border-white/5" : "bg-white border-slate-200 shadow-sm"
                                    )}>
                                        <div className="flex items-center gap-1 text-indigo-400/80 mb-0.5">
                                            <Clock size={8} />
                                            <TableTimer createdAt={order.createdAt} />
                                        </div>
                                        <span className={cn(
                                            "font-black tracking-tighter tabular-nums whitespace-nowrap",
                                            order.totalAmount >= 1000000 ? "text-[11px]" : "text-sm",
                                            theme === 'dark' ? "text-white" : "text-slate-900"
                                        )}>
                                            ₩{order.totalAmount.toLocaleString()}
                                        </span>
                                    </div>
                                ) : (
                                    <div className="flex justify-center">
                                        <div className={cn(
                                            "px-4 py-2 rounded-xl text-[9px] font-black tracking-widest transition-colors uppercase border",
                                            theme === 'dark' ? "bg-slate-950/20 text-slate-700 border-white/5" : "bg-slate-50 text-slate-900 border-slate-200 group-hover:bg-slate-900 group-hover:text-white"
                                        )}>
                                            Open
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Gothic accent (corners) */}
                            <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-transparent transition-colors group-hover:border-slate-700 group-active:border-indigo-400 rounded-tl-[2.5rem]" />
                            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-transparent transition-colors group-hover:border-slate-700 group-active:border-indigo-400 rounded-br-[2.5rem]" />
                        </button>
                    );
                })}
            </div>
        </div>

    );
}
