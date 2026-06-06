"use client";

import { useState, useEffect } from "react";
import { format, subDays, subMonths, addMonths, startOfMonth } from "date-fns";
import { ko } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
    AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import {
    TrendingUp, TrendingDown, WifiOff, ChevronLeft, ChevronRight, CalendarRange,
} from "lucide-react";
import {
    getPmsDateRangeSalesAccrual as getPmsDateRangeSales,
    getPmsMonthSalesAccrual as getPmsMonthSales,
    PmsMonthSummary,
} from "@/lib/firebase/pmsService";

const HOTEL_TARGET = 100_000_000;

function fmtCompact(n: number): string {
    return n.toLocaleString("ko-KR");
}
function fmtWon(n: number): string { return `₩${n.toLocaleString("ko-KR")}`; }

function SummaryCard({ label, value, sub, trend, loading }: {
    label: string; value: string; sub?: string; trend?: "up" | "down" | "neutral"; loading?: boolean;
}) {
    return (
        <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">{label}</p>
            {loading ? <Skeleton className="h-6 w-24 rounded" /> : (
                <p className="text-xl font-black text-slate-900 tracking-tight">{value}</p>
            )}
            {sub && !loading && (
                <div className="flex items-center gap-1 mt-1">
                    {trend === "up" && <TrendingUp className="w-3 h-3 text-emerald-500" />}
                    {trend === "down" && <TrendingDown className="w-3 h-3 text-rose-500" />}
                    <p className={cn("text-[10px] font-bold",
                        trend === "up" ? "text-emerald-500" : trend === "down" ? "text-rose-500" : "text-slate-400",
                    )}>{sub}</p>
                </div>
            )}
        </div>
    );
}

export default function HotelAnalyticsView() {
    const [isClient, setIsClient] = useState(false);
    const [selectedMonth, setSelectedMonth] = useState<Date>(startOfMonth(new Date()));
    const [monthData, setMonthData] = useState<PmsMonthSummary[]>([]);
    const [monthLoading, setMonthLoading] = useState(true);
    const [last180, setLast180] = useState<PmsMonthSummary[]>([]);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [monthPickerOpen, setMonthPickerOpen] = useState(false);

    useEffect(() => { setIsClient(true); }, []);

    useEffect(() => {
        if (!isClient) return;
        setMonthLoading(true);
        const ym = format(selectedMonth, "yyyy-MM");
        getPmsMonthSales(ym).then((data) => {
            setMonthData(data);
            setMonthLoading(false);
        });
    }, [isClient, selectedMonth]);

    useEffect(() => {
        if (!isClient) return;
        const today = new Date();
        const startDate = format(subDays(today, 180), "yyyy-MM-dd");
        const endDate = format(today, "yyyy-MM-dd");
        getPmsDateRangeSales(startDate, endDate).then((data) => {
            setLast180(data);
            setHistoryLoading(false);
        });
    }, [isClient]);

    const monthLabel = format(selectedMonth, "yyyy년 M월", { locale: ko });
    const monthTotal = monthData.reduce((s, d) => s + (d.summary?.totalRoomSales ?? 0), 0);
    const monthRoomSales = monthData.reduce((s, d) => s + (d.summary?.totalRoomSales ?? 0), 0);
    const monthPaid = monthData.reduce((s, d) => s + (d.summary?.totalPaid ?? 0), 0);
    const monthBalance = monthData.reduce((s, d) => s + (d.summary?.totalBalance ?? 0), 0);

    const dailySales = monthData.map((d) => d.summary?.totalRoomSales ?? 0).filter((v) => v > 0);
    const avgDaily = dailySales.length > 0 ? Math.round(dailySales.reduce((s, v) => s + v, 0) / dailySales.length) : 0;
    const maxDaily = dailySales.length > 0 ? Math.max(...dailySales) : 0;

    const areaData = monthData.map((d) => ({
        label: format(new Date(d.date + "T12:00:00"), "d일", { locale: ko }),
        totalSale: d.summary?.totalRoomSales ?? 0,
    }));

    const monthlyMap: Record<string, number> = {};
    last180.forEach((d) => {
        const ym = d.date.slice(0, 7);
        monthlyMap[ym] = (monthlyMap[ym] ?? 0) + (d.summary?.totalRoomSales ?? 0);
    });
    const monthlyLabels = Object.keys(monthlyMap).sort();
    const last6Months = monthlyLabels.slice(-6);
    const barData = last6Months.map((ym) => ({
        month: format(new Date(ym + "-01T12:00:00"), "M월", { locale: ko }),
        totalSale: monthlyMap[ym] ?? 0,
        ym,
    }));

    const selectedYm = format(selectedMonth, "yyyy-MM");
    const targetPct = Math.min(100, (monthTotal / HOTEL_TARGET) * 100);

    const isNextDisabled = format(addMonths(selectedMonth, 1), "yyyy-MM") > format(new Date(), "yyyy-MM");

    if (!isClient) return <Skeleton className="h-[600px] w-full rounded-2xl" />;

    return (
        <div className="space-y-6">
            {/* Month Picker */}
            <div className="flex items-center gap-2">
                <button
                    onClick={() => setSelectedMonth((m) => subMonths(m, 1))}
                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center shadow-sm transition-colors"
                >
                    <ChevronLeft className="w-4 h-4 text-slate-500" />
                </button>
                <Popover open={monthPickerOpen} onOpenChange={setMonthPickerOpen}>
                    <PopoverTrigger className="flex items-center gap-2 bg-white border border-slate-200 hover:border-indigo-300 rounded-xl px-4 py-2 shadow-sm transition-colors cursor-pointer">
                        <CalendarRange className="w-4 h-4 text-indigo-500" />
                        <span className="text-sm font-black text-slate-800">{monthLabel}</span>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 bg-white border border-slate-200 shadow-xl" align="start">
                        <Calendar
                            mode="single"
                            selected={selectedMonth}
                            onSelect={(d) => { if (d) { setSelectedMonth(startOfMonth(d)); setMonthPickerOpen(false); } }}
                            locale={ko}
                            captionLayout="dropdown"
                            disabled={{ after: new Date() }}
                            defaultMonth={selectedMonth}
                        />
                    </PopoverContent>
                </Popover>
                <button
                    onClick={() => setSelectedMonth((m) => addMonths(m, 1))}
                    disabled={isNextDisabled}
                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center shadow-sm transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                >
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                </button>
                <Button
                    variant="outline"
                    className="text-xs h-8 font-bold text-slate-500 border-slate-200 bg-white rounded-lg"
                    onClick={() => setSelectedMonth(startOfMonth(new Date()))}
                >
                    이번달
                </Button>
            </div>

            {/* KPI cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <SummaryCard label={`${monthLabel} 총매출`} value={`₩${fmtCompact(monthTotal)}`} sub={`${monthData.length}일 집계`} loading={monthLoading} />
                <SummaryCard label="객실료" value={`₩${fmtCompact(monthRoomSales)}`} sub={monthTotal > 0 ? `비중 ${Math.round((monthRoomSales / monthTotal) * 100)}%` : undefined} loading={monthLoading} />
                <SummaryCard label="일 평균" value={`₩${fmtCompact(avgDaily)}`} sub={`${dailySales.length}일 평균`} trend="neutral" loading={monthLoading} />
                <SummaryCard label="최고 일매출" value={maxDaily > 0 ? `₩${fmtCompact(maxDaily)}` : "-"} trend="up" loading={monthLoading} />
            </div>

            {/* Selected month daily chart */}
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-50 flex items-center gap-2">
                    <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                    <h3 className="text-sm font-black text-slate-800">{monthLabel} 일별 매출</h3>
                </div>
                <div className="p-4 h-[260px]">
                    {monthLoading ? <Skeleton className="w-full h-full rounded-xl" /> : areaData.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-slate-300">
                            <WifiOff className="w-10 h-10 mb-2" />
                            <p className="text-xs font-bold">데이터 없음</p>
                        </div>
                    ) : (
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={areaData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="hMonthGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#047857" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#047857" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 9, fontWeight: 600 }} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 9, fontWeight: 600 }} tickFormatter={(v) => fmtCompact(v)} />
                                <Tooltip contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 20px 25px -5px rgb(0 0 0 / 0.1)", fontSize: 11 }} formatter={(val) => [fmtWon(Number(val)), "총매출"]} />
                                <Area type="monotone" dataKey="totalSale" stroke="#047857" strokeWidth={2.5} fillOpacity={1} fill="url(#hMonthGradient)" dot={{ r: 2.5, fill: "#047857" }} activeDot={{ r: 4, fill: "#047857" }} />
                            </AreaChart>
                        </ResponsiveContainer>
                    )}
                </div>
            </div>

            {/* 6-month bar chart + target/summary */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-50 flex items-center gap-2">
                        <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                        <h3 className="text-sm font-black text-slate-800">최근 6개월 월별 매출 비교</h3>
                    </div>
                    <div className="p-4 h-[240px]">
                        {historyLoading ? <Skeleton className="w-full h-full rounded-xl" /> : barData.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-slate-300">
                                <WifiOff className="w-10 h-10 mb-2" />
                                <p className="text-xs font-bold">데이터 없음</p>
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={barData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }} barSize={40}>
                                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 10, fontWeight: 600 }} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 9, fontWeight: 600 }} tickFormatter={(v) => fmtCompact(v)} />
                                    <Tooltip contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 20px 25px -5px rgb(0 0 0 / 0.1)", fontSize: 11 }} formatter={(val) => [fmtWon(Number(val)), "총매출"]} />
                                    <Bar dataKey="totalSale" radius={[6, 6, 0, 0]}>
                                        {barData.map((d, i) => (
                                            <Cell key={i} fill={d.ym === selectedYm ? "#047857" : "#c7d2fe"} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="bg-slate-900 rounded-xl p-5 text-white">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{monthLabel} 목표 달성률</p>
                        <p className="text-2xl font-black tracking-tight mb-1">{monthLoading ? "..." : `${targetPct.toFixed(1)}%`}</p>
                        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mb-2">
                            <div className="h-full bg-indigo-500 rounded-full transition-all duration-700" style={{ width: `${monthLoading ? 0 : targetPct}%` }} />
                        </div>
                        <p className="text-[10px] text-slate-400 font-bold">
                            목표 ₩{fmtCompact(HOTEL_TARGET)} / 달성 ₩{fmtCompact(monthTotal)}
                        </p>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4 space-y-2">
                        <h4 className="text-xs font-black text-slate-700 mb-2">{monthLabel} 요약</h4>
                        <div className="flex justify-between">
                            <span className="text-[10px] font-bold text-slate-400">동기화 일수</span>
                            <span className="text-[10px] font-black text-indigo-600 tabular-nums">{monthData.length}일</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-[10px] font-bold text-slate-400">수납 합계</span>
                            <span className="text-[10px] font-black text-emerald-600 tabular-nums">₩{fmtCompact(monthPaid)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-[10px] font-bold text-slate-400">미수금</span>
                            <span className={cn("text-[10px] font-black tabular-nums", monthBalance > 0 ? "text-rose-500" : "text-slate-400")}>
                                {monthBalance > 0 ? `₩${fmtCompact(monthBalance)}` : "없음"}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
