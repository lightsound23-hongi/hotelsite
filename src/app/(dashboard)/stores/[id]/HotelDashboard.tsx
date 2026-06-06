"use client";

import { useState, useEffect } from "react";
import { format, subDays, subMonths } from "date-fns";
import { ko } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
    TrendingUp, TrendingDown, CalendarDays, Building2, RefreshCw, AlertCircle, WifiOff,
    Sun, Cloud, CloudRain, CloudSnow, CloudFog, CloudLightning,
    Users, Wind, Droplets,
} from "lucide-react";
import {
    getPmsDateRangeSalesAccrual as getPmsDateRangeSales,
    getPmsMonthSalesAccrual as getPmsMonthSales,
    getPmsRoomAnalytics, subscribeSyncStatus,
    PmsMonthSummary, SyncStatus, PmsRoomAnalytics,
} from "@/lib/firebase/pmsService";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase/config";

const HOTEL_TARGET = 100_000_000;
const TOTAL_ROOMS = 60;
const JEONJU_LAT = 35.8242;
const JEONJU_LON = 127.1480;

interface Shift {
    id?: string;
    worker: string;
    date: string;
    startTime: string;
    endTime: string;
    memo?: string;
}

interface Weather {
    temp: number;
    code: number;
    humidity: number;
    windSpeed: number;
}

function fmtCompact(n: number): string {
    return n.toLocaleString("ko-KR");
}

function fmtWon(n: number): string {
    return `₩${n.toLocaleString("ko-KR")}`;
}

function weatherInfo(code: number) {
    if (code === 0) return { Icon: Sun, label: "맑음", color: "text-amber-500", bg: "bg-amber-50" };
    if (code <= 2) return { Icon: Sun, label: "대체로 맑음", color: "text-amber-400", bg: "bg-amber-50" };
    if (code === 3) return { Icon: Cloud, label: "흐림", color: "text-slate-400", bg: "bg-slate-100" };
    if (code >= 45 && code <= 48) return { Icon: CloudFog, label: "안개", color: "text-slate-400", bg: "bg-slate-100" };
    if (code >= 51 && code <= 65) return { Icon: CloudRain, label: "비", color: "text-blue-500", bg: "bg-blue-50" };
    if (code >= 71 && code <= 75) return { Icon: CloudSnow, label: "눈", color: "text-cyan-400", bg: "bg-cyan-50" };
    if (code >= 80 && code <= 82) return { Icon: CloudRain, label: "소나기", color: "text-blue-500", bg: "bg-blue-50" };
    if (code >= 95) return { Icon: CloudLightning, label: "천둥번개", color: "text-purple-500", bg: "bg-purple-50" };
    return { Icon: Cloud, label: "정보 없음", color: "text-slate-400", bg: "bg-slate-100" };
}

// ── Cards ─────────────────────────────────────────────────────────────────────

function WeatherCard({ weather, loading }: { weather: Weather | null; loading: boolean }) {
    if (loading) return (
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm h-full">
            <Skeleton className="h-3 w-20 rounded mb-3" />
            <Skeleton className="h-12 w-32 rounded mb-2" />
            <Skeleton className="h-3 w-24 rounded" />
        </div>
    );
    if (!weather) return (
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm h-full">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">오늘 날씨 · 전주</p>
            <div className="flex items-center gap-2 text-slate-300 py-2">
                <AlertCircle className="w-5 h-5" />
                <span className="text-xs font-bold">날씨 정보 없음</span>
            </div>
        </div>
    );
    const { Icon, label, color, bg } = weatherInfo(weather.code);
    return (
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm h-full">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">오늘 날씨 · 전주</p>
            <div className="flex items-center gap-3 mb-3">
                <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center shrink-0", bg)}>
                    <Icon className={cn("w-7 h-7", color)} />
                </div>
                <div>
                    <p className="text-2xl font-black text-slate-900 tabular-nums leading-none">{weather.temp.toFixed(1)}°</p>
                    <p className="text-[11px] font-bold text-slate-500 mt-1">{label}</p>
                </div>
            </div>
            <div className="flex items-center gap-3 pt-2 border-t border-slate-50">
                <div className="flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-blue-400" />
                    <span className="text-[10px] font-bold text-slate-500">{weather.humidity}%</span>
                </div>
                <div className="flex items-center gap-1">
                    <Wind className="w-3 h-3 text-slate-400" />
                    <span className="text-[10px] font-bold text-slate-500">{weather.windSpeed.toFixed(1)} m/s</span>
                </div>
            </div>
        </div>
    );
}

function WorkersCard({ shifts, loading }: { shifts: Shift[]; loading: boolean }) {
    if (loading) return (
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm h-full">
            <Skeleton className="h-3 w-20 rounded mb-3" />
            <Skeleton className="h-16 w-full rounded" />
        </div>
    );
    return (
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm h-full">
            <div className="flex items-center justify-between mb-2">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">오늘 근무자</p>
                <span className="text-[10px] font-black text-indigo-600 tabular-nums">{shifts.length}명</span>
            </div>
            {shifts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-4 text-slate-300">
                    <Users className="w-7 h-7 mb-1" />
                    <p className="text-[10px] font-bold">근무표 미등록</p>
                </div>
            ) : (
                <div className="space-y-1.5 max-h-[92px] overflow-y-auto pr-1">
                    {shifts.map((s, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                                <span className="font-black text-slate-700 truncate">{s.worker}</span>
                            </div>
                            <span className="text-[10px] font-bold text-slate-400 tabular-nums shrink-0">
                                {s.startTime}~{s.endTime}
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function OccupancyCard({ sold, totalRooms, loading }: { sold: number; totalRooms: number; loading: boolean }) {
    if (loading) return (
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm h-full">
            <Skeleton className="h-3 w-24 rounded mb-3" />
            <Skeleton className="h-10 w-full rounded" />
        </div>
    );
    const totalSafe = totalRooms > 0 ? totalRooms : TOTAL_ROOMS;
    const remaining = Math.max(0, totalSafe - sold);
    const occupancy = totalSafe > 0 ? Math.min(100, (sold / totalSafe) * 100) : 0;
    return (
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm h-full">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">오늘 객실 현황</p>
            <div className="flex items-baseline gap-1 mb-3">
                <span className="text-2xl font-black text-slate-900 tabular-nums leading-none">{sold}</span>
                <span className="text-xs font-bold text-slate-400">/ {totalSafe}실</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-2">
                <div
                    className={cn(
                        "h-full rounded-full transition-all duration-700",
                        occupancy >= 80 ? "bg-rose-500" : occupancy >= 50 ? "bg-amber-500" : occupancy > 0 ? "bg-emerald-500" : "bg-slate-200",
                    )}
                    style={{ width: `${occupancy}%` }}
                />
            </div>
            <div className="flex items-center justify-between text-[10px] font-bold">
                <span className="text-slate-400">점유율 <span className="text-slate-700 tabular-nums">{occupancy.toFixed(1)}%</span></span>
                <span className="text-emerald-600 tabular-nums">잔여 {remaining}실</span>
            </div>
        </div>
    );
}

function SalesCard({ sale, loading }: { sale: number; loading: boolean }) {
    if (loading) return (
        <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm h-full">
            <Skeleton className="h-4 w-24 rounded mb-4" />
            <Skeleton className="h-14 w-48 rounded" />
        </div>
    );
    return (
        <div className="relative bg-gradient-to-br from-emerald-950 via-stone-900 to-emerald-950 rounded-2xl p-6 shadow-xl h-full text-white flex flex-col justify-center overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" />
            <div className="absolute -bottom-12 -right-12 w-40 h-40 rounded-full bg-amber-400/10 blur-3xl" />
            <p className="text-[11px] font-black text-amber-300/90 uppercase tracking-[0.2em] mb-3">TODAY · 오늘 객실 매출</p>
            {sale > 0 ? (
                <p className="text-6xl font-black tabular-nums tracking-tight leading-none text-stone-50">₩{sale.toLocaleString("ko-KR")}</p>
            ) : (
                <>
                    <p className="text-6xl font-black text-stone-600 tracking-tight leading-none">—</p>
                    <p className="text-sm text-stone-400 font-bold mt-3">PMS 동기화 대기 중</p>
                </>
            )}
        </div>
    );
}

// 작은 이번달 목표 카드 (Row 1용)
function TargetCard({ targetPct, achieved, target, momChange, loading }: {
    targetPct: number; achieved: number; target: number; momChange: number | null; loading: boolean;
}) {
    if (loading) return (
        <div className="bg-slate-900 rounded-xl p-4 shadow-sm h-full">
            <Skeleton className="h-3 w-24 rounded mb-2 bg-slate-700" />
            <Skeleton className="h-6 w-20 rounded bg-slate-700" />
        </div>
    );
    return (
        <div className="bg-slate-900 rounded-xl p-4 shadow-sm h-full text-white flex flex-col">
            <div className="flex items-center justify-between mb-1">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">이번달 목표</p>
                {momChange !== null && (
                    <span className={cn(
                        "text-[10px] font-black flex items-center gap-0.5",
                        momChange >= 0 ? "text-emerald-400" : "text-rose-400",
                    )}>
                        {momChange >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        {momChange >= 0 ? "+" : ""}{momChange.toFixed(1)}%
                    </span>
                )}
            </div>
            <p className="text-2xl font-black tracking-tight leading-none mb-2">{targetPct.toFixed(1)}%</p>
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mb-1.5">
                <div className="h-full bg-indigo-500 rounded-full transition-all duration-700" style={{ width: `${targetPct}%` }} />
            </div>
            <p className="text-[9px] text-slate-400 font-bold tabular-nums">
                ₩{fmtCompact(achieved)} / ₩{fmtCompact(target)}
            </p>
        </div>
    );
}

// ── Main ─────────────────────────────────────────────────────────────────────

export default function HotelDashboard() {
    const [isClient, setIsClient] = useState(false);
    const [loading, setLoading] = useState(true);
    const [last30, setLast30] = useState<PmsMonthSummary[]>([]);
    const [thisMonth, setThisMonth] = useState<PmsMonthSummary[]>([]);
    const [lastMonth, setLastMonth] = useState<PmsMonthSummary[]>([]);
    const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
    const [syncExpanded, setSyncExpanded] = useState(false);
    const [weather, setWeather] = useState<Weather | null>(null);
    const [weatherLoading, setWeatherLoading] = useState(true);
    const [shifts, setShifts] = useState<Shift[]>([]);
    const [shiftsLoading, setShiftsLoading] = useState(true);
    const [roomAnalytics, setRoomAnalytics] = useState<PmsRoomAnalytics | null>(null);
    const [roomAnalyticsLoading, setRoomAnalyticsLoading] = useState(true);
    const [showAllRooms, setShowAllRooms] = useState(false);

    useEffect(() => { setIsClient(true); }, []);

    useEffect(() => {
        if (!isClient) return;
        const today = new Date();
        const todayStr = format(today, "yyyy-MM-dd");
        const thirtyAgo = format(subDays(today, 30), "yyyy-MM-dd");
        const thisMonthStr = format(today, "yyyy-MM");
        const lastMonthStr = format(subMonths(today, 1), "yyyy-MM");

        const unsub = subscribeSyncStatus((s) => setSyncStatus(s));

        Promise.all([
            getPmsDateRangeSales(thirtyAgo, todayStr),
            getPmsMonthSales(thisMonthStr),
            getPmsMonthSales(lastMonthStr),
        ]).then(([range, tm, lm]) => {
            setLast30(range);
            setThisMonth(tm);
            setLastMonth(lm);
            setLoading(false);
        });

        return () => unsub();
    }, [isClient]);

    useEffect(() => {
        if (!isClient) return;
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${JEONJU_LAT}&longitude=${JEONJU_LON}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&timezone=Asia/Seoul`;
        fetch(url)
            .then((res) => res.json())
            .then((data: any) => {
                if (data?.current) {
                    setWeather({
                        temp: data.current.temperature_2m,
                        code: data.current.weather_code,
                        humidity: data.current.relative_humidity_2m,
                        windSpeed: data.current.wind_speed_10m,
                    });
                }
            })
            .catch(() => {})
            .finally(() => setWeatherLoading(false));
    }, [isClient]);

    // 객실 분석 (1년치, lazy)
    useEffect(() => {
        if (!isClient) return;
        const today = new Date();
        const todayStr = format(today, "yyyy-MM-dd");
        const yearAgoStr = format(subDays(today, 365), "yyyy-MM-dd");
        getPmsRoomAnalytics(yearAgoStr, todayStr, todayStr)
            .then((data) => setRoomAnalytics(data))
            .catch(() => setRoomAnalytics({ rooms: [], typeStats: [] }))
            .finally(() => setRoomAnalyticsLoading(false));
    }, [isClient]);

    useEffect(() => {
        if (!isClient) return;
        const todayStr = format(new Date(), "yyyy-MM-dd");
        const q = query(
            collection(db, "schedules"),
            where("store", "==", "호텔 운영"),
            where("date", "==", todayStr),
        );
        getDocs(q)
            .then((snap) => {
                const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Shift));
                list.sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));
                setShifts(list);
            })
            .catch(() => setShifts([]))
            .finally(() => setShiftsLoading(false));
    }, [isClient]);

    const today = new Date();
    const todayStr = format(today, "yyyy-MM-dd");

    const todayData = last30.find((d) => d.date === todayStr);
    const todaySale = todayData?.summary?.totalRoomSales ?? 0;
    const todaySold = todayData?.recordCount ?? 0;

    const thisMonthTotal = thisMonth.reduce((s, d) => s + (d.summary?.totalRoomSales ?? 0), 0);

    const todayDayOfMonth = today.getDate();
    const lastMonthSameDayTotal = lastMonth
        .filter((d) => parseInt(d.date.split("-")[2], 10) <= todayDayOfMonth)
        .reduce((s, d) => s + (d.summary?.totalRoomSales ?? 0), 0);
    const momChange = lastMonthSameDayTotal > 0 ? ((thisMonthTotal - lastMonthSameDayTotal) / lastMonthSameDayTotal) * 100 : null;

    const chartData = last30.map((d) => ({
        date: d.date,
        totalSale: d.summary?.totalRoomSales ?? 0,
        label: format(new Date(d.date + "T12:00:00"), "M/d", { locale: ko }),
    }));

    const targetPct = Math.min(100, (thisMonthTotal / HOTEL_TARGET) * 100);

    // 객실타입별 잔여 현황과 일치하도록 PMS 데이터 기반 동적 총 객실수 계산
    // 객실타입별 잔여 현황과 일치하도록 동일 소스(typeStats)에서 sold/total 모두 계산
    const dynamicTotalRooms  = roomAnalytics?.typeStats.reduce((s, t) => s + t.totalRooms,    0) ?? 0;
    const dynamicSoldToday   = roomAnalytics?.typeStats.reduce((s, t) => s + t.occupiedToday, 0) ?? 0;
    const useAnalyticsCount  = !!roomAnalytics && roomAnalytics.typeStats.length > 0;
    const occupancySold      = useAnalyticsCount ? dynamicSoldToday  : todaySold;
    const occupancyTotal     = useAnalyticsCount ? dynamicTotalRooms : 0;

    const last7 = last30.slice(-7).reverse();
    const top5 = [...thisMonth].sort((a, b) => (b.summary?.totalRoomSales ?? 0) - (a.summary?.totalRoomSales ?? 0)).slice(0, 5);
    const top5Max = top5[0]?.summary?.totalRoomSales ?? 1;

    const syncStateColor: Record<string, string> = {
        success: "text-emerald-500",
        syncing: "text-indigo-500",
        error: "text-rose-500",
        login_required: "text-amber-500",
    };
    const syncStateLabel: Record<string, string> = {
        success: "동기화 완료",
        syncing: "동기화 중",
        error: "오류",
        login_required: "로그인 필요",
    };

    if (!isClient) {
        return <Skeleton className="h-[600px] w-full rounded-2xl" />;
    }

    return (
        <div className="space-y-6">
            {/* Row 1: Today snapshot — 총매출(좌측 2col 강조) | 객실현황 | 근무자 | 날씨 | 목표 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
                <div className="lg:col-span-2">
                    <SalesCard sale={todaySale} loading={loading} />
                </div>
                <OccupancyCard sold={occupancySold} totalRooms={occupancyTotal} loading={loading || roomAnalyticsLoading} />
                <WorkersCard shifts={shifts} loading={shiftsLoading} />
                <WeatherCard weather={weather} loading={weatherLoading} />
                <TargetCard targetPct={targetPct} achieved={thisMonthTotal} target={HOTEL_TARGET} momChange={momChange} loading={loading} />
            </div>

            {/* Row 2: 30일 트렌드 (전체 너비) */}
            <div>
                <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="flex items-center justify-between px-5 py-4 border-b border-slate-50">
                        <div className="flex items-center gap-2">
                            <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                            <h3 className="text-sm font-black text-slate-800">최근 30일 일별 총매출</h3>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
                            <span className="text-[10px] font-bold text-slate-400">
                                {format(subDays(today, 30), "M/d")} ~ {format(today, "M/d")}
                            </span>
                        </div>
                    </div>
                    <div className="p-4 h-[280px]">
                        {loading ? (
                            <Skeleton className="w-full h-full rounded-xl" />
                        ) : chartData.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-slate-300">
                                <WifiOff className="w-10 h-10 mb-2" />
                                <p className="text-xs font-bold">동기화된 데이터가 없습니다.</p>
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="dashGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#047857" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#047857" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 9, fontWeight: 600 }} interval={4} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 9, fontWeight: 600 }} tickFormatter={(v) => fmtCompact(v)} />
                                    <Tooltip contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 20px 25px -5px rgb(0 0 0 / 0.1)", fontSize: 11 }} formatter={(val) => [fmtWon(Number(val)), "총매출"]} />
                                    <Area type="monotone" dataKey="totalSale" stroke="#047857" strokeWidth={2.5} fillOpacity={1} fill="url(#dashGradient)" dot={false} activeDot={{ r: 4, fill: "#047857" }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>

            </div>

            {/* Row 3: Recent 7 days + Top 5 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-50">
                        <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                        <h3 className="text-sm font-black text-slate-800">최근 7일 매출</h3>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-100">
                                    <th className="py-2.5 px-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-wider">날짜</th>
                                    <th className="py-2.5 px-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">객실 매출</th>
                                    <th className="py-2.5 px-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">기타 매출</th>
                                    <th className="py-2.5 px-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">수납</th>
                                    <th className="py-2.5 px-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">미수</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    Array.from({ length: 5 }).map((_, i) => (
                                        <tr key={i} className="border-b border-slate-50">
                                            <td className="py-3 px-4"><Skeleton className="h-3 w-16 rounded" /></td>
                                            <td className="py-3 px-4"><Skeleton className="h-3 w-14 rounded ml-auto" /></td>
                                            <td className="py-3 px-4"><Skeleton className="h-3 w-14 rounded ml-auto" /></td>
                                            <td className="py-3 px-4"><Skeleton className="h-3 w-14 rounded ml-auto" /></td>
                                            <td className="py-3 px-4"><Skeleton className="h-3 w-14 rounded ml-auto" /></td>
                                        </tr>
                                    ))
                                ) : last7.length === 0 ? (
                                    <tr><td colSpan={5} className="py-8 text-center text-[10px] font-bold text-slate-300">데이터 없음</td></tr>
                                ) : (
                                    last7.map((d) => {
                                        const s = d.summary;
                                        const bal = s?.totalBalance ?? 0;
                                        return (
                                            <tr key={d.date} className="border-b border-slate-50 last:border-0 hover:bg-indigo-50/20 transition-colors">
                                                <td className="py-3 px-4 font-bold text-slate-700 whitespace-nowrap">
                                                    {format(new Date(d.date + "T12:00:00"), "M/d (EEE)", { locale: ko })}
                                                </td>
                                                <td className="py-3 px-4 text-right font-black text-slate-900 tabular-nums">₩{fmtCompact(s?.totalRoomSales ?? 0)}</td>
                                                <td className="py-3 px-4 text-right font-bold text-slate-600 tabular-nums">₩{fmtCompact(s?.totalOtherSales ?? 0)}</td>
                                                <td className="py-3 px-4 text-right font-bold text-emerald-600 tabular-nums">₩{fmtCompact(s?.totalPaid ?? 0)}</td>
                                                <td className={cn("py-3 px-4 text-right font-bold tabular-nums", bal > 0 ? "text-rose-500" : "text-slate-300")}>
                                                    {bal > 0 ? `₩${fmtCompact(bal)}` : "-"}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* 객실타입별 오늘 잔여 현황 (swap with TOP 5) */}
                <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-50">
                        <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                        <h3 className="text-sm font-black text-slate-800">객실타입별 오늘 잔여 현황</h3>
                        <span className="ml-auto text-[10px] font-bold text-slate-400" title="총 객실 수는 최근 90일 중 하루 최대 점유 기준 추정">최근 90일 최대 점유 기준</span>
                    </div>
                    <div className="p-5 space-y-4">
                        {roomAnalyticsLoading ? (
                            Array.from({ length: 4 }).map((_, i) => (
                                <Skeleton key={i} className="h-12 w-full rounded-lg" />
                            ))
                        ) : !roomAnalytics || roomAnalytics.typeStats.length === 0 ? (
                            <div className="flex flex-col items-center py-8 text-slate-300">
                                <Building2 className="w-8 h-8 mb-2" />
                                <p className="text-xs font-bold">데이터 없음</p>
                            </div>
                        ) : (
                            roomAnalytics.typeStats.map((t) => {
                                const remaining = Math.max(0, t.totalRooms - t.occupiedToday);
                                const occPct = t.totalRooms > 0 ? (t.occupiedToday / t.totalRooms) * 100 : 0;
                                return (
                                    <div key={t.roomType}>
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="text-xs font-black text-slate-700">{t.roomType}</span>
                                            <span className="text-xs font-bold text-slate-500 tabular-nums">
                                                <span className={cn(
                                                    "font-black",
                                                    occPct >= 80 ? "text-rose-500" : occPct >= 50 ? "text-amber-500" : "text-emerald-600",
                                                )}>{t.occupiedToday}</span>
                                                <span className="text-slate-300"> / </span>
                                                <span>{t.totalRooms}실</span>
                                            </span>
                                        </div>
                                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className={cn(
                                                    "h-full rounded-full transition-all duration-700",
                                                    occPct >= 80 ? "bg-rose-500" : occPct >= 50 ? "bg-amber-500" : occPct > 0 ? "bg-emerald-500" : "bg-slate-200",
                                                )}
                                                style={{ width: `${occPct}%` }}
                                            />
                                        </div>
                                        <div className="flex items-center justify-between mt-1">
                                            <span className="text-[10px] font-bold text-slate-400 tabular-nums">점유율 {occPct.toFixed(0)}%</span>
                                            {remaining > 0 ? (
                                                <Popover>
                                                    <PopoverTrigger className="text-[10px] font-bold text-emerald-600 tabular-nums hover:text-emerald-700 hover:underline cursor-pointer">
                                                        잔여 {remaining}실
                                                    </PopoverTrigger>
                                                    <PopoverContent
                                                        align="end"
                                                        className="w-auto min-w-[200px] max-w-[320px] p-3 bg-white border border-slate-200 shadow-xl"
                                                    >
                                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                                                            {t.roomType} 잔여 객실
                                                        </p>
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {t.rooms
                                                                .filter((r) => !r.occupiedToday)
                                                                .map((r) => (
                                                                    <span
                                                                        key={r.roomNo}
                                                                        className="px-2 py-1 bg-emerald-50 text-emerald-700 text-[11px] font-black rounded tabular-nums"
                                                                    >
                                                                        {r.roomNo}호
                                                                    </span>
                                                                ))}
                                                        </div>
                                                    </PopoverContent>
                                                </Popover>
                                            ) : (
                                                <span className="text-[10px] font-bold text-rose-500 tabular-nums">만실</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>

            {/* Row 4: 이번달 매출 TOP 5 + 객실 인기 순위 (여백 없이 붙임) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
                {/* 이번달 매출 TOP 5 */}
                <div className="bg-white rounded-xl lg:rounded-r-none border border-slate-100 lg:border-r-0 shadow-sm overflow-hidden">
                    <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-50">
                        <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                        <h3 className="text-sm font-black text-slate-800">이번달 매출 TOP 5</h3>
                    </div>
                    <div className="p-4 space-y-3">
                        {loading ? (
                            Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full rounded-lg" />)
                        ) : top5.length === 0 ? (
                            <div className="flex flex-col items-center py-8 text-slate-300">
                                <Building2 className="w-8 h-8 mb-2" />
                                <p className="text-xs font-bold">데이터 없음</p>
                            </div>
                        ) : (
                            top5.map((d, i) => {
                                const sale = d.summary?.totalRoomSales ?? 0;
                                const barPct = (sale / top5Max) * 100;
                                return (
                                    <div key={d.date} className="flex items-center gap-3">
                                        <span className="text-[10px] font-black text-slate-400 w-4 text-center">{i + 1}</span>
                                        <div className="flex-1">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="text-[10px] font-bold text-slate-700">
                                                    {format(new Date(d.date + "T12:00:00"), "M월 d일 (EEE)", { locale: ko })}
                                                </span>
                                                <span className="text-[10px] font-black text-indigo-600 tabular-nums">₩{fmtCompact(sale)}</span>
                                            </div>
                                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                <div className="h-full bg-indigo-500 rounded-full transition-all duration-500" style={{ width: `${barPct}%` }} />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* 객실 인기 순위 */}
                <div className="bg-white rounded-xl lg:rounded-l-none border border-slate-100 shadow-sm overflow-hidden">
                    <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-50">
                        <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                        <h3 className="text-sm font-black text-slate-800">객실 인기 순위</h3>
                        <span className="ml-auto text-[10px] font-bold text-slate-400">최근 1년</span>
                    </div>
                    <div className={cn(showAllRooms && "max-h-[420px] overflow-y-auto")}>
                        {roomAnalyticsLoading ? (
                            <div className="p-4 space-y-2">
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <Skeleton key={i} className="h-7 w-full rounded" />
                                ))}
                            </div>
                        ) : !roomAnalytics || roomAnalytics.rooms.length === 0 ? (
                            <div className="flex flex-col items-center py-8 text-slate-300">
                                <Building2 className="w-8 h-8 mb-2" />
                                <p className="text-xs font-bold">데이터 없음</p>
                            </div>
                        ) : (
                            <table className="w-full text-xs">
                                <thead className={cn("bg-slate-50", showAllRooms && "sticky top-0 z-10")}>
                                    <tr className="border-b border-slate-100">
                                        <th className="py-2.5 px-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-wider w-10">순위</th>
                                        <th className="py-2.5 px-2 text-left text-[10px] font-black text-slate-400 uppercase tracking-wider">객실</th>
                                        <th className="py-2.5 px-2 text-left text-[10px] font-black text-slate-400 uppercase tracking-wider">타입</th>
                                        <th className="py-2.5 px-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">점유일</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(() => {
                                        const maxDays = roomAnalytics.rooms[0]?.occupiedDays ?? 1;
                                        const visibleRooms = showAllRooms ? roomAnalytics.rooms : roomAnalytics.rooms.slice(0, 5);
                                        return visibleRooms.map((r, i) => {
                                            const pct = (r.occupiedDays / maxDays) * 100;
                                            const isPodium = i < 3;
                                            return (
                                                <tr key={r.roomNo} className="border-b border-slate-50 last:border-0 hover:bg-indigo-50/20 transition-colors">
                                                    <td className="py-2 px-4">
                                                        <span className={cn(
                                                            "inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-black tabular-nums",
                                                            isPodium
                                                                ? "bg-indigo-600 text-white"
                                                                : "bg-slate-100 text-slate-500",
                                                        )}>
                                                            {i + 1}
                                                        </span>
                                                    </td>
                                                    <td className="py-2 px-2 font-black text-indigo-600 tabular-nums">{r.roomNo}</td>
                                                    <td className="py-2 px-2 text-slate-600 text-[11px]">{r.roomType}</td>
                                                    <td className="py-2 px-4 text-right">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <div className="w-12 h-1 bg-slate-100 rounded-full overflow-hidden">
                                                                <div className="h-full bg-indigo-400 rounded-full" style={{ width: `${pct}%` }} />
                                                            </div>
                                                            <span className="font-bold text-slate-700 tabular-nums text-[11px] w-10 text-right">{r.occupiedDays}일</span>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        });
                                    })()}
                                </tbody>
                            </table>
                        )}
                    </div>
                    {!roomAnalyticsLoading && roomAnalytics && roomAnalytics.rooms.length > 5 && (
                        <button
                            onClick={() => setShowAllRooms((v) => !v)}
                            className="w-full py-2.5 border-t border-slate-100 text-[11px] font-black text-indigo-600 hover:bg-indigo-50 transition-colors"
                        >
                            {showAllRooms ? `접기` : `더보기 (전체 ${roomAnalytics.rooms.length}실)`}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
