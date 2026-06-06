"use client";

import { useState, useEffect, useRef } from "react";
import { format, subDays, startOfMonth, subMonths, parseISO } from "date-fns";
import { ko } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
    TrendingUp, TrendingDown, CalendarDays, Building2, AlertCircle, WifiOff,
    Sun, Cloud, CloudRain, CloudSnow, CloudFog, CloudLightning,
    Users, Wind, Droplets, ShoppingCart, XCircle, CreditCard, RefreshCw,
} from "lucide-react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { StoreData, StoreId } from "@/types";

const STORE_NAMES: Record<string, string> = {
    gukbap: "조식당",
    lounge6: "더 테라스",
    loungeb1: "벙커 라운지",
};

const STORE_TARGETS: Record<string, number> = {
    gukbap: 40_000_000,
    lounge6: 30_000_000,
    loungeb1: 30_000_000,
};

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

interface DailyRow {
    date: string;          // yyyy-MM-dd
    dateObj: Date;
    sales: number;
    orderCount: number;
    cancelCount: number;
    cancelAmount: number;
    cardAmount: number;
    checkAmount: number;
    cashAmount: number;
}

function fmtCompact(n: number): string {
    return n.toLocaleString("ko-KR");
}

function fmtWon(n: number): string {
    return `₩${n.toLocaleString("ko-KR")}`;
}

function parseStoreDate(d: any): Date | null {
    if (!d) return null;
    try {
        let parsed: Date;
        if (d?.toDate) parsed = d.toDate();
        else if (d instanceof Date) parsed = d;
        else parsed = new Date(d);
        return isNaN(parsed.getTime()) ? null : parsed;
    } catch {
        return null;
    }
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

// ── Cards ───────────────────────────────────────────────────────────────────

// v1.18.6: SemPlus 지연 특성상 "오늘" KPI는 신뢰도 낮아 "어제" 기준 + 전주 동요일 비교로 교체
function YesterdayCard({ yesterdaySales, weekAgoSales, hasYesterday, loading }: {
    yesterdaySales: number; weekAgoSales: number; hasYesterday: boolean; loading: boolean;
}) {
    if (loading) return (
        <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm h-full">
            <Skeleton className="h-4 w-24 rounded mb-4" />
            <Skeleton className="h-14 w-48 rounded" />
        </div>
    );
    const diff = yesterdaySales - weekAgoSales;
    const pct = weekAgoSales > 0 ? (diff / weekAgoSales) * 100 : null;
    return (
        <div className="relative bg-gradient-to-br from-emerald-950 via-stone-900 to-emerald-950 rounded-2xl p-6 shadow-xl h-full text-white flex flex-col justify-center overflow-hidden">
            {/* 골드 액센트 라인 (호텔 시그니처 디테일) */}
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" />
            <div className="absolute -bottom-12 -right-12 w-40 h-40 rounded-full bg-amber-400/10 blur-3xl" />
            <p className="text-[11px] font-black text-amber-300/90 uppercase tracking-[0.2em] mb-3">YESTERDAY · 어제 매출</p>
            {hasYesterday && yesterdaySales > 0 ? (
                <>
                    <p className="text-5xl font-black tabular-nums tracking-tight leading-none text-stone-50">₩{yesterdaySales.toLocaleString("ko-KR")}</p>
                    {pct !== null ? (
                        <p className={cn(
                            "text-sm font-bold mt-4 flex items-center gap-1.5",
                            pct >= 0 ? "text-amber-300" : "text-rose-300",
                        )}>
                            {pct >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                            전주 동요일 대비 {pct >= 0 ? "+" : ""}{pct.toFixed(1)}%
                            <span className="text-stone-400 font-normal">({diff >= 0 ? "+" : "-"}₩{Math.abs(diff).toLocaleString("ko-KR")})</span>
                        </p>
                    ) : (
                        <p className="text-sm text-stone-400 font-bold mt-4">전주 동요일 데이터 없음</p>
                    )}
                </>
            ) : (
                <>
                    <p className="text-5xl font-black text-stone-600 tracking-tight leading-none">—</p>
                    <p className="text-sm text-stone-400 font-bold mt-3">어제 매출 데이터 없음</p>
                </>
            )}
        </div>
    );
}

function AvgOrderCard({ avgPrice, orderCount, loading }: { avgPrice: number; orderCount: number; loading: boolean }) {
    if (loading) return (
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm h-full">
            <Skeleton className="h-3 w-20 rounded mb-3" />
            <Skeleton className="h-10 w-24 rounded" />
        </div>
    );
    return (
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm h-full flex flex-col">
            <div className="flex items-center justify-between mb-2">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">어제 객단가</p>
                <ShoppingCart className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="flex items-baseline gap-1 mt-auto">
                <span className="text-2xl font-black text-slate-900 tabular-nums leading-none">
                    {avgPrice > 0 ? `₩${avgPrice.toLocaleString("ko-KR")}` : "-"}
                </span>
            </div>
            <p className="text-[10px] font-bold text-slate-400 mt-2">
                {orderCount > 0 ? `주문 ${orderCount}건 평균` : "데이터 없음"}
            </p>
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

// ── v1.18.6: 매장별 특화 위젯 ──────────────────────────────────────────────

import { getPmsDateRangeSales } from "@/lib/firebase/pmsService";

const DOW_LABELS = ["일", "월", "화", "수", "목", "금", "토"];
// v1.18.8: 월요일부터 시작하는 표시 순서 (Date.getDay()의 0=일,1=월,...,6=토에서 재매핑)
const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];

// 더 테라스: 최근 30일 요일별 평균 매출
function Lounge6Insight({ rowsByDate, today }: { rowsByDate: Record<string, DailyRow>; today: Date }) {
    const buckets: Record<number, { sum: number; count: number }> = {
        0: { sum: 0, count: 0 }, 1: { sum: 0, count: 0 }, 2: { sum: 0, count: 0 },
        3: { sum: 0, count: 0 }, 4: { sum: 0, count: 0 }, 5: { sum: 0, count: 0 }, 6: { sum: 0, count: 0 },
    };
    for (let i = 1; i <= 30; i++) {
        const d = subDays(today, i);
        const ds = format(d, "yyyy-MM-dd");
        const row = rowsByDate[ds];
        const dow = d.getDay();
        if (row && row.sales > 0) {
            buckets[dow].sum += row.sales;
            buckets[dow].count += 1;
        }
    }
    // v1.18.8: 월~일 순서로 재배치
    const data = DOW_ORDER.map((dow) => ({
        label: DOW_LABELS[dow],
        avg: buckets[dow].count > 0 ? Math.round(buckets[dow].sum / buckets[dow].count) : 0,
        count: buckets[dow].count,
        dow,
    }));
    const max = Math.max(...data.map(d => d.avg), 1);
    return (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4">
                <div className="w-1 h-3.5 bg-amber-500 rounded-full" />
                <h3 className="text-sm font-black text-slate-800">최근 30일 요일별 평균 매출</h3>
                <span className="text-[10px] font-bold text-slate-400 ml-auto">피크 요일 판단 + 직원 배치 참고</span>
            </div>
            <div className="grid grid-cols-7 gap-2">
                {data.map((d, i) => (
                    <div key={i} className="flex flex-col items-center">
                        <div className="w-full h-32 bg-slate-50 rounded-lg flex items-end overflow-hidden">
                            <div
                                className={cn(
                                    "w-full transition-all duration-700",
                                    d.avg === max && max > 0 ? "bg-amber-500" : "bg-amber-300",
                                )}
                                style={{ height: `${(d.avg / max) * 100}%` }}
                            />
                        </div>
                        <p className={cn(
                            "text-xs font-black mt-2",
                            d.dow === 0 ? "text-rose-500" : d.dow === 6 ? "text-blue-500" : "text-slate-700",
                        )}>{d.label}</p>
                        <p className="text-[9px] font-bold text-slate-500 tabular-nums">
                            {d.avg > 0 ? `₩${(d.avg / 10000).toFixed(0)}만` : "-"}
                        </p>
                        <p className="text-[8px] font-bold text-slate-300">{d.count}일</p>
                    </div>
                ))}
            </div>
        </div>
    );
}

// v1.18.12: 시간대별 매출 패턴 위젯 (SemPlus `details.hourly` 활용, 확장 v1.5.9 이후 데이터)
// 영업시간대 피크 / 한산 시간 분석 → 직원 배치·해피아워·이벤트 의사결정용
function HourlyPatternInsight({ storeId, title, accentColor = "emerald" }: {
    storeId: string;
    title: string;
    accentColor?: "emerald" | "amber" | "rose";
}) {
    const [hourlyAmount, setHourlyAmount] = useState<number[]>(Array(24).fill(0));
    const [hourlyCount, setHourlyCount] = useState<number[]>(Array(24).fill(0));
    const [daysWithData, setDaysWithData] = useState(0);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // stores 컬렉션 date 필드는 string(셈플러스)/Timestamp(POS) 혼재 → where 쿼리 신뢰도 낮음
        // storeId만 필터링하고 날짜는 클라이언트에서 비교 (parseStoreDate 활용)
        const q = query(
            collection(db, "stores"),
            where("storeId", "==", storeId),
        );
        const sinceTs = subDays(new Date(), 30).getTime();
        getDocs(q)
            .then((snap) => {
                const totalAmt = Array(24).fill(0);
                const totalCnt = Array(24).fill(0);
                let daysWith = 0;
                snap.docs.forEach((doc) => {
                    const d: any = doc.data();
                    const dt = parseStoreDate(d.date);
                    if (!dt || dt.getTime() < sinceTs) return;
                    const h = d?.details?.hourly;
                    const hc = d?.details?.hourlyCount;
                    if (Array.isArray(h) && h.length === 24) {
                        let dayHasData = false;
                        for (let i = 0; i < 24; i++) {
                            totalAmt[i] += Number(h[i]) || 0;
                            if (Array.isArray(hc)) totalCnt[i] += Number(hc[i]) || 0;
                            if (h[i] > 0) dayHasData = true;
                        }
                        if (dayHasData) daysWith++;
                    }
                });
                setHourlyAmount(totalAmt);
                setHourlyCount(totalCnt);
                setDaysWithData(daysWith);
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, [storeId]);

    const max = Math.max(...hourlyAmount, 1);
    const totalAmt = hourlyAmount.reduce((a, b) => a + b, 0);
    const totalCnt = hourlyCount.reduce((a, b) => a + b, 0);
    const peakHour = hourlyAmount.indexOf(Math.max(...hourlyAmount));
    const hasData = totalAmt > 0;

    const accent = {
        emerald: { bar: "bg-emerald-700", peak: "bg-emerald-900", bullet: "bg-emerald-600", text: "text-emerald-700" },
        amber:   { bar: "bg-amber-500",   peak: "bg-amber-700",   bullet: "bg-amber-600",   text: "text-amber-700" },
        rose:    { bar: "bg-rose-500",    peak: "bg-rose-700",    bullet: "bg-rose-600",    text: "text-rose-700" },
    }[accentColor];

    return (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4 flex-wrap">
                <div className={cn("w-1 h-3.5 rounded-full", accent.bullet)} />
                <h3 className="text-sm font-black text-slate-800">{title}</h3>
                {hasData && (
                    <span className="text-[10px] font-bold text-slate-400 ml-auto">
                        피크: <span className={cn("font-black", accent.text)}>{String(peakHour).padStart(2, "0")}시</span>
                        {" · "}30일 거래 {totalCnt.toLocaleString("ko-KR")}건 · 매출 ₩{totalAmt.toLocaleString("ko-KR")}
                    </span>
                )}
                {!hasData && (
                    <span className="text-[10px] font-bold text-slate-400 ml-auto">SemPlus 시간대 데이터 (v1.5.9+)</span>
                )}
            </div>
            {loading ? (
                <Skeleton className="h-40 w-full rounded" />
            ) : !hasData ? (
                <div className="flex flex-col items-center justify-center py-10 text-slate-300">
                    <AlertCircle className="w-8 h-8 mb-2" />
                    <p className="text-xs font-bold mb-1">시간대별 데이터 아직 없음</p>
                    <p className="text-[10px] text-slate-400 text-center max-w-md">
                        확장프로그램 v1.5.9 이상에서 동기화한 데이터부터 시간대 정보가 저장됩니다.
                        매장관리 페이지의 <span className="font-black">POS 지금 동기화</span> 버튼을 한 번 누르신 후 다시 들어와 주십시오.
                    </p>
                </div>
            ) : (
                <div className="grid gap-0.5" style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}>
                    {hourlyAmount.map((v, i) => {
                        const isPeak = i === peakHour && v > 0;
                        const cnt = hourlyCount[i] || 0;
                        return (
                            <div key={i} className="flex flex-col items-center group">
                                <div className="w-full h-28 bg-slate-50 rounded-sm flex items-end overflow-hidden" title={`${i}시: ₩${v.toLocaleString("ko-KR")} (${cnt}건)`}>
                                    <div
                                        className={cn("w-full transition-all duration-500", isPeak ? accent.peak : accent.bar)}
                                        style={{ height: v > 0 ? `${Math.max(2, (v / max) * 100)}%` : "0" }}
                                    />
                                </div>
                                <p className={cn(
                                    "text-[9px] font-bold mt-1 tabular-nums",
                                    isPeak ? cn("font-black", accent.text) : "text-slate-400",
                                )}>
                                    {String(i).padStart(2, "0")}
                                </p>
                            </div>
                        );
                    })}
                </div>
            )}
            {hasData && (
                <p className="text-[10px] font-bold text-slate-400 mt-3 italic">
                    * 최근 30일 SemPlus 거래 시간대(HHMMSS) 누적 · {daysWithData}일치 데이터 · 취소 제외
                </p>
            )}
        </div>
    );
}

// 벙커 라운지: 자체 POS(pos_bunker_sales) paidAt → 시간대별 매출
// v1.18.14: 셈플러스 endpoint에 시간 필드 없어서 details.hourly 비어있음 →
// 벙커는 자체 POS에 시간 정보(paidAt Timestamp) 있으니 그걸 직접 활용
function Loungeb1Insight() {
    const [hourlyAmount, setHourlyAmount] = useState<number[]>(Array(24).fill(0));
    const [hourlyCount, setHourlyCount] = useState<number[]>(Array(24).fill(0));
    const [daysWithData, setDaysWithData] = useState(0);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const since = subDays(new Date(), 30);
        const q = query(
            collection(db, "pos_bunker_sales"),
            where("paidAt", ">=", since),
        );
        getDocs(q)
            .then((snap) => {
                const amt = Array(24).fill(0);
                const cnt = Array(24).fill(0);
                const seenDays = new Set<string>();
                snap.docs.forEach((doc) => {
                    const d: any = doc.data();
                    const paidAt: Date | undefined = d.paidAt?.toDate?.();
                    if (!paidAt || isNaN(paidAt.getTime())) return;
                    // 영업일 기준 — 새벽 3시 이전은 전날 영업
                    const businessHour = paidAt.getHours();
                    const amount = Number(d.finalAmount ?? d.totalAmount ?? 0);
                    amt[businessHour] += amount;
                    cnt[businessHour] += 1;
                    seenDays.add(format(paidAt, "yyyy-MM-dd"));
                });
                setHourlyAmount(amt);
                setHourlyCount(cnt);
                setDaysWithData(seenDays.size);
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    const max = Math.max(...hourlyAmount, 1);
    const totalAmt = hourlyAmount.reduce((a, b) => a + b, 0);
    const totalCnt = hourlyCount.reduce((a, b) => a + b, 0);
    const peakHour = hourlyAmount.indexOf(Math.max(...hourlyAmount));
    const hasData = totalAmt > 0;

    return (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4 flex-wrap">
                <div className="w-1 h-3.5 rounded-full bg-emerald-600" />
                <h3 className="text-sm font-black text-slate-800">시간대별 매출 패턴 (최근 30일)</h3>
                {hasData && (
                    <span className="text-[10px] font-bold text-slate-400 ml-auto">
                        피크: <span className="font-black text-emerald-700">{String(peakHour).padStart(2, "0")}시</span>
                        {" · "}30일 거래 {totalCnt.toLocaleString("ko-KR")}건 · 매출 ₩{totalAmt.toLocaleString("ko-KR")}
                    </span>
                )}
                {!hasData && (
                    <span className="text-[10px] font-bold text-slate-400 ml-auto">자체 POS (pos_bunker_sales) 기반</span>
                )}
            </div>
            {loading ? (
                <Skeleton className="h-40 w-full rounded" />
            ) : !hasData ? (
                <div className="flex flex-col items-center justify-center py-10 text-slate-300">
                    <AlertCircle className="w-8 h-8 mb-2" />
                    <p className="text-xs font-bold mb-1">최근 30일 자체 POS 거래 없음</p>
                </div>
            ) : (
                <>
                    <div className="grid gap-0.5" style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}>
                        {hourlyAmount.map((v, i) => {
                            const isPeak = i === peakHour && v > 0;
                            const cnt = hourlyCount[i] || 0;
                            return (
                                <div key={i} className="flex flex-col items-center group">
                                    <div className="w-full h-28 bg-slate-50 rounded-sm flex items-end overflow-hidden" title={`${i}시: ₩${v.toLocaleString("ko-KR")} (${cnt}건)`}>
                                        <div
                                            className={cn("w-full transition-all duration-500", isPeak ? "bg-emerald-900" : "bg-emerald-700")}
                                            style={{ height: v > 0 ? `${Math.max(2, (v / max) * 100)}%` : "0" }}
                                        />
                                    </div>
                                    <p className={cn(
                                        "text-[9px] font-bold mt-1 tabular-nums",
                                        isPeak ? "font-black text-emerald-700" : "text-slate-400",
                                    )}>
                                        {String(i).padStart(2, "0")}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 mt-3 italic">
                        * 자체 POS 결제 시각(paidAt) 기반 · 최근 30일 / {daysWithData}일치 데이터
                    </p>
                </>
            )}
        </div>
    );
}

function StoreInsight({ storeId, rowsByDate, today }: {
    storeId: StoreId; rowsByDate: Record<string, DailyRow>; today: Date;
}) {
    // v1.18.23: GukbapInsight 위젯 폐기 (보스 분부)
    if (storeId === "lounge6") return <Lounge6Insight rowsByDate={rowsByDate} today={today} />;
    if (storeId === "loungeb1") return <Loungeb1Insight />;
    return null;
}

// ── Main ────────────────────────────────────────────────────────────────────

interface StoreDashboardViewProps {
    storeId: StoreId;
    data: StoreData[];
}

export default function StoreDashboardView({ storeId, data }: StoreDashboardViewProps) {
    const [isClient, setIsClient] = useState(false);
    const [weather, setWeather] = useState<Weather | null>(null);
    const [weatherLoading, setWeatherLoading] = useState(true);
    const [shifts, setShifts] = useState<Shift[]>([]);
    const [shiftsLoading, setShiftsLoading] = useState(true);

    useEffect(() => { setIsClient(true); }, []);

    useEffect(() => {
        if (!isClient) return;
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${JEONJU_LAT}&longitude=${JEONJU_LON}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&timezone=Asia/Seoul`;
        fetch(url)
            .then((res) => res.json())
            .then((d: any) => {
                if (d?.current) {
                    setWeather({
                        temp: d.current.temperature_2m,
                        code: d.current.weather_code,
                        humidity: d.current.relative_humidity_2m,
                        windSpeed: d.current.wind_speed_10m,
                    });
                }
            })
            .catch(() => {})
            .finally(() => setWeatherLoading(false));
    }, [isClient]);

    useEffect(() => {
        if (!isClient) return;
        const todayStr = format(new Date(), "yyyy-MM-dd");
        const storeName = STORE_NAMES[storeId] ?? "";
        const q = query(
            collection(db, "schedules"),
            where("store", "==", storeName),
            where("date", "==", todayStr),
        );
        getDocs(q)
            .then((snap) => {
                const list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Shift));
                list.sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));
                setShifts(list);
            })
            .catch(() => setShifts([]))
            .finally(() => setShiftsLoading(false));
    }, [isClient, storeId]);

    // Normalize data into DailyRow keyed by date string
    const rows: DailyRow[] = data
        .map((d) => {
            const dt = parseStoreDate(d.date);
            if (!dt) return null;
            const details = (typeof d.details === "object" && d.details !== null) ? d.details : {};
            return {
                date: format(dt, "yyyy-MM-dd"),
                dateObj: dt,
                sales: d.sales ?? 0,
                orderCount: Number(details.orderCount ?? 0),
                cancelCount: Number(details.cancelCount ?? 0),
                cancelAmount: Number(details.cancelAmount ?? 0),
                cardAmount: Number(details.cardAmount ?? 0),
                checkAmount: Number(details.checkAmount ?? 0),
                cashAmount: Number(details.cashAmount ?? 0),
            } as DailyRow;
        })
        .filter((r): r is DailyRow => r !== null);

    // Dedup by date (keep last seen, since data may come unsorted)
    const rowsByDate: Record<string, DailyRow> = {};
    rows.forEach((r) => { rowsByDate[r.date] = r; });

    const today = new Date();
    const todayStr = format(today, "yyyy-MM-dd");

    // v1.18.6: 어제 기준 KPI (SemPlus 지연 대응)
    const yesterday = subDays(today, 1);
    const yesterdayStr = format(yesterday, "yyyy-MM-dd");
    const yesterdayRow = rowsByDate[yesterdayStr];
    const yesterdaySales = yesterdayRow?.sales ?? 0;
    const yesterdayOrders = yesterdayRow?.orderCount ?? 0;
    const hasYesterday = !!yesterdayRow;

    // 전주 동요일 (어제로부터 7일 전)
    const weekAgoStr = format(subDays(yesterday, 7), "yyyy-MM-dd");
    const weekAgoSales = rowsByDate[weekAgoStr]?.sales ?? 0;

    // 어제 객단가
    const avgPrice = yesterdayRow && yesterdayRow.orderCount > 0
        ? Math.round(yesterdayRow.sales / yesterdayRow.orderCount)
        : 0;

    // 최근 30일 trend
    const last30: { date: string; label: string; sales: number }[] = [];
    for (let i = 29; i >= 0; i--) {
        const d = subDays(today, i);
        const ds = format(d, "yyyy-MM-dd");
        last30.push({
            date: ds,
            label: format(d, "M/d", { locale: ko }),
            sales: rowsByDate[ds]?.sales ?? 0,
        });
    }

    // 최근 7일 테이블 (오늘부터 역순)
    const last7: DailyRow[] = [];
    for (let i = 0; i < 7; i++) {
        const d = subDays(today, i);
        const ds = format(d, "yyyy-MM-dd");
        const row = rowsByDate[ds];
        if (row) last7.push(row);
        else last7.push({
            date: ds, dateObj: d, sales: 0, orderCount: 0, cancelCount: 0, cancelAmount: 0,
            cardAmount: 0, checkAmount: 0, cashAmount: 0,
        });
    }

    // 이번달
    const thisMonthStart = startOfMonth(today);
    const thisMonthStartStr = format(thisMonthStart, "yyyy-MM-dd");
    const thisMonthRows = rows.filter((r) => r.date >= thisMonthStartStr && r.date <= todayStr);
    const thisMonthTotal = thisMonthRows.reduce((s, r) => s + r.sales, 0);

    // 전월 동기간
    const lastMonthStart = startOfMonth(subMonths(today, 1));
    const lastMonthSameDay = new Date(lastMonthStart);
    lastMonthSameDay.setDate(today.getDate());
    const lastMonthStartStr = format(lastMonthStart, "yyyy-MM-dd");
    const lastMonthEndStr = format(lastMonthSameDay, "yyyy-MM-dd");
    const lastMonthTotal = rows
        .filter((r) => r.date >= lastMonthStartStr && r.date <= lastMonthEndStr)
        .reduce((s, r) => s + r.sales, 0);
    const momChange = lastMonthTotal > 0 ? ((thisMonthTotal - lastMonthTotal) / lastMonthTotal) * 100 : null;

    const target = STORE_TARGETS[storeId] ?? 30_000_000;
    const targetPct = Math.min(100, (thisMonthTotal / target) * 100);

    // TOP 5 일자
    const top5 = [...thisMonthRows].sort((a, b) => b.sales - a.sales).slice(0, 5);
    const top5Max = top5[0]?.sales ?? 1;

    // 결제수단 합계 (오늘 + 누적 옵션) — 오늘 기준
    // 결제수단 합계는 어제 기준으로 (SemPlus 지연 대응)
    const hasPaymentBreakdown = !!yesterdayRow && (yesterdayRow.cardAmount + yesterdayRow.checkAmount + yesterdayRow.cashAmount) > 0;

    if (!isClient) {
        return <Skeleton className="h-[600px] w-full rounded-2xl" />;
    }

    const loading = false;

    return (
        <div className="space-y-6">
            {/* Row 1: Today snapshot */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
                <div className="lg:col-span-2">
                    <YesterdayCard yesterdaySales={yesterdaySales} weekAgoSales={weekAgoSales} hasYesterday={hasYesterday} loading={loading} />
                </div>
                <AvgOrderCard avgPrice={avgPrice} orderCount={yesterdayOrders} loading={loading} />
                <WorkersCard shifts={shifts} loading={shiftsLoading} />
                <WeatherCard weather={weather} loading={weatherLoading} />
                <TargetCard targetPct={targetPct} achieved={thisMonthTotal} target={target} momChange={momChange} loading={loading} />
            </div>

            {/* Row 2 (v1.18.7: 상단으로 이동): 매장별 특화 위젯 */}
            <StoreInsight storeId={storeId} rowsByDate={rowsByDate} today={today} />

            {/* Row 3: 30일 트렌드 */}
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-50">
                    <div className="flex items-center gap-2">
                        <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                        <h3 className="text-sm font-black text-slate-800">최근 30일 일별 매출</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-[10px] font-bold text-slate-400">
                            {format(subDays(today, 29), "M/d")} ~ {format(today, "M/d")}
                        </span>
                    </div>
                </div>
                <div className="p-4 h-[280px]">
                    {last30.every((d) => d.sales === 0) ? (
                        <div className="flex flex-col items-center justify-center h-full text-slate-300">
                            <WifiOff className="w-10 h-10 mb-2" />
                            <p className="text-xs font-bold">최근 30일 매출 데이터가 없습니다.</p>
                        </div>
                    ) : (
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={last30} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="storeDashGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#047857" stopOpacity={0.25} />
                                        <stop offset="95%" stopColor="#047857" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 9, fontWeight: 600 }} interval={4} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 9, fontWeight: 600 }} tickFormatter={(v) => fmtCompact(v)} />
                                <Tooltip contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 20px 25px -5px rgb(0 0 0 / 0.1)", fontSize: 11 }} formatter={(val) => [fmtWon(Number(val)), "매출"]} />
                                <Area type="monotone" dataKey="sales" stroke="#047857" strokeWidth={2.5} fillOpacity={1} fill="url(#storeDashGradient)" dot={false} activeDot={{ r: 4, fill: "#047857" }} />
                            </AreaChart>
                        </ResponsiveContainer>
                    )}
                </div>
            </div>

            {/* Row 3: 최근 7일 + TOP 5 */}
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
                                    <th className="py-2.5 px-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">매출</th>
                                    <th className="py-2.5 px-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">주문</th>
                                    <th className="py-2.5 px-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">취소건</th>
                                    <th className="py-2.5 px-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-wider">취소액</th>
                                </tr>
                            </thead>
                            <tbody>
                                {last7.length === 0 ? (
                                    <tr><td colSpan={5} className="py-8 text-center text-[10px] font-bold text-slate-300">데이터 없음</td></tr>
                                ) : (
                                    last7.map((d) => (
                                        <tr key={d.date} className="border-b border-slate-50 last:border-0 hover:bg-indigo-50/20 transition-colors">
                                            <td className="py-3 px-4 font-bold text-slate-700 whitespace-nowrap">
                                                {format(new Date(d.date + "T12:00:00"), "M/d (EEE)", { locale: ko })}
                                            </td>
                                            <td className="py-3 px-4 text-right font-black text-slate-900 tabular-nums">
                                                {d.sales > 0 ? `₩${fmtCompact(d.sales)}` : <span className="text-slate-300">-</span>}
                                            </td>
                                            <td className="py-3 px-4 text-right font-bold text-emerald-600 tabular-nums">
                                                {d.orderCount > 0 ? `${d.orderCount}건` : <span className="text-slate-300">-</span>}
                                            </td>
                                            <td className="py-3 px-4 text-right font-bold text-slate-500 tabular-nums">
                                                {d.cancelCount > 0 ? `${d.cancelCount}건` : <span className="text-slate-300">-</span>}
                                            </td>
                                            <td className="py-3 px-4 text-right font-bold text-rose-500 tabular-nums">
                                                {d.cancelAmount > 0 ? `-${fmtCompact(d.cancelAmount)}` : <span className="text-slate-300">-</span>}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-50">
                        <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                        <h3 className="text-sm font-black text-slate-800">이번달 매출 TOP 5 일자</h3>
                        <span className="ml-auto text-[10px] font-bold text-slate-400">
                            {format(thisMonthStart, "M월", { locale: ko })}
                        </span>
                    </div>
                    <div className="p-4 space-y-3">
                        {top5.length === 0 ? (
                            <div className="flex flex-col items-center py-8 text-slate-300">
                                <Building2 className="w-8 h-8 mb-2" />
                                <p className="text-xs font-bold">데이터 없음</p>
                            </div>
                        ) : (
                            top5.map((d, i) => {
                                const barPct = (d.sales / top5Max) * 100;
                                return (
                                    <div key={d.date} className="flex items-center gap-3">
                                        <span className={cn(
                                            "inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-black tabular-nums shrink-0",
                                            i < 3 ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500",
                                        )}>{i + 1}</span>
                                        <div className="flex-1">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="text-[10px] font-bold text-slate-700">
                                                    {format(new Date(d.date + "T12:00:00"), "M월 d일 (EEE)", { locale: ko })}
                                                </span>
                                                <span className="text-[10px] font-black text-indigo-600 tabular-nums">₩{fmtCompact(d.sales)}</span>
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
            </div>

            {/* Row 5 (옵션): 결제수단 breakdown (어제 기준) */}
            {hasPaymentBreakdown && yesterdayRow && (
                <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-50">
                        <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                        <h3 className="text-sm font-black text-slate-800">어제 결제수단</h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5">
                        {[
                            { label: "카드", value: yesterdayRow.cardAmount, color: "text-indigo-600", bg: "bg-indigo-50" },
                            { label: "현금", value: yesterdayRow.cashAmount, color: "text-emerald-600", bg: "bg-emerald-50" },
                            { label: "수표", value: yesterdayRow.checkAmount, color: "text-amber-600", bg: "bg-amber-50" },
                        ].map((p) => (
                            <div key={p.label} className={cn("rounded-xl p-4 flex items-center gap-3", p.bg)}>
                                <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shrink-0">
                                    <CreditCard className={cn("w-5 h-5", p.color)} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{p.label}</p>
                                    <p className={cn("text-base font-black tabular-nums mt-0.5", p.color)}>
                                        {p.value > 0 ? fmtWon(p.value) : "-"}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
