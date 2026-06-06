"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import { useNotifications } from '@/lib/hooks/useNotifications';
import { db } from '@/lib/firebase/config';
import { collection, query, where, onSnapshot, orderBy, limit, getDocs } from 'firebase/firestore';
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
    Zap,
    ClipboardList,
    DollarSign,
    CalendarCheck,
    StickyNote,
    CloudSun,
    Cloud,
    CloudRain,
    Sun,
    Snowflake
} from 'lucide-react';
import { cn } from '@/lib/utils';
import MessengerPopover from "../dashboard/MessengerPopover";
import { ProfilePopover } from "../dashboard/ProfilePopover";
import FloatingChat from "../dashboard/FloatingChat";
import SyncStatusBadge from "../dashboard/SyncStatusBadge";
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
    const [headerWeather, setHeaderWeather] = useState<{ temp: number; code: number } | null>(null);
    const [activityLogs, setActivityLogs] = useState<{ id: string; type: string; label: string; sub: string; ts: any }[]>([]);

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

    // 날씨 (전주) - Open-Meteo, 10분마다 갱신
    useEffect(() => {
        const fetchWeather = () => {
            fetch("https://api.open-meteo.com/v1/forecast?latitude=35.8242&longitude=127.1480&current=temperature_2m,weathercode")
                .then(r => r.json())
                .then(d => setHeaderWeather({ temp: Math.round(d.current.temperature_2m), code: d.current.weathercode }))
                .catch(() => {});
        };
        fetchWeather();
        const t = setInterval(fetchWeather, 10 * 60 * 1000);
        return () => clearInterval(t);
    }, []);

    // 업무기록표 — stores(최근 매출입력) + memos + calendar_tasks
    useEffect(() => {
        if (!user) return;
        const STORE_KO: Record<string, string> = { hotel: "호텔", gukbap: "조식당", lounge6: "더 테라스", loungeb1: "벙커 라운지" };
        const logs: { id: string; type: string; label: string; sub: string; ts: any }[] = [];

        const q1 = query(collection(db, "stores"), orderBy("date", "desc"), limit(5));
        const q2 = query(collection(db, "memos"), orderBy("createdAt", "desc"), limit(4));
        const q3 = query(collection(db, "calendar_tasks"), orderBy("createdAt", "desc"), limit(4));

        const unsub1 = onSnapshot(q1, snap => {
            const storeLogs = snap.docs.map(d => {
                const data = d.data();
                const storeName = STORE_KO[data.storeId] || data.storeId;
                const dateStr = data.date?.toDate ? format(data.date.toDate(), "MM/dd") : "";
                return {
                    id: `s_${d.id}`,
                    type: "sales",
                    label: `매출 입력 — ${storeName}`,
                    sub: `${dateStr} ₩${(data.sales || 0).toLocaleString()}`,
                    ts: data.date,
                };
            });
            setActivityLogs(prev => {
                const others = prev.filter(l => !l.id.startsWith("s_"));
                return [...storeLogs, ...others].sort((a, b) => {
                    const ta = a.ts?.toDate?.()?.getTime() || 0;
                    const tb = b.ts?.toDate?.()?.getTime() || 0;
                    return tb - ta;
                }).slice(0, 20);
            });
        });
        const unsub2 = onSnapshot(q2, snap => {
            const memoLogs = snap.docs.map(d => {
                const data = d.data();
                return {
                    id: `m_${d.id}`,
                    type: "memo",
                    label: `메모 작성`,
                    sub: (data.content || "").slice(0, 30),
                    ts: data.createdAt,
                };
            });
            setActivityLogs(prev => {
                const others = prev.filter(l => !l.id.startsWith("m_"));
                return [...others, ...memoLogs].sort((a, b) => {
                    const ta = a.ts?.toDate?.()?.getTime() || 0;
                    const tb = b.ts?.toDate?.()?.getTime() || 0;
                    return tb - ta;
                }).slice(0, 20);
            });
        });
        const unsub3 = onSnapshot(q3, snap => {
            const taskLogs = snap.docs.map(d => {
                const data = d.data();
                return {
                    id: `t_${d.id}`,
                    type: "task",
                    label: `일정 등록`,
                    sub: (data.title || "").slice(0, 30),
                    ts: data.createdAt,
                };
            });
            setActivityLogs(prev => {
                const others = prev.filter(l => !l.id.startsWith("t_"));
                return [...others, ...taskLogs].sort((a, b) => {
                    const ta = a.ts?.toDate?.()?.getTime() || 0;
                    const tb = b.ts?.toDate?.()?.getTime() || 0;
                    return tb - ta;
                }).slice(0, 20);
            });
        });
        return () => { unsub1(); unsub2(); unsub3(); };
    }, [user]);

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
                          V1.18.23
                        </span>
                    </div>
                    <div className="text-right">
                        <span className="text-[9px] font-bold text-slate-400/60 leading-none">Last Sync: {format(new Date(), "MM.dd HH:mm")}</span>
                    </div>
                </div>
            </aside>


            <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
                {/* Header */}
                <header className="h-16 print:hidden bg-white/80 backdrop-blur-md border-b border-slate-100 flex items-center justify-between px-6 z-20 gap-4">
                    {/* LEFT — 뒤로가기 + 날짜/시간 */}
                    <div className="flex items-center gap-3 shrink-0">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="md:hidden"
                            onClick={() => setIsSidebarOpen(true)}
                        >
                            <Menu className="w-5 h-5" />
                        </Button>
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
                        <div className="hidden md:flex items-center gap-2">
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

                    {/* CENTER — 날씨 */}
                    <div className="flex-1 flex items-center justify-center">
                        {headerWeather ? (
                            <div className="flex items-center gap-2 px-4 py-1.5 bg-sky-50 rounded-2xl border border-sky-100">
                                <span className="text-base leading-none">
                                    {headerWeather.code === 0 ? "☀️" : headerWeather.code <= 2 ? "🌤️" : headerWeather.code <= 48 ? "☁️" : headerWeather.code <= 67 ? "🌧️" : headerWeather.code <= 77 ? "❄️" : "🌩️"}
                                </span>
                                <span className="text-sm font-black text-sky-700">{headerWeather.temp}°C</span>
                                <span className="text-[10px] font-bold text-sky-400 hidden sm:inline">전주</span>
                            </div>
                        ) : (
                            <div className="w-20 h-7 bg-sky-50 rounded-2xl animate-pulse" />
                        )}
                    </div>

                    {/* RIGHT — 동기화 배지 + 종(업무기록표) + 프로필 */}
                    <div className="flex items-center gap-1 sm:gap-3 shrink-0">
                        <SyncStatusBadge />
                        <div className="w-px h-6 bg-slate-200 mx-1 hidden md:block" />
                        {/* 업무기록표 Bell */}
                        <Popover>
                            <PopoverTrigger className={cn(
                                "relative transition-all duration-300 rounded-xl w-10 h-10 flex items-center justify-center",
                                activityLogs.length > 0
                                    ? "text-amber-500 bg-amber-50 hover:bg-amber-100 shadow-sm"
                                    : "text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                            )}>
                                <Bell className="w-5 h-5" />
                                {activityLogs.length > 0 && (
                                    <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white shadow-sm" />
                                )}
                            </PopoverTrigger>
                            <PopoverContent className="w-96 p-0 rounded-2xl shadow-2xl border-slate-100 overflow-hidden bg-white z-[9999]" align="end">
                                <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100 bg-slate-50/50">
                                    <ClipboardList size={14} className="text-indigo-600" />
                                    <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-700">업무 기록표</h3>
                                    <span className="ml-auto text-[9px] font-bold text-slate-400">최근 활동</span>
                                </div>
                                <div className="max-h-96 overflow-y-auto divide-y divide-slate-50">
                                    {activityLogs.length === 0 ? (
                                        <div className="p-8 text-center">
                                            <ClipboardList size={28} className="text-slate-200 mx-auto mb-3" />
                                            <p className="text-sm font-bold text-slate-400">기록된 활동이 없습니다</p>
                                            <p className="text-xs text-slate-300 mt-1">매출 입력·메모 작성·일정 등록 시 여기에 표시됩니다</p>
                                        </div>
                                    ) : activityLogs.map(log => {
                                        const iconMap: Record<string, React.ReactNode> = {
                                            sales: <DollarSign size={12} className="text-emerald-600" />,
                                            memo: <StickyNote size={12} className="text-indigo-500" />,
                                            task: <CalendarCheck size={12} className="text-amber-500" />,
                                        };
                                        const bgMap: Record<string, string> = {
                                            sales: "bg-emerald-50",
                                            memo: "bg-indigo-50",
                                            task: "bg-amber-50",
                                        };
                                        const tsDate = log.ts?.toDate?.();
                                        const timeStr = tsDate ? format(tsDate, "MM/dd HH:mm") : "";
                                        return (
                                            <div key={log.id} className="flex items-start gap-3 px-5 py-3 hover:bg-slate-50 transition-colors">
                                                <div className={cn("w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5", bgMap[log.type] || "bg-slate-50")}>
                                                    {iconMap[log.type] || <Bell size={12} className="text-slate-400" />}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-[11px] font-black text-slate-800">{log.label}</p>
                                                    <p className="text-[10px] text-slate-500 font-medium truncate mt-0.5">{log.sub}</p>
                                                </div>
                                                <span className="text-[9px] font-bold text-slate-300 shrink-0 mt-0.5 tabular-nums">{timeStr}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="bg-slate-50/50 p-3 border-t border-slate-100 text-center">
                                    <p className="text-[9px] font-bold text-slate-300">매출 입력 · 메모 · 일정 · 근무 기록이 자동 수집됩니다</p>
                                </div>
                            </PopoverContent>
                        </Popover>

                        <div className="w-px h-6 bg-slate-200 mx-1 hidden sm:block" />
                        <ProfilePopover />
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
                                        V1.18.23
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
