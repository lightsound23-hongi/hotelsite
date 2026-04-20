"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import { useNotifications } from '@/lib/hooks/useNotifications';
import { db } from '@/lib/firebase/config';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import {
    LayoutDashboard,
    Calendar,
    Settings,
    MessageSquare,
    LogOut,
    ChevronLeft,
    ChevronDown,
    ChevronRight,
    Menu,
    Bell,
    Search,
    Building2,
    Utensils,
    Coffee,
    Moon,
    Contact2,
    Clock,
    X,
    Receipt,
    TrendingUp,
    Briefcase,
    Star,
    Zap
} from 'lucide-react';
import { cn } from '@/lib/utils';
import MessengerPopover from "../dashboard/MessengerPopover";
import { ProfilePopover } from "../dashboard/ProfilePopover";
import FloatingChat from "../dashboard/FloatingChat";
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from '@/components/ui/button';

type NavItem = { name: string; href: string; icon: any };
type NavGroup = { group: string; icon: any; color: string; items: NavItem[] };
type NavEntry = NavItem | NavGroup;

const navStructure: NavEntry[] = [
    { name: '대시보드', href: '/main/', icon: LayoutDashboard },
    {
        group: '매장 관리', icon: Building2, color: 'text-indigo-600',
        items: [
            { name: '호텔 운영', href: '/stores/hotel/', icon: Building2 },
            { name: '조식당', href: '/stores/gukbap/', icon: Utensils },
            { name: '더 테라스', href: '/stores/lounge6/', icon: Coffee },
            { name: '벙커 라운지', href: '/stores/loungeb1/', icon: Moon },
        ]
    },
    {
        group: '운영 관리', icon: Briefcase, color: 'text-emerald-600',
        items: [
            { name: '통합 일정표', href: '/calendar', icon: Calendar },
            { name: '비상 연락처', href: '/contacts', icon: Contact2 },
            { name: '업무 메모장', href: '/memo/', icon: MessageSquare },
        ]
    },
    {
        group: '마케팅 & 분석', icon: TrendingUp, color: 'text-amber-600',
        items: [
            { name: 'AI 경영 리포트', href: '/ai-report', icon: Zap },
            { name: '이벤트/마케팅', href: '/event', icon: Star },
            { name: '호텔 요금표', href: '/official-price', icon: Receipt },
            { name: '주변 시세 비교', href: '/price-comparison', icon: Search },
        ]
    },
    { name: '메신저', href: '/messenger/', icon: MessageSquare },
    { name: '관리자 설정', href: '/settings/admin/', icon: Settings },
];

// flat list for permission checks (accessibleTabs)
const navItems = [
    { name: '대시보드', href: '/main/', icon: LayoutDashboard },
    { name: '호텔 운영', href: '/stores/hotel/', icon: Building2 },
    { name: '조식당', href: '/stores/gukbap/', icon: Utensils },
    { name: '더 테라스', href: '/stores/lounge6/', icon: Coffee },
    { name: '벙커 라운지', href: '/stores/loungeb1/', icon: Moon },
    { name: '통합 일정표', href: '/calendar', icon: Calendar },
    { name: '비상 연락처', href: '/contacts', icon: Contact2 },
    { name: 'AI 경영 리포트', href: '/ai-report', icon: Zap },
    { name: '이벤트/마케팅', href: '/event', icon: Star },
    { name: '호텔 요금표', href: '/official-price', icon: Receipt },
    { name: '주변 시세 비교', href: '/price-comparison', icon: Search },
    { name: '업무 메모장', href: '/memo/', icon: MessageSquare },
    { name: '메신저', href: '/messenger/', icon: MessageSquare },
    { name: '관리자 설정', href: '/settings/admin/', icon: Settings },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const { user, profile, logout } = useAuth();
    const { unreadCount } = useNotifications();
    const pathname = usePathname();
    const router = useRouter();
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [showMessenger, setShowMessenger] = useState(false);
    const [time, setTime] = useState<Date | null>(null);
    const [taskCount, setTaskCount] = useState(0);

    // Auto-expand the group that contains the active path
    const getDefaultOpen = () => {
        const groups: Record<string, boolean> = { '매장 관리': true };
        navStructure.forEach(entry => {
            if ('group' in entry && entry.group !== '매장 관리') {
                groups[entry.group] = entry.items.some(i => pathname.startsWith(i.href.replace(/\/$/, '')));
            }
        });
        return groups;
    };
    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(getDefaultOpen);

    const toggleGroup = (group: string) => setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }));

    useEffect(() => {
        setTime(new Date());
        const timer = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Real-time listener for tasks count
    useEffect(() => {
        if (!user) return;

        // 1. Memos with dates that are not done
        const memoQuery = query(
            collection(db, 'memos'),
            where('isDone', '!=', true)
        );

        // 2. Calendar tasks that are not done
        const calendarQuery = query(
            collection(db, 'calendar_tasks'),
            where('isDone', '!=', true)
        );

        const unsubscribeMemos = onSnapshot(memoQuery, (snapshot) => {
            const memoTasksCount = snapshot.docs.filter(doc => doc.data().date).length;
            
            const unsubscribeCalendar = onSnapshot(calendarQuery, (calSnapshot) => {
                const calTasksCount = calSnapshot.docs.length;
                setTaskCount(memoTasksCount + calTasksCount);
            });

            return () => unsubscribeCalendar();
        });

        return () => unsubscribeMemos();
    }, [user]);

    const filteredNavItems = useMemo(() => {
        if (!profile) return [];
        if (profile.role === 'admin' || profile.role === 'master') return navItems;
        const allowedTabs = profile.accessibleTabs || [];
        return navItems.filter(item => {
            if (item.href === '/main/') return true;
            return allowedTabs.some(tab => item.href.startsWith(tab.replace(/\/$/, '')));
        });
    }, [profile]);

    const filteredNavStructure = useMemo(() => {
        if (!profile) return [];
        const isFullAccess = profile.role === 'admin' || profile.role === 'master';
        const allowedHrefs = new Set(filteredNavItems.map(i => i.href));
        return navStructure.map(entry => {
            if ('group' in entry) {
                const visibleItems = isFullAccess ? entry.items : entry.items.filter(i => allowedHrefs.has(i.href));
                return visibleItems.length > 0 ? { ...entry, items: visibleItems } : null;
            }
            return isFullAccess || allowedHrefs.has(entry.href) ? entry : null;
        }).filter(Boolean) as NavEntry[];
    }, [profile, filteredNavItems]);

    const renderNavItem = (item: NavItem, onClick?: () => void) => (
        <Link
            key={item.href}
            href={item.href}
            onClick={onClick}
            className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 group",
                pathname.startsWith(item.href.replace(/\/$/, '')) && item.href !== '/main/'
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-100"
                    : pathname === item.href
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-100"
                    : "text-slate-400 hover:bg-slate-50 hover:text-slate-900"
            )}
        >
            <item.icon className={cn("w-4 h-4 shrink-0",
                (pathname.startsWith(item.href.replace(/\/$/, '')) || pathname === item.href) ? "text-white" : "text-slate-300 group-hover:text-indigo-600"
            )} />
            {item.name}
        </Link>
    );

    const renderNavGroup = (entry: NavGroup, onClick?: () => void) => {
        const isOpen = openGroups[entry.group] ?? false;
        const isActive = entry.items.some(i => pathname.startsWith(i.href.replace(/\/$/, '')));
        return (
            <div key={entry.group}>
                <button
                    onClick={() => toggleGroup(entry.group)}
                    className={cn(
                        "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-all duration-200",
                        isActive ? "text-indigo-700 bg-indigo-50" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                    )}
                >
                    <entry.icon className={cn("w-4 h-4 shrink-0", isActive ? "text-indigo-600" : "text-slate-300")} />
                    <span className="flex-1 text-left">{entry.group}</span>
                    {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-slate-300" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-300" />}
                </button>
                {isOpen && (
                    <div className="ml-3 mt-0.5 pl-3 border-l-2 border-slate-100 space-y-0.5">
                        {entry.items.map(item => renderNavItem(item, onClick))}
                    </div>
                )}
            </div>
        );
    };

    const getRoleBadge = () => {
        if (!profile) return null;
        const roleConfig: any = {
            master: { label: 'MASTER', color: 'bg-purple-100 text-purple-700 border-purple-200 shadow-sm' },
            admin: { label: profile.title || '관리자', color: 'bg-indigo-100 text-indigo-700 border-indigo-200' },
            manager: { label: profile.title || '매니저', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
        };
        const config = roleConfig[profile.role] || { label: '직원', color: 'bg-gray-100 text-gray-600 border-gray-100' };
        return (
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border uppercase tracking-tighter ${config.color}`}>
                {config.label}
            </span>
        );
    };

    if (pathname === '/login') return <>{children}</>;

    return (
        <div className="flex h-screen bg-slate-50 overflow-hidden font-sans text-slate-900">
            {/* Sidebar - Desktop */}
            <aside className="hidden md:flex print:hidden flex-col w-64 bg-white border-r border-slate-100 shadow-sm z-30">
                <div className="px-5 py-4 border-b border-slate-50">
                    <Link href="/main/" className="flex flex-col group">
                        <h1 className="text-sm font-black tracking-widest uppercase text-slate-900 group-hover:text-indigo-600 transition-colors leading-tight">JEONJU TOURIST HOTEL</h1>
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Management System</p>
                    </Link>
                </div>

                <nav className="flex-1 p-4 space-y-0.5 overflow-y-auto custom-scrollbar">
                    {filteredNavStructure.map(entry =>
                        'group' in entry ? renderNavGroup(entry as NavGroup) : renderNavItem(entry as NavItem)
                    )}
                </nav>

                <div className="p-4 border-t border-slate-50 bg-slate-50/30">
                    <div className="flex flex-col">
                        <span className="text-xs font-medium text-slate-400">시스템 버전</span>
                        <span className="text-sm font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
                          V1.14.0
                        </span>
                    </div>
                    <div className="text-right">
                        <span className="text-[9px] font-bold text-slate-400/60 leading-none">Last Sync: {format(new Date(), "MM.dd HH:mm")}</span>
                    </div>
                </div>
            </aside>


            <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
                {/* Header */}
                <header className="h-20 print:hidden bg-white/80 backdrop-blur-md border-b border-slate-100 flex items-center justify-between px-6 z-20">
                    <div className="flex items-center gap-4">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="md:hidden"
                            onClick={() => setIsSidebarOpen(true)}
                        >
                            <Menu className="w-5 h-5" />
                        </Button>
                        
                        {/* Universal Back Button for Sub-pages */}
                        {pathname !== '/main/' && (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="hidden md:flex items-center gap-1.5 text-slate-400 hover:text-slate-900 font-bold px-2"
                                onClick={() => window.history.back()}
                            >
                                <ChevronLeft className="w-4 h-4" />
                                <span>뒤로가기</span>
                            </Button>
                        )}
                        <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-xl border border-slate-100">
                                <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                                <span className="text-xs font-bold text-slate-600">{time ? format(time, "yyyy.MM.dd (EEEE)", { locale: ko }) : "---"}</span>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 rounded-xl border border-indigo-100">
                                <Clock className="w-3.5 h-3.5 text-indigo-600" />
                                <span className="text-xs font-black text-indigo-700 tabular-nums">{time ? time.toLocaleTimeString('ko-KR', { hour12: false }) : "--:--:--"}</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-4">
                        {/* Status Badges (Always Visible) */}
                        <div className="hidden md:flex items-center gap-3 mr-2">
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-xl border border-slate-100">
                                <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                                <span className="text-xs font-bold text-slate-600">{time ? format(time, "yyyy.MM.dd (EEEE)", { locale: ko }) : "---"}</span>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 rounded-xl border border-indigo-100">
                                <Clock className="w-3.5 h-3.5 text-indigo-600" />
                                <span className="text-xs font-black text-indigo-700 tabular-nums">{time ? time.toLocaleTimeString('ko-KR', { hour12: false }) : "--:--:--"}</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-1 sm:gap-3">
                             {/* Admin Tasks (Bell) */}
                             <div className="relative">
                                 <Popover>
                                     <PopoverTrigger 
                                         className={cn(
                                             "relative transition-all duration-300 rounded-xl w-10 h-10 flex items-center justify-center",
                                             taskCount > 0 
                                                 ? "text-amber-500 bg-amber-50 hover:bg-amber-100 shadow-sm" 
                                                 : "text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                                         )}
                                     >
                                         <Bell className={cn("w-5 h-5", taskCount > 0 && "animate-pulse")} />
                                         {taskCount > 0 && (
                                             <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white shadow-sm animate-bounce" />
                                         )}
                                     </PopoverTrigger>
                                     <PopoverContent className="w-80 p-0 rounded-2xl shadow-2xl border-slate-100 overflow-hidden bg-white z-[9999]" align="end">
                                         <div className="bg-slate-50/50 p-4 border-b border-slate-100">
                                             <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-400">알림 센터</h3>
                                         </div>
                                         <div className="p-8 text-center">
                                             <div className="size-12 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                                 <Bell size={20} className="text-slate-300" />
                                             </div>
                                             <span className="text-[9px] font-bold text-slate-400/60 leading-none">Last Sync: {format(new Date(), "MM.dd HH:mm")}</span>
                                             <p className="text-sm font-bold text-slate-900">새로운 알림이 없습니다</p>
                                             <p className="text-xs text-slate-400 mt-1">최근 24시간 동안 발생한 이벤트가 없습니다.</p>
                                         </div>
                                         <div className="bg-slate-50/50 p-3 border-t border-slate-100 text-center">
                                             <button 
                                                 onClick={() => router.push('/memo?tab=tasks')}
                                                 className="text-[10px] font-black text-indigo-600 hover:text-indigo-700 uppercase tracking-widest"
                                             >
                                                 모든 업무 확인하기
                                             </button>
                                         </div>
                                     </PopoverContent>
                                 </Popover>
                             </div>

                            {/* Messenger (MessageSquare) - Toggle Popover */}
                            <div className="relative">
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    onClick={() => {
                                        setShowMessenger(!showMessenger);
                                    }}
                                    className={cn(
                                        "relative text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl",
                                        showMessenger && "text-indigo-600 bg-indigo-50"
                                    )}
                                >
                                    <MessageSquare className="w-5 h-5" />
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[10px] font-black rounded-full border-2 border-white flex items-center justify-center shadow-sm">
                                            {unreadCount > 9 ? '9+' : unreadCount}
                                        </span>
                                    )}
                                </Button>
                                {showMessenger && <MessengerPopover onClose={() => setShowMessenger(false)} />}
                            </div>

                            <div className="w-px h-6 bg-slate-200 mx-1 hidden sm:block" />

                            {/* New Profile Popover */}
                            <ProfilePopover />
                        </div>
                    </div>
                </header>

                {/* Mobile Sidebar Overlay */}
                {isSidebarOpen && (
                    <div className="fixed inset-0 z-50 md:hidden">
                        <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsSidebarOpen(false)} />
                        <div className="absolute top-0 bottom-0 left-0 w-72 bg-white shadow-2xl animate-in slide-in-from-left duration-300">
                            <div className="p-5 border-b flex justify-between items-center bg-white">
                                <Link href="/main/" className="flex flex-col group" onClick={() => setIsSidebarOpen(false)}>
                                    <h2 className="text-sm font-black tracking-widest uppercase text-slate-900 group-hover:text-indigo-600 transition-colors leading-tight">JEONJU TOURIST HOTEL</h2>
                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Management System</p>
                                </Link>
                                <Button variant="ghost" size="icon" onClick={() => setIsSidebarOpen(false)} className="text-white hover:bg-white/10 rounded-xl">
                                    <X className="w-5 h-5" />
                                </Button>
                            </div>
                            <nav className="p-4 space-y-0.5 h-[calc(100vh-140px)] overflow-y-auto">
                                {filteredNavStructure.map(entry =>
                                    'group' in entry
                                        ? renderNavGroup(entry as NavGroup, () => setIsSidebarOpen(false))
                                        : renderNavItem(entry as NavItem, () => setIsSidebarOpen(false))
                                )}
                            </nav>
                            
                            {/* Mobile Sidebar Footer */}
                            <div className="p-6 border-t mt-auto">
                                <div className="flex flex-col gap-1">
                                    <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">System Status</p>
                                    <div className="flex items-center gap-1.5 overflow-hidden">
                                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                                        <span className="text-[10px] font-black text-indigo-400/80 tracking-tighter">
                                        V1.14.0
                                    </span>
                                    </div>
                                    <p className="text-[9px] font-bold text-slate-400/60 mt-1">Last Sync: {format(new Date(), "MM.dd HH:mm")}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}


                {/* Main Content Area */}
                <main className="flex-1 overflow-y-auto overflow-x-hidden p-6 lg:p-10 custom-scrollbar">
                    {children}
                </main>
            </div>

            {/* Floating Chat (global, all pages) */}
            <FloatingChat />
        </div>
    );
}
