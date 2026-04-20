"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import BunkerGNB from '@/components/pos/BunkerGNB';
import BunkerTableMap from '@/components/pos/BunkerTableMap';
import BunkerOrderModal from '@/components/pos/BunkerOrderModal';
import { 
    POSTable, 
    POSOrder, 
    POSCategory, 
    POSMenuItem,
    subscribeTables,
    subscribeActiveOrders,
    subscribeCategories,
    subscribeMenu
} from '@/lib/firebase/posService';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function BunkerPOSPage() {
    const router = useRouter();
    const [tables, setTables] = useState<POSTable[]>([]);
    const [activeOrders, setActiveOrders] = useState<POSOrder[]>([]);
    const [categories, setCategories] = useState<POSCategory[]>([]);
    const [menuItems, setMenuItems] = useState<POSMenuItem[]>([]);
    const [loading, setLoading] = useState(true);
    
    const [selectedTable, setSelectedTable] = useState<POSTable | null>(null);
    const [isAdminMode, setIsAdminMode] = useState(false);
    const [theme, setTheme] = useState<'dark' | 'light'>(isAdminMode ? 'light' : 'dark');

    // Sync theme if admin mode changes, but allow manual toggle later
    useEffect(() => {
        setTheme(isAdminMode ? 'light' : 'dark');
    }, [isAdminMode]);

    // Global Scaling logic for Full-Fill effect
    const [scale, setScale] = useState(1);
    
    useEffect(() => {
        const calculateScale = () => {
            const targetWidth = 1400;
            const targetHeight = 900;
            const wScale = window.innerWidth / targetWidth;
            const hScale = window.innerHeight / targetHeight;
            // Always fit to the more restrictive dimension to avoid scrolls
            const newScale = Math.min(wScale, hScale);
            setScale(Math.max(0.4, newScale));
        };

        calculateScale();
        window.addEventListener('resize', calculateScale);
        return () => window.removeEventListener('resize', calculateScale);
    }, []);

    useEffect(() => {
        const unsubTables = subscribeTables(setTables);
        const unsubOrders = subscribeActiveOrders(setActiveOrders);
        const unsubCats = subscribeCategories(setCategories);
        const unsubMenu = subscribeMenu((items) => {
            setMenuItems(items);
            setLoading(false);
        });

        return () => {
            unsubTables();
            unsubOrders();
            unsubCats();
            unsubMenu();
        };
    }, []);

    const handleTableClick = (table: POSTable) => {
        setSelectedTable(table);
    };

    if (loading) {
        return (
            <div className="h-screen w-screen bg-black flex items-center justify-center">
                <div className="flex flex-col items-center gap-6">
                    <Loader2 className="w-12 h-12 text-indigo-500 animate-spin" />
                    <span className="text-sm font-black text-slate-500 tracking-[0.3em] uppercase animate-pulse">
                        Bunker System Initializing...
                    </span>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 bg-black overflow-hidden flex items-center justify-center">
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
                className={cn(
                    "select-none cursor-default font-sans transition-colors duration-500",
                    theme === 'dark' ? "bg-black text-white" : "bg-slate-50 text-slate-900"
                )}
            >
                <BunkerGNB 
                    isAdminMode={isAdminMode} 
                    theme={theme}
                    onThemeToggle={() => setTheme(prev => prev === 'dark' ? 'light' : 'dark')}
                    onSettingsClick={() => router.push('/pos/bunker/admin')}
                />

                <main className="flex-1 flex overflow-hidden">
                    <BunkerTableMap 
                        tables={tables} 
                        activeOrders={activeOrders} 
                        onTableClick={handleTableClick}
                        theme={theme}
                    />
                </main>

                {/* Modals */}
                {selectedTable && (
                    <BunkerOrderModal
                        table={selectedTable}
                        order={activeOrders.find(o => o.tableId === selectedTable.id) || null}
                        categories={categories}
                        menuItems={menuItems}
                        onClose={() => setSelectedTable(null)}
                        theme={theme}
                    />
                )}

                {/* Global Overlays (Gothic UI accents) */}
                <div className="fixed inset-0 pointer-events-none border-[1rem] border-black z-[200]" />
                <div className="fixed top-4 left-4 pointer-events-none z-[201] text-[10px] font-black text-indigo-500/20 tracking-widest uppercase">
                    Bunker Lounge v2.1.0 // Secure Terminal
                </div>
            </div>
        </div>
    );
}
