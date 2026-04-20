"use client";

import { useMemo } from "react";
import { Zap, TrendingUp, TrendingDown, AlertCircle, CheckCircle2, Star, ArrowRight } from "lucide-react";
import { subDays, isSameDay, startOfDay, format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";

interface SalesEntry {
    storeId: string;
    name: string;
    sales: number;
    date: Date;
}

interface Props {
    data: SalesEntry[];
}

const STORES = [
    { id: "hotel", name: "호텔 운영", color: "#4f46e5" },
    { id: "gukbap", name: "조식당", color: "#f43f5e" },
    { id: "lounge6", name: "더 테라스", color: "#f59e0b" },
    { id: "loungeb1", name: "벙커 라운지", color: "#10b981" },
];

function fmt(n: number) {
    if (n >= 100000000) return `${(n / 100000000).toFixed(1)}억`;
    if (n >= 10000) return `${Math.round(n / 10000)}만`;
    return n.toLocaleString();
}

type InsightType = "success" | "warning" | "info";

interface Insight {
    icon: React.ReactNode;
    text: string;
    type: InsightType;
}

export default function WeeklyAIReport({ data }: Props) {
    const report = useMemo(() => {
        const today = startOfDay(new Date());
        const thisWeekStart = subDays(today, 6);
        const lastWeekStart = subDays(today, 13);
        const lastWeekEnd = subDays(today, 7);

        const thisWeek = data.filter((d) => d.date >= thisWeekStart && d.date <= today);
        const lastWeek = data.filter((d) => d.date >= lastWeekStart && d.date <= lastWeekEnd);

        const thisTotal = thisWeek.reduce((s, d) => s + d.sales, 0);
        const lastTotal = lastWeek.reduce((s, d) => s + d.sales, 0);
        const changeRate = lastTotal > 0 ? ((thisTotal - lastTotal) / lastTotal) * 100 : 0;

        const avgDaily = thisWeek.length > 0
            ? thisTotal / new Set(thisWeek.map((d) => format(d.date, "yyyy-MM-dd"))).size
            : 0;

        const storePerf = STORES.map((store) => ({
            ...store,
            thisWeek: thisWeek.filter((d) => d.storeId === store.id).reduce((s, d) => s + d.sales, 0),
            lastWeek: lastWeek.filter((d) => d.storeId === store.id).reduce((s, d) => s + d.sales, 0),
        })).map((s) => ({
            ...s,
            change: s.lastWeek > 0 ? ((s.thisWeek - s.lastWeek) / s.lastWeek) * 100 : 0,
        }));

        const topStore = storePerf.reduce((a, b) => (a.thisWeek > b.thisWeek ? a : b));
        const mostImproved = storePerf.reduce((a, b) => (a.change > b.change ? a : b));
        const worstStore = storePerf.reduce((a, b) => (a.change < b.change ? a : b));

        const insights: Insight[] = [];

        if (changeRate >= 5) {
            insights.push({
                icon: <TrendingUp size={13} className="text-emerald-500 shrink-0 mt-0.5" />,
                text: `이번 주 총 매출이 전주 대비 ${changeRate.toFixed(1)}% 상승했습니다. 상승세가 이어지고 있습니다.`,
                type: "success",
            });
        } else if (changeRate <= -5) {
            insights.push({
                icon: <TrendingDown size={13} className="text-rose-500 shrink-0 mt-0.5" />,
                text: `이번 주 매출이 전주 대비 ${Math.abs(changeRate).toFixed(1)}% 하락했습니다. 원인 점검이 필요합니다.`,
                type: "warning",
            });
        } else {
            insights.push({
                icon: <CheckCircle2 size={13} className="text-indigo-400 shrink-0 mt-0.5" />,
                text: `이번 주 매출이 전주와 유사한 수준입니다 (${changeRate > 0 ? "+" : ""}${changeRate.toFixed(1)}%). 안정적인 운영 중입니다.`,
                type: "info",
            });
        }

        insights.push({
            icon: <Star size={13} className="text-amber-500 shrink-0 mt-0.5" />,
            text: `이번 주 최고 매출 지점: ${topStore.name} (${fmt(topStore.thisWeek)}). 전체 매출의 ${thisTotal > 0 ? ((topStore.thisWeek / thisTotal) * 100).toFixed(0) : 0}% 기여.`,
            type: "info",
        });

        if (mostImproved.change > 0 && mostImproved.id !== topStore.id) {
            insights.push({
                icon: <TrendingUp size={13} className="text-emerald-500 shrink-0 mt-0.5" />,
                text: `${mostImproved.name}이(가) 전주 대비 ${mostImproved.change.toFixed(0)}% 성장하며 가장 큰 개선을 보였습니다.`,
                type: "success",
            });
        }

        if (worstStore.change < -10) {
            insights.push({
                icon: <AlertCircle size={13} className="text-rose-400 shrink-0 mt-0.5" />,
                text: `${worstStore.name}은(는) 전주 대비 ${Math.abs(worstStore.change).toFixed(0)}% 감소했습니다. 관리 필요.`,
                type: "warning",
            });
        }

        const daysWithData = [...new Set(thisWeek.map((d) => format(d.date, "yyyy-MM-dd")))].length;
        insights.push({
            icon: <Zap size={13} className="text-indigo-400 shrink-0 mt-0.5" />,
            text: `일 평균 매출 ${fmt(avgDaily)} | 기록 수집: 최근 7일 중 ${daysWithData}일 데이터 확인됨.`,
            type: "info",
        });

        return { thisTotal, lastTotal, changeRate, avgDaily, storePerf, insights };
    }, [data]);

    const insightBg: Record<InsightType, string> = {
        success: "bg-emerald-50/60 border-emerald-100",
        warning: "bg-rose-50/60 border-rose-100",
        info: "bg-indigo-50/40 border-indigo-100",
    };

    return (
        <Card className="border-none shadow-sm bg-white overflow-hidden">
            <CardHeader className="pb-3 border-b border-slate-50">
                <div className="flex items-center justify-between">
                    <CardTitle className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                        <Zap size={14} className="text-indigo-600" /> 주간 AI 리포트
                    </CardTitle>
                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50">
                            <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse" />
                            <span className="text-[9px] font-black text-indigo-600 uppercase tracking-widest">AI Analysis</span>
                        </div>
                        <Link href="/ai-report">
                            <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900 text-white text-[9px] font-black hover:bg-indigo-600 transition-colors cursor-pointer">
                                자세히 보기 <ArrowRight size={9} />
                            </span>
                        </Link>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-4">
                {/* Summary row */}
                <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className="bg-slate-50 rounded-xl p-3 text-center">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">이번 주 합계</p>
                        <p className="text-base font-black text-slate-900">{fmt(report.thisTotal)}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3 text-center">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">전주 대비</p>
                        <p className={`text-base font-black ${report.changeRate >= 0 ? "text-emerald-600" : "text-rose-500"}`}>
                            {report.changeRate >= 0 ? "+" : ""}{report.changeRate.toFixed(1)}%
                        </p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3 text-center">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">일 평균</p>
                        <p className="text-base font-black text-slate-900">{fmt(report.avgDaily)}</p>
                    </div>
                </div>

                {/* Store performance bars */}
                <div className="space-y-2 mb-4">
                    {report.storePerf.map((store) => {
                        const maxVal = Math.max(...report.storePerf.map((s) => s.thisWeek), 1);
                        const barWidth = (store.thisWeek / maxVal) * 100;
                        return (
                            <div key={store.id} className="flex items-center gap-3">
                                <span className="text-[9px] font-bold text-slate-500 w-16 shrink-0 truncate">{store.name}</span>
                                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full rounded-full transition-all duration-700"
                                        style={{ width: `${barWidth}%`, backgroundColor: store.color }}
                                    />
                                </div>
                                <span className="text-[9px] font-black text-slate-600 w-10 text-right shrink-0">{fmt(store.thisWeek)}</span>
                                <span className={`text-[8px] font-bold w-10 text-right shrink-0 ${store.change >= 0 ? "text-emerald-500" : "text-rose-400"}`}>
                                    {store.change >= 0 ? "+" : ""}{store.change.toFixed(0)}%
                                </span>
                            </div>
                        );
                    })}
                </div>

                {/* AI Insights */}
                <div className="space-y-2">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">AI 인사이트</p>
                    {report.insights.map((insight, i) => (
                        <div key={i} className={`flex items-start gap-2 p-2.5 rounded-xl border text-[10px] font-medium text-slate-700 leading-relaxed ${insightBg[insight.type]}`}>
                            {insight.icon}
                            <span>{insight.text}</span>
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}
