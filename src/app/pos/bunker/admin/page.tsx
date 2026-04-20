"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Home, Grid3X3, Utensils, CalendarDays, LayoutGrid } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { POSCategory, POSMenuItem, POSTable, subscribeCategories, subscribeMenu, subscribeTables } from '@/lib/firebase/posService';
import { cn } from '@/lib/utils';
import AdminHome from '@/components/pos/AdminHome';
import AdminLayout from '@/components/pos/AdminLayout';
import AdminMenu from '@/components/pos/AdminMenu';
import AdminSales from '@/components/pos/AdminSales';

const TABS = [
    { key: 'home', label: '홈', icon: Home },
    { key: 'layout', label: '자리 구성', icon: Grid3X3 },
    { key: 'menu', label: '메뉴 구성', icon: Utensils },
    { key: 'sales', label: '매출 관리', icon: CalendarDays },
] as const;

type TabKey = typeof TABS[number]['key'];

export default function BunkerAdminPage() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<TabKey>('home');
    const [categories, setCategories] = useState<POSCategory[]>([]);
    const [menuItems, setMenuItems] = useState<POSMenuItem[]>([]);
    const [tables, setTables] = useState<POSTable[]>([]);

    useEffect(() => {
        const unsubs = [
            subscribeCategories(setCategories),
            subscribeMenu(setMenuItems),
            subscribeTables(setTables),
        ];
        return () => unsubs.forEach(u => u());
    }, []);

    // Global Scaling logic for Full-Fill effect
    const [scale, setScale] = useState(1);
    
    useEffect(() => {
        const calculateScale = () => {
            const targetWidth = 1400;
            const targetHeight = 900;
            const wScale = window.innerWidth / targetWidth;
            const hScale = window.innerHeight / targetHeight;
            const newScale = Math.min(wScale, hScale);
            setScale(Math.max(0.4, newScale));
        };

        calculateScale();
        window.addEventListener('resize', calculateScale);
        return () => window.removeEventListener('resize', calculateScale);
    }, []);

    return (
        <div className="fixed inset-0 bg-slate-50 overflow-hidden flex items-center justify-center">
            <div 
                style={{
                    width: '1400px',
                    height: '900px',
                    transform: `scale(${scale})`,
                    transformOrigin: 'center center',
                    flexShrink: 0,
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column'
                }}
                className="bg-slate-50 font-sans"
            >
                <div className="bg-white border-b border-slate-100 px-8 py-4 sticky top-0 z-50">
                    <div className="w-full flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <Button variant="ghost" size="icon" onClick={() => router.push('/pos/bunker')} className="rounded-xl border border-slate-200 hover:bg-slate-50">
                                <ArrowLeft className="w-5 h-5" />
                            </Button>
                            <div>
                                <h1 className="text-xl font-black text-slate-900 tracking-tight">벙커 라운지 관리자</h1>
                                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">POS Administration</p>
                            </div>
                        </div>

                        {/* Centered Return to POS Button */}
                        <div className="absolute left-1/2 -translate-x-1/2 hidden md:block">
                            <Button 
                                onClick={() => router.push('/pos/bunker')}
                                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-6 py-2 rounded-2xl shadow-lg shadow-indigo-100 flex items-center gap-2 transition-all active:scale-95"
                            >
                                <LayoutGrid size={18} />
                                <span>포스화면 바로가기</span>
                            </Button>
                        </div>

                        <nav className="flex gap-1 bg-slate-100 rounded-2xl p-1">
                            {TABS.map(tab => (
                                <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                                    className={cn(
                                        "px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2",
                                        activeTab === tab.key
                                            ? "bg-white text-indigo-600 shadow-sm"
                                            : "text-slate-400 hover:text-slate-600"
                                    )}>
                                    <tab.icon size={16} />
                                    {tab.label}
                                </button>
                            ))}
                        </nav>
                    </div>
                </div>

                {/* Content */}
                <div className="w-full p-8 overflow-y-auto" style={{ height: 'calc(100% - 80px)' }}>
                    {activeTab === 'home' && <AdminHome />}
                    {activeTab === 'layout' && <AdminLayout tables={tables} />}
                    {activeTab === 'menu' && <AdminMenu categories={categories} menuItems={menuItems} />}
                    {activeTab === 'sales' && <AdminSales />}
                </div>
            </div>
        </div>
    );
}
