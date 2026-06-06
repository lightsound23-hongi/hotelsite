"use client";

import { useEffect, useState } from "react";
import { format, subDays } from "date-fns";
import { ko } from "date-fns/locale";
import { getPmsDateRangeSalesAccrual as getPmsDateRangeSales, PmsMonthSummary } from "@/lib/firebase/pmsService";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { History as HistoryIcon, WifiOff } from "lucide-react";

function fmtCompact(n: number): string {
    return n.toLocaleString("ko-KR");
}

export default function HotelHistoryView() {
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState<PmsMonthSummary[]>([]);

    useEffect(() => {
        const today = new Date();
        const start = format(subDays(today, 365), "yyyy-MM-dd");
        const end = format(today, "yyyy-MM-dd");
        getPmsDateRangeSales(start, end).then((d) => {
            setData([...d].sort((a, b) => b.date.localeCompare(a.date)));
            setLoading(false);
        });
    }, []);

    const totalRevenue = data.reduce((s, d) => s + (d.summary?.totalRoomSales ?? 0), 0);
    const totalRooms = data.reduce((s, d) => s + (d.recordCount ?? 0), 0);

    return (
        <div className="space-y-4">
            {/* Header summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">조회 기간</p>
                    <p className="text-lg font-black text-slate-900 tracking-tight">최근 365일</p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">동기화 일수</p>
                    <p className="text-lg font-black text-indigo-600 tracking-tight tabular-nums">
                        {loading ? "..." : `${data.length}일`}
                    </p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">기간 누적 매출</p>
                    <p className="text-lg font-black text-slate-900 tracking-tight tabular-nums">
                        {loading ? "..." : `₩${fmtCompact(totalRevenue)}`}
                    </p>
                </div>
            </div>

            {/* Table */}
            <Card className="border-none shadow-premium bg-white overflow-hidden">
                <CardContent className="p-0">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                        <HistoryIcon className="w-4 h-4 text-indigo-500" />
                        <h3 className="text-sm font-black text-slate-700">PMS 동기화 내역</h3>
                        <span className="ml-auto text-[10px] font-bold text-slate-400 tabular-nums">
                            누적 객실 {totalRooms.toLocaleString()}건
                        </span>
                    </div>
                    {loading ? (
                        <div className="p-6 space-y-2">
                            {Array.from({ length: 8 }).map((_, i) => (
                                <Skeleton key={i} className="h-8 w-full rounded" />
                            ))}
                        </div>
                    ) : data.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 text-slate-300">
                            <WifiOff className="w-10 h-10 mb-2" />
                            <p className="text-xs font-bold">동기화된 데이터가 없습니다.</p>
                            <p className="text-[10px] text-slate-300 mt-1">Chrome 확장프로그램에서 동기화하십시오.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="bg-slate-50/80 border-b border-slate-100">
                                        <th className="py-3 px-6 text-left font-black text-[10px] text-slate-400 uppercase tracking-wider">날짜</th>
                                        <th className="py-3 px-6 text-right font-black text-[10px] text-slate-400 uppercase tracking-wider">객실 수</th>
                                        <th className="py-3 px-6 text-right font-black text-[10px] text-slate-400 uppercase tracking-wider">객실 매출</th>
                                        <th className="py-3 px-6 text-right font-black text-[10px] text-slate-400 uppercase tracking-wider">기타 매출</th>
                                        <th className="py-3 px-6 text-right font-black text-[10px] text-slate-400 uppercase tracking-wider">수납</th>
                                        <th className="py-3 px-6 text-right font-black text-[10px] text-slate-400 uppercase tracking-wider">Balance</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.map((d) => {
                                        const s = d.summary;
                                        const bal = s?.totalBalance ?? 0;
                                        return (
                                            <tr key={d.date} className="border-b border-slate-50 last:border-0 hover:bg-indigo-50/20 transition-colors">
                                                <td className="py-3 px-6 font-bold text-slate-700 whitespace-nowrap">
                                                    {format(new Date(d.date + "T12:00:00"), "yyyy년 M월 d일 (EEE)", { locale: ko })}
                                                </td>
                                                <td className="py-3 px-6 text-right text-slate-600 tabular-nums">{d.recordCount}건</td>
                                                <td className="py-3 px-6 text-right font-black text-slate-900 tabular-nums">
                                                    ₩{(s?.totalRoomSales ?? 0).toLocaleString()}
                                                </td>
                                                <td className="py-3 px-6 text-right text-indigo-600 font-bold tabular-nums">
                                                    ₩{(s?.totalOtherSales ?? 0).toLocaleString()}
                                                </td>
                                                <td className="py-3 px-6 text-right text-emerald-600 tabular-nums">
                                                    ₩{(s?.totalPaid ?? 0).toLocaleString()}
                                                </td>
                                                <td className={cn("py-3 px-6 text-right font-bold tabular-nums", bal > 0 ? "text-rose-500" : "text-slate-300")}>
                                                    {bal > 0 ? `₩${bal.toLocaleString()}` : "-"}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
