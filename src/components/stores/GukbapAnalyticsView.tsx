"use client";

import { useMemo } from "react";
import { StoreData } from "@/types";
import { format, getDay } from "date-fns";
import { ko } from "date-fns/locale";
import {
    ComposedChart, AreaChart, BarChart,
    Area, Bar, Line,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";

interface Props { data: StoreData[] }

const W = ["일", "월", "화", "수", "목", "금", "토"];
const fmt = (n: number) => `₩${n.toLocaleString()}`;
const fmtShort = (n: number) => n.toLocaleString("ko-KR");

function KpiCard({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent: string }) {
    return (
        <div className={`bg-white rounded-2xl p-4 border-t-4 shadow-sm`} style={{ borderTopColor: accent }}>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
            <p className="text-xl font-black text-slate-900 leading-tight">{value}</p>
            {sub && <p className="text-[10px] text-slate-400 mt-1">{sub}</p>}
        </div>
    );
}

export default function GukbapAnalyticsView({ data }: Props) {
    const rows = useMemo(() => {
        return data
            .map(d => {
                const date = d.date instanceof Date ? d.date : (d.date as any)?.toDate?.() ?? new Date(d.date as any);
                return { date, sales: d.sales, ...((d.details as any) || {}) };
            })
            .filter(d => !isNaN(d.date.getTime()))
            .sort((a, b) => a.date.getTime() - b.date.getTime());
    }, [data]);

    const totals = useMemo(() => ({
        sales: rows.reduce((s, r) => s + (r.sales || 0), 0),
        orderCount: rows.reduce((s, r) => s + (r.orderCount || 0), 0),
        grossSales: rows.reduce((s, r) => s + (r.grossSales || 0), 0),
        discountAmount: rows.reduce((s, r) => s + (r.discountAmount || 0), 0),
        vat: rows.reduce((s, r) => s + (r.vat || 0), 0),
        netSales: rows.reduce((s, r) => s + (r.netSales || 0), 0),
        cancelCount: rows.reduce((s, r) => s + (r.cancelCount || 0), 0),
        cancelAmount: rows.reduce((s, r) => s + (r.cancelAmount || 0), 0),
        channelFee: rows.reduce((s, r) => s + (r.channelFee || 0), 0),
        days: rows.length,
    }), [rows]);

    const avgOrderValue = totals.orderCount > 0 ? Math.round(totals.sales / totals.orderCount) : 0;
    const discountRate = totals.grossSales > 0 ? ((totals.discountAmount / totals.grossSales) * 100).toFixed(1) : "0.0";
    const cancelRate = totals.orderCount > 0 ? ((totals.cancelCount / (totals.orderCount + totals.cancelCount)) * 100).toFixed(1) : "0.0";

    // Daily chart data
    const dailyData = rows.map(r => ({
        date: format(r.date, "M/d"),
        실매출: r.sales,
        건수: r.orderCount || 0,
        할인: r.discountAmount || 0,
        취소: r.cancelAmount || 0,
    }));

    // Weekday pattern
    const dowMap: Record<number, { sales: number; orders: number; count: number }> = {};
    rows.forEach(r => {
        const dow = getDay(r.date);
        if (!dowMap[dow]) dowMap[dow] = { sales: 0, orders: 0, count: 0 };
        dowMap[dow].sales += r.sales;
        dowMap[dow].orders += r.orderCount || 0;
        dowMap[dow].count += 1;
    });
    const dowData = [1, 2, 3, 4, 5, 6, 0].map(d => ({
        요일: W[d],
        평균매출: dowMap[d] ? Math.round(dowMap[d].sales / dowMap[d].count) : 0,
        평균건수: dowMap[d] ? Math.round(dowMap[d].orders / dowMap[d].count) : 0,
        days: dowMap[d]?.count || 0,
    }));

    // Top/bottom days
    const sorted = [...rows].sort((a, b) => b.sales - a.sales);
    const top3 = sorted.slice(0, 3);
    const bot3 = sorted.slice(-3).reverse();

    if (rows.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-slate-300">
                <p className="text-sm font-black">동기화된 매출 데이터가 없습니다</p>
                <p className="text-[10px] font-bold mt-1 text-slate-400">매일 03:00 KST 자동 동기화 후 표시됩니다</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* ── KPI 8 cards ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KpiCard label="기간 실매출 합계" value={fmt(totals.sales)} sub={`${totals.days}일 기준`} accent="#047857" />
                <KpiCard label="총 주문 건수" value={`${totals.orderCount.toLocaleString()}건`} sub={`일평균 ${Math.round(totals.orderCount / totals.days)}건`} accent="#10b981" />
                <KpiCard label="건당 평균 단가" value={fmt(avgOrderValue)} sub="실매출 ÷ 주문수" accent="#f59e0b" />
                <KpiCard label="일 평균 매출" value={fmt(Math.round(totals.sales / totals.days))} sub="전체 기간 평균" accent="#0f172a" />
                <KpiCard label="총 할인액" value={fmt(totals.discountAmount)} sub={`할인율 ${discountRate}%`} accent="#f97316" />
                <KpiCard label="총 취소 건수" value={`${totals.cancelCount}건`} sub={`취소율 ${cancelRate}%`} accent="#ef4444" />
                <KpiCard label="총 취소액" value={fmt(totals.cancelAmount)} sub="취소 누계" accent="#dc2626" />
                <KpiCard label="채널 수수료" value={fmt(totals.channelFee)} sub="온라인 채널" accent="#44403c" />
            </div>

            {/* ── 매출 + 건수 복합 차트 ── */}
            <div className="bg-white rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-black text-slate-800">일별 매출 & 주문 현황</h3>
                    <div className="flex items-center gap-3 text-[10px] font-bold text-slate-400">
                        <span className="flex items-center gap-1"><span className="w-3 h-1 bg-indigo-500 rounded inline-block" /> 실매출</span>
                        <span className="flex items-center gap-1"><span className="w-3 h-3 bg-emerald-400 rounded-sm inline-block" /> 건수</span>
                    </div>
                </div>
                <ResponsiveContainer width="100%" height={240}>
                    <ComposedChart data={dailyData}>
                        <defs>
                            <linearGradient id="gradSales" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#047857" stopOpacity={0.15} />
                                <stop offset="95%" stopColor="#047857" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: "#94a3b8" }} interval="preserveStartEnd" />
                        <YAxis yAxisId="sales" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: "#94a3b8" }} tickFormatter={fmtShort} />
                        <YAxis yAxisId="orders" orientation="right" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: "#94a3b8" }} unit="건" />
                        <Tooltip
                            contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 10px 40px rgba(0,0,0,0.12)", fontSize: 11 }}
                            formatter={(v: any, name: any) => [name === "건수" ? `${v}건` : fmt(Number(v)), name]}
                        />
                        <Area yAxisId="sales" type="monotone" dataKey="실매출" stroke="#047857" strokeWidth={2} fill="url(#gradSales)" />
                        <Bar yAxisId="orders" dataKey="건수" fill="#10b981" opacity={0.7} radius={[3, 3, 0, 0]} maxBarSize={14} />
                    </ComposedChart>
                </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* ── 요일별 패턴 ── */}
                <div className="bg-white rounded-2xl p-5 shadow-sm">
                    <h3 className="text-sm font-black text-slate-800 mb-4">요일별 평균 매출 패턴</h3>
                    <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={dowData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="요일" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#94a3b8" }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: "#94a3b8" }} tickFormatter={fmtShort} />
                            <Tooltip
                                contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 10px 40px rgba(0,0,0,0.12)", fontSize: 11 }}
                                formatter={(v: any, name: any) => [name === "평균건수" ? `${v}건` : fmt(Number(v)), name]}
                            />
                            <Bar dataKey="평균매출" fill="#047857" radius={[4, 4, 0, 0]} maxBarSize={32} />
                        </BarChart>
                    </ResponsiveContainer>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {dowData.map(d => d.days > 0 && (
                            <span key={d.요일} className="text-[9px] font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded-lg">
                                {d.요일}요일 {d.days}회 평균 {fmtShort(d.평균매출)}
                            </span>
                        ))}
                    </div>
                </div>

                {/* ── 할인 & 취소 ── */}
                <div className="bg-white rounded-2xl p-5 shadow-sm">
                    <h3 className="text-sm font-black text-slate-800 mb-4">할인 · 취소 일별 추이</h3>
                    <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={dailyData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: "#94a3b8" }} interval="preserveStartEnd" />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: "#94a3b8" }} tickFormatter={fmtShort} />
                            <Tooltip
                                contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 10px 40px rgba(0,0,0,0.12)", fontSize: 11 }}
                                formatter={(v: any, name: any) => [fmt(Number(v)), name]}
                            />
                            <Legend wrapperStyle={{ fontSize: 10 }} />
                            <Bar dataKey="할인" fill="#f97316" opacity={0.8} radius={[3, 3, 0, 0]} maxBarSize={14} stackId="a" />
                            <Bar dataKey="취소" fill="#ef4444" opacity={0.8} radius={[3, 3, 0, 0]} maxBarSize={14} stackId="a" />
                        </BarChart>
                    </ResponsiveContainer>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                        {[
                            { label: "할인율", value: `${discountRate}%`, color: "text-orange-500" },
                            { label: "취소율", value: `${cancelRate}%`, color: "text-rose-500" },
                            { label: "수수료율", value: totals.sales > 0 ? `${((totals.channelFee / totals.sales) * 100).toFixed(1)}%` : "0%", color: "text-violet-500" },
                        ].map(c => (
                            <div key={c.label} className="bg-slate-50 rounded-xl py-2">
                                <p className="text-[9px] font-black text-slate-400">{c.label}</p>
                                <p className={`text-base font-black ${c.color}`}>{c.value}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* ── 상위/하위 TOP3 ── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {[
                    { title: "🏆 매출 상위 3일", rows: top3, color: "text-emerald-600", bg: "bg-emerald-50" },
                    { title: "📉 매출 하위 3일", rows: bot3, color: "text-rose-500", bg: "bg-rose-50" },
                ].map(({ title, rows: r, color, bg }) => (
                    <div key={title} className="bg-white rounded-2xl p-5 shadow-sm">
                        <h3 className="text-sm font-black text-slate-800 mb-3">{title}</h3>
                        <div className="space-y-2">
                            {r.map((row, i) => (
                                <div key={i} className={`${bg} rounded-xl px-4 py-2.5 flex items-center justify-between`}>
                                    <div>
                                        <span className="text-xs font-black text-slate-700">
                                            {format(row.date, "M월 d일 (EEE)", { locale: ko })}
                                        </span>
                                        <span className="text-[9px] text-slate-400 ml-2">{row.orderCount || 0}건</span>
                                    </div>
                                    <span className={`text-sm font-black ${color}`}>{fmt(row.sales)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {/* ── 매출 구조 분석 ── */}
            <div className="bg-white rounded-2xl p-5 shadow-sm">
                <h3 className="text-sm font-black text-slate-800 mb-4">매출 구조 분석</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                        { label: "총 판매금액 (할인 전)", value: fmt(totals.grossSales), bar: 100, color: "#047857" },
                        { label: "실매출액 (할인 후)", value: fmt(totals.sales), bar: Math.round((totals.sales / (totals.grossSales || 1)) * 100), color: "#10b981" },
                        { label: "순매출액 (부가세 제외)", value: fmt(totals.netSales), bar: Math.round((totals.netSales / (totals.grossSales || 1)) * 100), color: "#f59e0b" },
                        { label: "부가세 합계", value: fmt(totals.vat), bar: Math.round((totals.vat / (totals.grossSales || 1)) * 100), color: "#44403c" },
                    ].map(c => (
                        <div key={c.label}>
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">{c.label}</p>
                            <p className="text-sm font-black text-slate-900 mb-2">{c.value}</p>
                            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div className="h-full rounded-full transition-all" style={{ width: `${c.bar}%`, backgroundColor: c.color }} />
                            </div>
                            <p className="text-[8px] text-slate-400 mt-1">{c.bar}%</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
