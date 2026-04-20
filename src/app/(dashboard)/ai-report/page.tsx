"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import {
    AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
    RadarChart, Radar, PolarGrid, PolarAngleAxis,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import {
    TrendingUp, TrendingDown, Target, DollarSign, Zap, Printer,
    Building2, Utensils, Coffee, Moon, AlertCircle, CheckCircle2,
    BarChart3, Star, ArrowUpRight, ArrowDownRight, RefreshCw, Loader2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/firebase/config";
import { collection, query, orderBy, onSnapshot, Timestamp } from "firebase/firestore";
import {
    format, subDays, startOfMonth, endOfMonth, isSameDay,
    eachDayOfInterval, startOfDay, endOfDay, subMonths,
    differenceInDays
} from "date-fns";
import { cn } from "@/lib/utils";
import Link from "next/link";

// ─── Constants ────────────────────────────────────────────────────────────────
const STORES = [
    { id: "hotel",    name: "호텔 운영",   color: "#4f46e5", icon: Building2, bg: "bg-indigo-50" },
    { id: "gukbap",   name: "조식당",      color: "#f43f5e", icon: Utensils,  bg: "bg-rose-50" },
    { id: "lounge6",  name: "더 테라스",   color: "#f59e0b", icon: Coffee,    bg: "bg-amber-50" },
    { id: "loungeb1", name: "벙커 라운지", color: "#10b981", icon: Moon,      bg: "bg-emerald-50" },
];
const GOAL_MONTHLY = 200_000_000;
const fmt = (n: number) => `₩${(n / 10000).toLocaleString()}만`;
const fmtB = (n: number) => n >= 100_000_000 ? `${(n / 100_000_000).toFixed(2)}억` : `${(n / 10_000).toLocaleString()}만`;

// ─── Fake embedded data (same seed as dashboard) ─────────────────────────────
function buildEmbedded() {
    const STAFF = ["김아란", "이영희", "박지민", "최현우", "정다은"];
    const today = new Date();
    const rows: any[] = [];
    for (let monthOffset = 0; monthOffset <= 2; monthOffset++) {
        const base = subMonths(today, monthOffset);
        const daysInM = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
        for (let day = 1; day <= daysInM; day++) {
            const date = new Date(base.getFullYear(), base.getMonth(), day);
            if (date > today) continue;
            const getSales = (b: number, seed: number) =>
                b + Math.floor(((Math.sin(day + seed + monthOffset * 10) + 1) / 2) * 500_000);
            STORES.forEach((s, si) => {
                rows.push({ storeId: s.id, sales: getSales(1_200_000 + si * 200_000, si + 1), date });
            });
        }
    }
    return rows;
}

type Period = "week" | "month" | "last_month";

// ─── AI insight engine ────────────────────────────────────────────────────────
function generateInsights(filtered: any[], prev: any[], period: Period) {
    const total = filtered.reduce((s, d) => s + d.sales, 0);
    const prevTotal = prev.reduce((s, d) => s + d.sales, 0);
    const change = prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : 0;
    const days = [...new Set(filtered.map((d) => format(d.date, "yyyy-MM-dd")))].length || 1;
    const avgDay = total / days;

    const storePerf = STORES.map((s) => ({
        ...s,
        total: filtered.filter((d) => d.storeId === s.id).reduce((a, b) => a + b.sales, 0),
        prev: prev.filter((d) => d.storeId === s.id).reduce((a, b) => a + b.sales, 0),
    })).map((s) => ({ ...s, change: s.prev > 0 ? ((s.total - s.prev) / s.prev) * 100 : 0 }));

    const top = storePerf.reduce((a, b) => (a.total > b.total ? a : b));
    const worst = storePerf.reduce((a, b) => (a.change < b.change ? a : b));
    const best = storePerf.reduce((a, b) => (a.change > b.change ? a : b));
    const goal = period === "week" ? GOAL_MONTHLY / 4 : GOAL_MONTHLY;
    const goalRate = (total / goal) * 100;

    const insights: Array<{ level: "good" | "warn" | "info"; title: string; body: string }> = [];

    if (change > 5)
        insights.push({ level: "good", title: "매출 상승세 감지", body: `${period === "week" ? "이번 주" : period === "month" ? "이번 달" : "지난 달"}은 전 기간 대비 ${change.toFixed(1)}% 성장했습니다. 특히 ${top.name}이(가) 전체 매출의 ${total > 0 ? ((top.total / total) * 100).toFixed(0) : 0}%를 차지하며 핵심 동력 역할을 했습니다.` });
    else if (change < -5)
        insights.push({ level: "warn", title: "매출 하락 주의", body: `전 기간 대비 ${Math.abs(change).toFixed(1)}% 감소했습니다. 원인 분석 후 마케팅 캠페인 강화 및 비용 구조 재검토가 권장됩니다.` });
    else
        insights.push({ level: "info", title: "안정적 운영 유지", body: `전 기간 대비 ${change >= 0 ? "+" : ""}${change.toFixed(1)}%로 안정적입니다. 지속적인 서비스 품질 유지가 핵심입니다.` });

    if (best.change > 15)
        insights.push({ level: "good", title: `${best.name} 성장 주목`, body: `${best.name}이(가) 전 기간 대비 ${best.change.toFixed(0)}% 성장했습니다. 해당 지점의 성공 요인(프로모션, 서비스 개선 등)을 다른 지점에 전파하는 것을 추천합니다.` });

    if (worst.change < -10)
        insights.push({ level: "warn", title: `${worst.name} 집중 점검 필요`, body: `${worst.name}은(는) 전 기간 대비 ${Math.abs(worst.change).toFixed(0)}% 감소했습니다. 담당자 미팅 및 고객 리뷰 모니터링, 메뉴/서비스 개선 검토를 권고합니다.` });

    if (goalRate >= 100)
        insights.push({ level: "good", title: "목표 달성 완료!", body: `기간 목표(${fmtB(goal)})를 ${goalRate.toFixed(1)}% 달성했습니다. 우수한 팀 운영의 결과입니다.` });
    else if (goalRate < 60)
        insights.push({ level: "warn", title: "목표 달성률 저조", body: `현재 달성률 ${goalRate.toFixed(1)}%. 남은 기간 내 회복을 위해 특별 프로모션 및 단체 패키지 판매 강화가 시급합니다.` });
    else
        insights.push({ level: "info", title: `목표 달성 진행 중 (${goalRate.toFixed(1)}%)`, body: `일 평균 ${fmt(avgDay)} 유지 시 기간 목표에 근접할 수 있습니다. 안정적인 운영을 지속하세요.` });

    const weekdaySales: Record<number, number[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    filtered.forEach((d) => weekdaySales[d.date.getDay()].push(d.sales));
    const weekdayAvg = Object.entries(weekdaySales).map(([k, v]) => ({
        dow: parseInt(k),
        avg: v.length > 0 ? v.reduce((a, b) => a + b, 0) / v.length : 0,
    }));
    const peakDow = weekdayAvg.reduce((a, b) => (a.avg > b.avg ? a : b));
    const DOW_KR = ["일", "월", "화", "수", "목", "금", "토"];
    if (peakDow.avg > 0)
        insights.push({ level: "info", title: `피크 요일: ${DOW_KR[peakDow.dow]}요일`, body: `${DOW_KR[peakDow.dow]}요일 평균 매출이 ${fmt(peakDow.avg)}으로 가장 높습니다. 해당 요일 인력 배치 최적화 및 집중 마케팅을 권장합니다.` });

    return { total, prevTotal, change, avgDay, storePerf, goalRate, insights, goal };
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AIReportPage() {
    const [posSales, setPosSales] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [period, setPeriod] = useState<Period>("month");
    const printRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const q = query(collection(db, "pos_bunker_sales"), orderBy("paidAt", "desc"));
        const unsub = onSnapshot(q, (snap) => {
            setPosSales(snap.docs.map((doc) => {
                const d = doc.data();
                return { storeId: "loungeb1", sales: d.totalAmount, date: d.paidAt?.toDate() || new Date() };
            }));
            setLoading(false);
        });
        return () => unsub();
    }, []);

    const allData = useMemo(() => {
        const embedded = buildEmbedded().filter((d) => d.storeId !== "loungeb1");
        return [...embedded, ...posSales];
    }, [posSales]);

    const { filtered, prev, periodLabel, prevLabel } = useMemo(() => {
        const today = new Date();
        let start: Date, end: Date, pStart: Date, pEnd: Date, lbl: string, pLbl: string;
        if (period === "week") {
            start = startOfDay(subDays(today, 6)); end = endOfDay(today);
            pStart = startOfDay(subDays(today, 13)); pEnd = endOfDay(subDays(today, 7));
            lbl = "이번 주 (7일)"; pLbl = "지난 주";
        } else if (period === "month") {
            start = startOfMonth(today); end = endOfDay(today);
            pStart = startOfMonth(subMonths(today, 1)); pEnd = endOfMonth(subMonths(today, 1));
            lbl = format(today, "yyyy년 M월"); pLbl = format(subMonths(today, 1), "M월");
        } else {
            const lm = subMonths(today, 1);
            start = startOfMonth(lm); end = endOfMonth(lm);
            pStart = startOfMonth(subMonths(today, 2)); pEnd = endOfMonth(subMonths(today, 2));
            lbl = format(lm, "yyyy년 M월"); pLbl = format(subMonths(today, 2), "M월");
        }
        return {
            filtered: allData.filter((d) => d.date >= start && d.date <= end),
            prev: allData.filter((d) => d.date >= pStart && d.date <= pEnd),
            periodLabel: lbl, prevLabel: pLbl,
        };
    }, [allData, period]);

    const analysis = useMemo(() => generateInsights(filtered, prev, period), [filtered, prev, period]);

    // Chart data
    const trendData = useMemo(() => {
        const today = new Date();
        let start: Date, end: Date;
        if (period === "week") { start = subDays(today, 6); end = today; }
        else if (period === "month") { start = startOfMonth(today); end = today; }
        else { const lm = subMonths(today, 1); start = startOfMonth(lm); end = endOfMonth(lm); }
        return eachDayOfInterval({ start, end }).map((day) => ({
            date: format(day, "M/d"),
            total: filtered.filter((d) => isSameDay(d.date, day)).reduce((s, d) => s + d.sales, 0),
            ...Object.fromEntries(STORES.map((s) => [
                s.id,
                filtered.filter((d) => isSameDay(d.date, day) && d.storeId === s.id).reduce((sum, d) => sum + d.sales, 0)
            ])),
        }));
    }, [filtered, period]);

    const pieData = STORES.map((s) => ({
        name: s.name,
        value: filtered.filter((d) => d.storeId === s.id).reduce((sum, d) => sum + d.sales, 0),
        color: s.color,
    }));

    const radarData = STORES.map((s) => {
        const storeFiltered = filtered.filter((d) => d.storeId === s.id);
        const storePrev = prev.filter((d) => d.storeId === s.id);
        return {
            name: s.name,
            이번기간: Math.round(storeFiltered.reduce((a, b) => a + b.sales, 0) / 10000),
            이전기간: Math.round(storePrev.reduce((a, b) => a + b.sales, 0) / 10000),
        };
    });

    const handlePrint = () => window.print();

    if (loading) return (
        <div className="flex h-64 items-center justify-center">
            <Loader2 className="animate-spin text-indigo-600" size={32} />
        </div>
    );

    return (
        <>
            {/* Print: hide screen UI, show print report */}
            <style>{`
                @media print {
                    @page { size: A4 portrait; margin: 0; }
                    html, body { margin: 0; padding: 0; }
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    #ai-report-root  { display: none !important; }
                    #ai-print-report { display: block !important; padding: 14mm 16mm 10mm 16mm; box-sizing: border-box; width: 100%; min-height: 297mm; max-height: 297mm; overflow: hidden; margin: 0 auto; }
                    html, body { overflow: hidden !important; margin: 0 !important; padding: 0 !important; scrollbar-width: none !important; }
                    ::-webkit-scrollbar { display: none !important; width: 0 !important; }
                    * { scrollbar-width: none !important; }
                }
            `}</style>

            <div ref={printRef} id="ai-report-root" className="min-h-screen bg-slate-50/50 p-6 space-y-6">
                {/* ── Header ── */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 no-print">
                    <div>
                        <div className="flex items-center gap-3 mb-1">
                            <div className="p-2 bg-indigo-600 rounded-xl">
                                <Zap size={16} className="text-white" />
                            </div>
                            <h1 className="text-xl font-black text-slate-900 tracking-tight">AI 경영 분석 리포트</h1>
                            <span className="text-[10px] font-black text-white px-2 py-0.5 bg-indigo-500 rounded-full">AI</span>
                        </div>
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                            전주관광호텔 통합 매출 분석 · {periodLabel}
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        {/* Period selector */}
                        <div className="flex bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                            {(["week", "month", "last_month"] as Period[]).map((p) => (
                                <button
                                    key={p}
                                    onClick={() => setPeriod(p)}
                                    className={cn(
                                        "px-4 py-2 text-[11px] font-black transition-all",
                                        period === p ? "bg-indigo-600 text-white" : "text-slate-500 hover:bg-slate-50"
                                    )}
                                >
                                    {p === "week" ? "이번 주" : p === "month" ? "이번 달" : "지난 달"}
                                </button>
                            ))}
                        </div>
                        <Button onClick={handlePrint} className="bg-slate-900 hover:bg-slate-800 text-white rounded-xl gap-2 text-xs font-black">
                            <Printer size={14} /> A4 출력
                        </Button>
                    </div>
                </div>

                {/* ── Print Header (print only) ── */}
                <div className="hidden print:block mb-6">
                    <h1 className="text-2xl font-black text-slate-900">전주관광호텔 AI 경영 분석 리포트</h1>
                    <p className="text-sm text-slate-600 mt-1">{periodLabel} · 출력일: {format(new Date(), "yyyy년 M월 d일")}</p>
                    <hr className="mt-3" />
                </div>

                {/* ── Section 1: KPI 요약 ── */}
                <section>
                    <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-2">
                        <BarChart3 size={12} className="text-indigo-500" /> 핵심 성과 지표 (KPI)
                    </h2>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        {[
                            {
                                label: "총 매출", value: fmtB(analysis.total),
                                sub: `전기 ${fmtB(analysis.prevTotal)}`, icon: DollarSign,
                                trend: analysis.change, color: "text-indigo-600 bg-indigo-50"
                            },
                            {
                                label: "전기 대비", value: `${analysis.change >= 0 ? "+" : ""}${analysis.change.toFixed(1)}%`,
                                sub: `기준: ${prevLabel}`, icon: analysis.change >= 0 ? TrendingUp : TrendingDown,
                                trend: analysis.change, color: analysis.change >= 0 ? "text-emerald-600 bg-emerald-50" : "text-rose-600 bg-rose-50"
                            },
                            {
                                label: "목표 달성률", value: `${analysis.goalRate.toFixed(1)}%`,
                                sub: `목표: ${fmtB(analysis.goal)}`, icon: Target,
                                trend: analysis.goalRate - 100, color: "text-amber-600 bg-amber-50"
                            },
                            {
                                label: "일 평균 매출", value: fmt(analysis.avgDay),
                                sub: "전 지점 합산", icon: Zap,
                                trend: analysis.change, color: "text-slate-700 bg-slate-100"
                            },
                        ].map((kpi, i) => (
                            <Card key={i} className="border-none shadow-sm bg-white">
                                <div className="p-5">
                                    <div className="flex justify-between items-start mb-3">
                                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">{kpi.label}</p>
                                        <div className={cn("p-2 rounded-xl", kpi.color)}>
                                            <kpi.icon size={14} />
                                        </div>
                                    </div>
                                    <p className="text-2xl font-black text-slate-900 tracking-tight">{kpi.value}</p>
                                    <div className="flex items-center justify-between mt-3">
                                        <span className="text-[10px] text-slate-400">{kpi.sub}</span>
                                        <span className={cn(
                                            "text-[10px] font-black flex items-center gap-0.5 px-1.5 py-0.5 rounded-md",
                                            kpi.trend >= 0 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-500"
                                        )}>
                                            {kpi.trend >= 0 ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
                                            {Math.abs(kpi.trend).toFixed(1)}%
                                        </span>
                                    </div>
                                </div>
                            </Card>
                        ))}
                    </div>
                </section>

                {/* ── Section 2: 트렌드 + 파이차트 ── */}
                <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <Card className="lg:col-span-2 border-none shadow-sm bg-white">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                <TrendingUp size={12} className="text-indigo-500" /> 일별 매출 트렌드
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="h-[260px] chart-260">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={trendData}>
                                        <defs>
                                            <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.15} />
                                                <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                        <XAxis dataKey="date" fontSize={10} tick={{ fill: "#94a3b8", fontWeight: 700 }} axisLine={false} tickLine={false} />
                                        <YAxis tickFormatter={(v) => `${v / 10000}만`} fontSize={10} tick={{ fill: "#94a3b8", fontWeight: 700 }} axisLine={false} tickLine={false} />
                                        <Tooltip
                                            contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}
                                            formatter={(v: any) => [fmt(v), "총 매출"]}
                                        />
                                        <Area type="monotone" dataKey="total" stroke="#4f46e5" strokeWidth={3} fill="url(#grad)" activeDot={{ r: 5 }} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-none shadow-sm bg-white">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                <Target size={12} className="text-indigo-500" /> 지점별 점유율
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="h-[180px] chart-180">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={pieData} innerRadius={55} outerRadius={75} paddingAngle={4} dataKey="value">
                                            {pieData.map((e, i) => <Cell key={i} fill={e.color} />)}
                                        </Pie>
                                        <Tooltip formatter={(v: any) => [fmt(v), "매출"]} contentStyle={{ borderRadius: "10px", border: "none" }} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="grid grid-cols-2 gap-2 mt-2">
                                {pieData.map((p) => (
                                    <div key={p.name} className="flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                                        <span className="text-[9px] font-bold text-slate-500 truncate">{p.name}</span>
                                        <span className="text-[9px] font-black text-slate-700 ml-auto shrink-0">
                                            {analysis.total > 0 ? ((p.value / analysis.total) * 100).toFixed(0) : 0}%
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </section>

                {/* ── Section 3: 지점별 상세 ── */}
                <section className="print-break">
                    <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-2">
                        <Building2 size={12} className="text-indigo-500" /> 지점별 상세 성과 분석
                    </h2>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Bar chart: store comparison */}
                        <Card className="border-none shadow-sm bg-white">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-[10px] font-black uppercase tracking-widest text-slate-400">지점별 매출 비교 (이번 기간 vs 이전 기간)</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="h-[220px] chart-220">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={analysis.storePerf.map((s) => ({ name: s.name, 이번기간: Math.round(s.total / 10000), 이전기간: Math.round(s.prev / 10000) }))}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis dataKey="name" fontSize={9} tick={{ fill: "#94a3b8", fontWeight: 700 }} axisLine={false} tickLine={false} />
                                            <YAxis tickFormatter={(v) => `${v}만`} fontSize={9} tick={{ fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                                            <Tooltip contentStyle={{ borderRadius: "10px", border: "none" }} formatter={(v: any) => [`${v}만원`, ""]} />
                                            <Legend wrapperStyle={{ fontSize: "10px" }} />
                                            <Bar dataKey="이번기간" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                                            <Bar dataKey="이전기간" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Radar chart */}
                        <Card className="border-none shadow-sm bg-white print-hide">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-[10px] font-black uppercase tracking-widest text-slate-400">지점 균형 레이더 차트 (단위: 만원)</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="h-[220px] chart-220">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <RadarChart data={radarData}>
                                            <PolarGrid stroke="#f1f5f9" />
                                            <PolarAngleAxis dataKey="name" tick={{ fontSize: 9, fill: "#94a3b8", fontWeight: 700 }} />
                                            <Radar name="이번기간" dataKey="이번기간" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.2} />
                                            <Radar name="이전기간" dataKey="이전기간" stroke="#cbd5e1" fill="#cbd5e1" fillOpacity={0.1} />
                                            <Legend wrapperStyle={{ fontSize: "10px" }} />
                                            <Tooltip contentStyle={{ borderRadius: "10px", border: "none" }} />
                                        </RadarChart>
                                    </ResponsiveContainer>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Store detail table */}
                    <Card className="border-none shadow-sm bg-white mt-4 print-hide">
                        <CardContent className="p-0">
                            <table className="w-full text-xs">
                                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-tight">
                                    <tr>
                                        <th className="px-5 py-3 text-left">지점명</th>
                                        <th className="px-5 py-3 text-right">이번 기간</th>
                                        <th className="px-5 py-3 text-right">이전 기간</th>
                                        <th className="px-5 py-3 text-right">증감</th>
                                        <th className="px-5 py-3 text-center">점유율</th>
                                        <th className="px-5 py-3 text-left">상태</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {analysis.storePerf.map((s) => {
                                        const share = analysis.total > 0 ? (s.total / analysis.total) * 100 : 0;
                                        return (
                                            <tr key={s.id} className="hover:bg-slate-50">
                                                <td className="px-5 py-3 font-black text-slate-900 flex items-center gap-2">
                                                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                                                    {s.name}
                                                </td>
                                                <td className="px-5 py-3 text-right font-black text-indigo-600">{fmt(s.total)}</td>
                                                <td className="px-5 py-3 text-right text-slate-400">{fmt(s.prev)}</td>
                                                <td className={cn("px-5 py-3 text-right font-black", s.change >= 0 ? "text-emerald-600" : "text-rose-500")}>
                                                    {s.change >= 0 ? "+" : ""}{s.change.toFixed(1)}%
                                                </td>
                                                <td className="px-5 py-3">
                                                    <div className="flex items-center gap-2 justify-center">
                                                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                            <div className="h-full rounded-full" style={{ width: `${share}%`, backgroundColor: s.color }} />
                                                        </div>
                                                        <span className="text-[10px] font-bold text-slate-400 w-8">{share.toFixed(0)}%</span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3">
                                                    <span className={cn("px-2 py-0.5 rounded-full text-[9px] font-black uppercase",
                                                        s.change >= 5 ? "bg-emerald-50 text-emerald-600" :
                                                        s.change <= -10 ? "bg-rose-50 text-rose-500" : "bg-amber-50 text-amber-600"
                                                    )}>
                                                        {s.change >= 5 ? "성장" : s.change <= -10 ? "주의" : "보통"}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                </section>

                {/* ── Section 4: 목표 달성 현황 ── */}
                <section>
                    <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-2">
                        <Target size={12} className="text-indigo-500" /> 목표 달성 현황
                    </h2>
                    <Card className="border-none shadow-sm bg-white">
                        <CardContent className="p-6">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                <div>
                                    <div className="flex justify-between items-end mb-2">
                                        <span className="text-xs font-black text-slate-700">전체 목표 달성률</span>
                                        <span className={cn("text-xl font-black", analysis.goalRate >= 100 ? "text-emerald-600" : analysis.goalRate >= 60 ? "text-amber-600" : "text-rose-500")}>
                                            {analysis.goalRate.toFixed(1)}%
                                        </span>
                                    </div>
                                    <div className="h-4 bg-slate-100 rounded-full overflow-hidden mb-3">
                                        <div
                                            className={cn("h-full rounded-full transition-all", analysis.goalRate >= 100 ? "bg-emerald-500" : analysis.goalRate >= 60 ? "bg-amber-500" : "bg-rose-500")}
                                            style={{ width: `${Math.min(analysis.goalRate, 100)}%` }}
                                        />
                                    </div>
                                    <div className="flex justify-between text-[10px] text-slate-400 font-bold">
                                        <span>달성: {fmtB(analysis.total)}</span>
                                        <span>목표: {fmtB(analysis.goal)}</span>
                                    </div>
                                </div>
                                <div className="space-y-3 print-hide">
                                    {analysis.storePerf.map((s) => {
                                        const storeGoal = analysis.goal / STORES.length;
                                        const rate = Math.min((s.total / storeGoal) * 100, 100);
                                        return (
                                            <div key={s.id}>
                                                <div className="flex justify-between items-center mb-1">
                                                    <span className="text-[10px] font-black text-slate-700">{s.name}</span>
                                                    <span className="text-[10px] font-black text-slate-500">{rate.toFixed(0)}%</span>
                                                </div>
                                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                                    <div className="h-full rounded-full" style={{ width: `${rate}%`, backgroundColor: s.color }} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </section>

                {/* ── Section 5: AI 인사이트 ── */}
                <section className="print-break">
                    <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-2">
                        <Zap size={12} className="text-indigo-500" /> AI 분석 인사이트 & 경영 제언
                    </h2>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" id="insights-grid">
                        {analysis.insights.map((ins, i) => (
                            <Card key={i} className={cn("border-none shadow-sm",
                                ins.level === "good" ? "bg-emerald-50 border-l-4 border-l-emerald-400" :
                                ins.level === "warn" ? "bg-rose-50 border-l-4 border-l-rose-400" :
                                "bg-indigo-50 border-l-4 border-l-indigo-300"
                            )}>
                                <CardContent className="p-5">
                                    <div className="flex items-start gap-3">
                                        <div className={cn("p-1.5 rounded-lg shrink-0",
                                            ins.level === "good" ? "bg-emerald-100" :
                                            ins.level === "warn" ? "bg-rose-100" : "bg-indigo-100"
                                        )}>
                                            {ins.level === "good" ? <CheckCircle2 size={14} className="text-emerald-600" /> :
                                             ins.level === "warn" ? <AlertCircle size={14} className="text-rose-500" /> :
                                             <Star size={14} className="text-indigo-500" />}
                                        </div>
                                        <div>
                                            <p className={cn("text-xs font-black mb-1",
                                                ins.level === "good" ? "text-emerald-800" :
                                                ins.level === "warn" ? "text-rose-800" : "text-indigo-800"
                                            )}>{ins.title}</p>
                                            <p className="text-[11px] text-slate-700 leading-relaxed">{ins.body}</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </section>

                {/* ── Web Footer ── */}
                <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
                    <p className="text-[9px] text-slate-400 font-bold">
                        본 리포트는 HARMONY 경영 시스템이 자동 생성한 AI 분석 보고서입니다. · 생성: {format(new Date(), "yyyy년 M월 d일 HH:mm")}
                    </p>
                    <div className="no-print">
                        <Link href="/main/">
                            <Button variant="ghost" className="text-xs text-slate-400 hover:text-indigo-600">← 대시보드로</Button>
                        </Link>
                    </div>
                </div>
            </div>

            {/* ════════════════════════════════════════════════
                A4 PRINT-ONLY REPORT  (hidden on screen)
                ════════════════════════════════════════════════ */}
            <div id="ai-print-report" style={{ display: "none", fontFamily: "'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif", color: "#1e293b", fontSize: "11px", lineHeight: "1.5" }}>

                {/* ── 보고서 헤더 ── */}
                <div style={{ borderBottom: "3px solid #1e3a8a", paddingBottom: "10px", marginBottom: "12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        {/* 좌: 보고서 제목 */}
                        <div>
                            <div style={{ fontSize: "24px", fontWeight: "900", color: "#1e3a8a", letterSpacing: "-0.02em" }}>
                                AI 경영 분석 보고서
                            </div>
                            <div style={{ fontSize: "11px", color: "#475569", marginTop: "5px" }}>
                                분석 기간: <strong>{periodLabel}</strong> &nbsp;|&nbsp; 기준일: {format(new Date(), "yyyy년 M월 d일")}
                            </div>
                        </div>
                        {/* 우: 브랜드 + 증감 */}
                        <div style={{ textAlign: "right" }}>
                            <div style={{ fontSize: "10px", fontWeight: "800", color: "#1e3a8a", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                                JEONJU TOURIST HOTEL
                            </div>
                            <div style={{ fontSize: "9px", color: "#64748b", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "8px" }}>
                                HARMONY GROUP · v1.14.0
                            </div>
                            <div style={{ fontSize: "26px", fontWeight: "900", color: analysis.change >= 0 ? "#059669" : "#dc2626", lineHeight: "1" }}>
                                {analysis.change >= 0 ? "▲" : "▼"} {Math.abs(analysis.change).toFixed(1)}%
                            </div>
                            <div style={{ fontSize: "9px", color: "#94a3b8", marginTop: "3px" }}>전기 대비 매출 증감</div>
                        </div>
                    </div>
                </div>

                {/* ── 1. 핵심 성과 지표 ── */}
                <div style={{ marginBottom: "13px" }}>
                    <div style={{ fontSize: "10px", fontWeight: "800", color: "#4f46e5", borderLeft: "4px solid #4f46e5", paddingLeft: "8px", marginBottom: "10px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                        1. 핵심 성과 지표 (KPI)
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px" }}>
                        {[
                            { label: "기간 총 매출", value: fmtB(analysis.total), sub: `전기 ${fmtB(analysis.prevTotal)}`, accent: "#4f46e5" },
                            { label: "전기 대비", value: `${analysis.change >= 0 ? "+" : ""}${analysis.change.toFixed(1)}%`, sub: `기준: ${prevLabel}`, accent: analysis.change >= 0 ? "#059669" : "#dc2626" },
                            { label: "목표 달성률", value: `${analysis.goalRate.toFixed(1)}%`, sub: `목표: ${fmtB(analysis.goal)}`, accent: "#d97706" },
                            { label: "일 평균 매출", value: fmt(analysis.avgDay), sub: "전 지점 합산", accent: "#0f172a" },
                        ].map((k, i) => (
                            <div key={i} style={{ border: "1px solid #e2e8f0", borderTop: `3px solid ${k.accent}`, borderRadius: "6px", padding: "12px 10px", backgroundColor: "#fafafa" }}>
                                <div style={{ fontSize: "9px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", marginBottom: "6px" }}>{k.label}</div>
                                <div style={{ fontSize: "19px", fontWeight: "900", color: "#0f172a" }}>{k.value}</div>
                                <div style={{ fontSize: "9px", color: "#94a3b8", marginTop: "4px" }}>{k.sub}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ── 2. 지점별 성과 ── */}
                <div style={{ marginBottom: "13px" }}>
                    <div style={{ fontSize: "10px", fontWeight: "800", color: "#4f46e5", borderLeft: "4px solid #4f46e5", paddingLeft: "8px", marginBottom: "10px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                        2. 지점별 성과 현황
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
                        <thead>
                            <tr style={{ backgroundColor: "#f1f5f9" }}>
                                {["지점명", "기간 매출", "전기 매출", "증감률", "점유율 (그래프)", "평가"].map(h => (
                                    <th key={h} style={{ padding: "7px 10px", textAlign: h === "점유율 (그래프)" ? "left" : "center", fontSize: "9px", fontWeight: "800", color: "#475569", borderBottom: "2px solid #cbd5e1", textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {analysis.storePerf.map((s, i) => {
                                const share = analysis.total > 0 ? (s.total / analysis.total) * 100 : 0;
                                return (
                                    <tr key={s.id} style={{ borderBottom: "1px solid #f1f5f9", backgroundColor: i % 2 === 0 ? "#ffffff" : "#fafafa" }}>
                                        <td style={{ padding: "8px 10px", fontWeight: "800" }}>
                                            <span style={{ display: "inline-block", width: "8px", height: "8px", borderRadius: "50%", backgroundColor: s.color, marginRight: "6px" }} />
                                            {s.name}
                                        </td>
                                        <td style={{ padding: "8px 10px", textAlign: "center", fontWeight: "900", color: "#4f46e5" }}>{fmt(s.total)}</td>
                                        <td style={{ padding: "8px 10px", textAlign: "center", color: "#64748b" }}>{fmt(s.prev)}</td>
                                        <td style={{ padding: "8px 10px", textAlign: "center", fontWeight: "900", color: s.change >= 0 ? "#059669" : "#dc2626" }}>
                                            {s.change >= 0 ? "▲" : "▼"} {Math.abs(s.change).toFixed(1)}%
                                        </td>
                                        <td style={{ padding: "8px 10px" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                                <div style={{ flex: 1, height: "10px", backgroundColor: "#f1f5f9", borderRadius: "3px", overflow: "hidden" }}>
                                                    <div style={{ width: `${share}%`, height: "100%", backgroundColor: s.color, borderRadius: "3px" }} />
                                                </div>
                                                <span style={{ fontSize: "9px", fontWeight: "700", minWidth: "28px" }}>{share.toFixed(0)}%</span>
                                            </div>
                                        </td>
                                        <td style={{ padding: "8px 10px", textAlign: "center" }}>
                                            <span style={{ padding: "2px 7px", borderRadius: "4px", fontSize: "9px", fontWeight: "800",
                                                backgroundColor: s.change >= 5 ? "#d1fae5" : s.change <= -10 ? "#fee2e2" : "#fef3c7",
                                                color: s.change >= 5 ? "#065f46" : s.change <= -10 ? "#991b1b" : "#92400e"
                                            }}>
                                                {s.change >= 5 ? "성장" : s.change <= -10 ? "주의" : "보통"}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* ── 3. 목표 달성 현황 ── */}
                <div style={{ marginBottom: "13px" }}>
                    <div style={{ fontSize: "10px", fontWeight: "800", color: "#4f46e5", borderLeft: "4px solid #4f46e5", paddingLeft: "8px", marginBottom: "10px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                        3. 목표 달성 현황
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "16px", alignItems: "center", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "14px 16px", backgroundColor: "#fafafa" }}>
                        <div>
                            <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "4px" }}>기간 목표</div>
                            <div style={{ fontSize: "22px", fontWeight: "900", color: "#0f172a" }}>{fmtB(analysis.goal)}</div>
                            <div style={{ fontSize: "11px", color: "#64748b", marginTop: "8px" }}>달성 금액</div>
                            <div style={{ fontSize: "22px", fontWeight: "900", color: "#4f46e5" }}>{fmtB(analysis.total)}</div>
                        </div>
                        <div>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                                <span style={{ fontSize: "11px", fontWeight: "700" }}>달성률</span>
                                <span style={{ fontSize: "18px", fontWeight: "900", color: analysis.goalRate >= 100 ? "#059669" : analysis.goalRate >= 60 ? "#d97706" : "#dc2626" }}>
                                    {analysis.goalRate.toFixed(1)}%
                                </span>
                            </div>
                            <div style={{ height: "18px", backgroundColor: "#e2e8f0", borderRadius: "5px", overflow: "hidden", marginBottom: "8px" }}>
                                <div style={{ width: `${Math.min(analysis.goalRate, 100)}%`, height: "100%", borderRadius: "5px",
                                    background: analysis.goalRate >= 100 ? "#059669" : analysis.goalRate >= 60 ? "#d97706" : "#dc2626"
                                }} />
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px", marginTop: "8px" }}>
                                {[{ label: "달성", val: fmtB(analysis.total), c: "#4f46e5" }, { label: "부족", val: fmtB(Math.max(0, analysis.goal - analysis.total)), c: "#dc2626" }, { label: "달성률", val: `${analysis.goalRate.toFixed(1)}%`, c: "#d97706" }].map(r => (
                                    <div key={r.label} style={{ textAlign: "center", border: "1px solid #e2e8f0", borderRadius: "5px", padding: "6px" }}>
                                        <div style={{ fontSize: "8px", color: "#94a3b8", textTransform: "uppercase" }}>{r.label}</div>
                                        <div style={{ fontSize: "13px", fontWeight: "900", color: r.c }}>{r.val}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── 4. AI 분석 인사이트 & 경영 제언 ── */}
                <div style={{ marginBottom: "14px" }}>
                    <div style={{ fontSize: "10px", fontWeight: "800", color: "#4f46e5", borderLeft: "4px solid #4f46e5", paddingLeft: "8px", marginBottom: "10px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                        4. AI 분석 인사이트 &amp; 경영 제언
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                        {analysis.insights.map((ins, i) => {
                            const colors = ins.level === "good"
                                ? { bg: "#f0fdf4", border: "#86efac", icon: "✅", label: "#166534", title: "#14532d" }
                                : ins.level === "warn"
                                ? { bg: "#fff1f2", border: "#fca5a5", icon: "⚠️", label: "#991b1b", title: "#7f1d1d" }
                                : { bg: "#eef2ff", border: "#a5b4fc", icon: "💡", label: "#3730a3", title: "#1e1b4b" };
                            return (
                                <div key={i} style={{ backgroundColor: colors.bg, border: `1px solid ${colors.border}`, borderRadius: "6px", padding: "10px 12px" }}>
                                    <div style={{ fontSize: "10px", fontWeight: "800", color: colors.title, marginBottom: "5px", display: "flex", gap: "5px", alignItems: "center" }}>
                                        <span>{colors.icon}</span> {ins.title}
                                    </div>
                                    <div style={{ fontSize: "10px", color: "#374151", lineHeight: "1.6" }}>{ins.body}</div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* ── 5. 종합 코멘트 & 결재란 ── */}
                <div style={{ marginBottom: "20px" }}>
                    <div style={{ fontSize: "10px", fontWeight: "800", color: "#4f46e5", borderLeft: "4px solid #4f46e5", paddingLeft: "8px", marginBottom: "12px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                        5. 종합 경영 코멘트
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "14px" }}>
                        {/* 주요 성과 요약 */}
                        <div style={{ border: "1px solid #e2e8f0", borderRadius: "6px", padding: "12px 14px" }}>
                            <div style={{ fontSize: "9px", fontWeight: "800", color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "8px", borderBottom: "1px solid #f1f5f9", paddingBottom: "5px" }}>
                                ✦ 이번 기간 주요 성과
                            </div>
                            <ul style={{ margin: 0, paddingLeft: "14px", fontSize: "10px", color: "#374151", lineHeight: "1.9" }}>
                                <li>총 매출 <strong>{fmtB(analysis.total)}</strong> 달성 (일 평균 {fmt(analysis.avgDay)})</li>
                                <li>목표 달성률 <strong style={{ color: analysis.goalRate >= 100 ? "#059669" : "#dc2626" }}>{analysis.goalRate.toFixed(1)}%</strong> — 잔여 목표 {fmtB(Math.max(0, analysis.goal - analysis.total))}</li>
                                <li>최고 매출 지점: <strong>{analysis.storePerf.reduce((a, b) => a.total > b.total ? a : b).name}</strong></li>
                                <li>전기 대비 <strong style={{ color: analysis.change >= 0 ? "#059669" : "#dc2626" }}>{analysis.change >= 0 ? "+" : ""}{analysis.change.toFixed(1)}%</strong> ({prevLabel} 대비)</li>
                            </ul>
                        </div>
                        {/* 중점 관리 사항 */}
                        <div style={{ border: "1px solid #e2e8f0", borderRadius: "6px", padding: "12px 14px" }}>
                            <div style={{ fontSize: "9px", fontWeight: "800", color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "8px", borderBottom: "1px solid #f1f5f9", paddingBottom: "5px" }}>
                                ✦ 차기 기간 중점 관리 사항
                            </div>
                            <ul style={{ margin: 0, paddingLeft: "14px", fontSize: "10px", color: "#374151", lineHeight: "1.9" }}>
                                {analysis.storePerf.filter(s => s.change < -5).slice(0, 2).map(s => (
                                    <li key={s.id}>
                                        <strong>{s.name}</strong> 매출 회복 집중 관리 (전기 대비 {s.change.toFixed(0)}%)
                                    </li>
                                ))}
                                {analysis.goalRate < 100 && (
                                    <li>월 목표 달성을 위해 <strong>잔여 {fmtB(analysis.goal - analysis.total)}</strong> 추가 확보 필요</li>
                                )}
                                <li>성수기 대비 객실·F&B 패키지 프로모션 선제 준비</li>
                                {analysis.storePerf.filter(s => s.change >= 5).slice(0, 1).map(s => (
                                    <li key={s.id}><strong>{s.name}</strong> 성장 기조 유지 전략 수립</li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>

                {/* ── 보고서 푸터 ── */}
                <div style={{ borderTop: "2px solid #e2e8f0", paddingTop: "10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontSize: "8px", fontWeight: "700", color: "#475569", letterSpacing: "0.05em" }}>
                        JEONJU TOURIST HOTEL
                    </div>
                    <div style={{ fontSize: "8px", color: "#94a3b8", textAlign: "right", whiteSpace: "nowrap" }}>
                        생성: {format(new Date(), "yyyy.MM.dd HH:mm")} &nbsp;|&nbsp; 1 / 1
                    </div>
                </div>
            </div>
        </>
    );
}
