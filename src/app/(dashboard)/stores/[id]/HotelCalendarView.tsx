"use client";

import { useState, useEffect } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { getPmsMonthSales, distributeSalesAcrossStays, PmsMonthSummary } from "@/lib/firebase/pmsService";

const parseSafeDate = (date: unknown): Date | null => {
    if (!date) return null;
    try {
        let parsed: Date;
        if ((date as any).toDate) parsed = (date as any).toDate();
        else if (date instanceof Date) parsed = date;
        else if (typeof date === "string" || typeof date === "number") parsed = new Date(date as string | number);
        else return null;
        return isNaN(parsed.getTime()) ? null : parsed;
    } catch {
        return null;
    }
};

function fmtCompact(n: number): string {
    return n.toLocaleString("ko-KR");
}

function fmtWon(n: number): string {
    return `₩${n.toLocaleString("ko-KR")}`;
}

const HOLIDAYS_2026: Record<string, string> = {
    "2026-01-01": "신정", "2026-02-16": "설날", "2026-03-01": "삼일절",
    "2026-05-05": "어린이날", "2026-05-24": "부처님 오신 날", "2026-06-06": "현충일",
    "2026-08-15": "광복절", "2026-09-24": "추석", "2026-10-03": "개천절",
    "2026-10-09": "한글날", "2026-12-25": "크리스마스"
};

export default function HotelCalendarView() {
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
    const [viewMonth, setViewMonth] = useState<Date | undefined>(undefined);
    const [salesData, setSalesData] = useState<PmsMonthSummary[]>([]);
    const [prevMonthData, setPrevMonthData] = useState<PmsMonthSummary[]>([]);
    const [loadingMonth, setLoadingMonth] = useState(false);
    const [isClient, setIsClient] = useState(false);
    // v1.18.2: 기본값 "distributed"(일별 인식 = 박당 분산, 회계 정확).
    // "checkin"(예약 인식)은 영업 KPI용 — 월/연 합산 시 multi-night 손님 매출이 체크인 날에 100% 몰림
    const [mode, setMode] = useState<"checkin" | "distributed">("distributed");

    useEffect(() => {
        setIsClient(true);
        const now = new Date();
        setViewMonth(now);
        setSelectedDate(now);
    }, []);

    useEffect(() => {
        if (!viewMonth) return;
        const ym = format(viewMonth, "yyyy-MM");
        setLoadingMonth(true);
        // 박당 분산 모드 위해 전월도 함께 fetch (월 경계 걸친 손님 처리)
        const prevDate = new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1);
        const prevYm = format(prevDate, "yyyy-MM");
        Promise.all([getPmsMonthSales(ym), getPmsMonthSales(prevYm)]).then(([cur, prev]) => {
            setSalesData(cur);
            setPrevMonthData(prev);
            setLoadingMonth(false);
        });
    }, [viewMonth]);

    // 박당 분산 매출 맵 (이번달 + 전월 records 통합)
    const distributedMap = mode === "distributed"
        ? distributeSalesAcrossStays([...salesData, ...prevMonthData])
        : {};

    const salesMap: Record<string, PmsMonthSummary> = {};
    salesData.forEach((d) => {
        salesMap[d.date] = d;
    });

    const todayStr = format(new Date(), "yyyy-MM-dd");

    const selectedDayData = selectedDate
        ? salesMap[format(selectedDate, "yyyy-MM-dd")] ?? null
        : null;

    const monthTotal = salesData.reduce((s, d) => s + (d.summary?.totalSale ?? 0), 0);
    // monthRoomSales: 박당 분산 모드에서는 이번달 일자에 해당하는 분산 매출 합 (월 경계 포함)
    const monthRoomSales = mode === "distributed"
        ? (viewMonth
            ? Object.entries(distributedMap)
                .filter(([dt]) => dt.startsWith(format(viewMonth, "yyyy-MM")))
                .reduce((s, [, v]) => s + v, 0)
            : 0)
        : salesData.reduce((s, d) => s + (d.summary?.totalRoomSales ?? 0), 0);
    const monthBalance = salesData.reduce((s, d) => s + (d.summary?.totalBalance ?? 0), 0);
    const monthPaid = salesData.reduce((s, d) => s + (d.summary?.totalPaid ?? 0), 0);

    if (!isClient) {
        return <Skeleton className="h-[500px] w-full rounded-2xl" />;
    }

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Calendar */}
                <Card className="lg:col-span-7 border-none shadow-premium bg-white">
                    <CardHeader className="border-b border-slate-50">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                            <CardTitle className="text-sm font-black text-slate-800">PMS 매출 캘린더</CardTitle>
                            <div className="flex items-center gap-2">
                                {/* v1.18.0: 매출 기준 토글 */}
                                <div className="flex items-center bg-slate-100 rounded-lg p-0.5">
                                    <button
                                        onClick={() => setMode("distributed")}
                                        className={cn(
                                            "px-3 py-1 text-[10px] font-black rounded-md transition-all",
                                            mode === "distributed"
                                                ? "bg-white text-indigo-600 shadow-sm"
                                                : "text-slate-400 hover:text-slate-600"
                                        )}
                                        title="회계 정확 — 그 날 묵은 모든 손님의 1박당 매출 합. 월 경계 손님이 묵은 날에 자동 분산"
                                    >
                                        일별 인식 (1박당)
                                    </button>
                                    <button
                                        onClick={() => setMode("checkin")}
                                        className={cn(
                                            "px-3 py-1 text-[10px] font-black rounded-md transition-all",
                                            mode === "checkin"
                                                ? "bg-white text-indigo-600 shadow-sm"
                                                : "text-slate-400 hover:text-slate-600"
                                        )}
                                        title="영업 KPI — 그 날 새로 체크인한 손님의 예약 총액 합. 멀티나잇 손님은 체크인 날에 전체 잡힘"
                                    >
                                        예약 인식 (체크인일)
                                    </button>
                                </div>
                                {loadingMonth && (
                                    <span className="text-[10px] font-bold text-indigo-400 animate-pulse">로딩 중...</span>
                                )}
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-4 flex justify-center">
                        {!viewMonth ? (
                            <Skeleton className="h-[500px] w-full rounded-2xl" />
                        ) : (
                            <Calendar
                                mode="single"
                                selected={selectedDate}
                                onSelect={(d) => { if (d) setSelectedDate(d); }}
                                locale={ko}
                                month={viewMonth}
                                onMonthChange={setViewMonth}
                                components={{
                                    Day: (props: any) => {
                                        const date = parseSafeDate(props.day?.date || props.date);
                                        if (!date) return <div className="p-2 opacity-0" />;

                                        const displayMonth = parseSafeDate(props.displayMonth);
                                        const dateStr = format(date, "yyyy-MM-dd");
                                        const daySummary = salesMap[dateStr];
                                        // v1.18.0: mode에 따라 분기
                                        //  - checkin: 그 날 CHECK IN 손님 매출만 (totalRoomSales)
                                        //  - distributed: 그 날 묵고 있던 모든 손님의 1박당 매출 합
                                        const totalSale = mode === "distributed"
                                            ? (distributedMap[dateStr] ?? 0)
                                            : (daySummary?.summary?.totalRoomSales ?? 0);
                                        const isHoliday = HOLIDAYS_2026[dateStr];
                                        const isOutside = displayMonth
                                            ? format(date, "MM") !== format(displayMonth, "MM")
                                            : false;
                                        const isToday = dateStr === todayStr;
                                        const isSelected =
                                            selectedDate &&
                                            format(selectedDate, "yyyy-MM-dd") === dateStr;
                                        const dow = date.getDay();
                                        const isWeekend = dow === 0 || dow === 6;

                                        return (
                                            <div
                                                className={cn(
                                                    "relative w-full h-16 md:h-20 flex flex-col items-start justify-start p-1.5 cursor-pointer transition-all",
                                                    "border",
                                                    isOutside && "opacity-20 pointer-events-none",
                                                    isToday && "border-2 border-indigo-500 rounded-lg bg-indigo-50/40",
                                                    !isToday &&
                                                        isSelected &&
                                                        "border-slate-300 bg-slate-50 rounded-lg",
                                                    !isToday &&
                                                        !isSelected &&
                                                        "border-slate-100 hover:bg-indigo-50/30 hover:border-indigo-200 rounded-lg",
                                                    isHoliday && !isToday && "bg-rose-50/30"
                                                )}
                                                onClick={() => setSelectedDate(date)}
                                            >
                                                {/* Date number */}
                                                <div className="w-full flex justify-between items-center px-0.5 mb-1">
                                                    <span
                                                        className={cn(
                                                            "text-xs font-black leading-none",
                                                            isToday
                                                                ? "text-indigo-600"
                                                                : isHoliday
                                                                ? "text-rose-500"
                                                                : isWeekend
                                                                ? dow === 0
                                                                    ? "text-rose-400"
                                                                    : "text-blue-400"
                                                                : "text-slate-500"
                                                        )}
                                                    >
                                                        {format(date, "d")}
                                                    </span>
                                                    {isHoliday && (
                                                        <span className="text-[7px] font-black text-rose-400 truncate max-w-[36px]">
                                                            {isHoliday}
                                                        </span>
                                                    )}
                                                    {isToday && !isHoliday && (
                                                        <span className="text-[7px] font-black text-indigo-400">오늘</span>
                                                    )}
                                                </div>

                                                {/* Sales pill */}
                                                {totalSale > 0 ? (
                                                    <div className="w-full mt-auto">
                                                        <div
                                                            className={cn(
                                                                "text-[9px] font-black py-0.5 px-1 rounded-md text-center shadow-sm",
                                                                isToday
                                                                    ? "bg-emerald-950 text-amber-300 ring-1 ring-amber-300/30"
                                                                    : "bg-emerald-900 text-stone-50"
                                                            )}
                                                        >
                                                            ₩{fmtCompact(totalSale)}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    !isOutside && (
                                                        <div className="mt-auto mb-1 w-full">
                                                            <div className="text-[8px] text-center text-slate-300 font-bold">
                                                                -
                                                            </div>
                                                        </div>
                                                    )
                                                )}
                                            </div>
                                        );
                                    },
                                }}
                                className="rounded-xl w-full"
                            />
                        )}
                    </CardContent>
                </Card>

                {/* Right panel */}
                <div className="lg:col-span-5 space-y-4">
                    {/* Selected date detail */}
                    <Card className="border-none shadow-premium bg-white overflow-hidden">
                        <CardHeader className="border-b border-slate-50 py-4">
                            <CardTitle className="text-sm font-black text-slate-800">
                                {selectedDate
                                    ? format(selectedDate, "M월 d일 (EEE)", { locale: ko }) + " 상세"
                                    : "날짜 상세"}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-5">
                            {selectedDayData ? (
                                <div className="space-y-3">
                                    <div className="relative bg-gradient-to-br from-emerald-950 via-stone-900 to-emerald-950 rounded-xl p-4 text-white overflow-hidden">
                                        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" />
                                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-300/90 mb-1">
                                            {mode === "distributed" ? "객실 매출 · 일별 인식" : "객실 매출 · 예약 인식"}
                                        </p>
                                        <p className="text-2xl font-black text-stone-50">
                                            {fmtWon(
                                                mode === "distributed" && selectedDate
                                                    ? (distributedMap[format(selectedDate, "yyyy-MM-dd")] ?? 0)
                                                    : (selectedDayData.summary?.totalRoomSales ?? 0)
                                            )}
                                        </p>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            {
                                                label: "기타 매출",
                                                value: fmtWon(selectedDayData.summary?.totalOtherSales ?? 0),
                                                color: "text-slate-700",
                                            },
                                            {
                                                label: "수납",
                                                value: fmtWon(selectedDayData.summary?.totalPaid ?? 0),
                                                color: "text-emerald-600",
                                            },
                                            {
                                                label: "미수금",
                                                value: fmtWon(selectedDayData.summary?.totalBalance ?? 0),
                                                color:
                                                    (selectedDayData.summary?.totalBalance ?? 0) > 0
                                                        ? "text-rose-500"
                                                        : "text-slate-400",
                                            },
                                            {
                                                label: "객실 수",
                                                value: `${selectedDayData.recordCount}건`,
                                                color: "text-indigo-600",
                                            },
                                        ].map(({ label, value, color }) => (
                                            <div key={label} className="bg-slate-50 rounded-xl p-3">
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">
                                                    {label}
                                                </p>
                                                <p className={cn("text-sm font-black", color)}>{value}</p>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="text-[9px] text-slate-300 font-bold text-right">
                                        동기화: {selectedDayData.syncedAt
                                            ? format(new Date(selectedDayData.syncedAt), "M/d HH:mm", { locale: ko })
                                            : "-"}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center py-8 text-slate-300">
                                    <AlertCircle className="w-10 h-10 mb-2" />
                                    <p className="text-xs font-bold">PMS 데이터 없음</p>
                                    {selectedDate && (
                                        <p className="text-[10px] mt-1 text-slate-300">
                                            {format(selectedDate, "M월 d일", { locale: ko })}
                                        </p>
                                    )}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Month summary */}
                    <Card className="border-none shadow-premium bg-white overflow-hidden">
                        <CardHeader className="border-b border-slate-50 py-4">
                            <CardTitle className="text-sm font-black text-slate-800">
                                {viewMonth ? format(viewMonth, "M월", { locale: ko }) : "당월"} 요약
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-5 space-y-2">
                            {salesData.length > 0 ? (
                                <>
                                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                        <span className="text-xs font-bold text-slate-500">동기화 일수</span>
                                        <span className="text-sm font-black text-slate-900">{salesData.length}일</span>
                                    </div>
                                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                        <span className="text-xs font-bold text-slate-500">월 객실 매출</span>
                                        <span className="text-sm font-black text-indigo-600">{fmtWon(monthRoomSales)}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                        <span className="text-xs font-bold text-slate-500">월 기타 매출</span>
                                        <span className="text-sm font-black text-slate-700">{fmtWon(monthTotal - monthRoomSales)}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                        <span className="text-xs font-bold text-slate-500">수납 합계</span>
                                        <span className="text-sm font-black text-emerald-600">{fmtWon(monthPaid)}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-2">
                                        <span className="text-xs font-bold text-slate-500">미수금 합계</span>
                                        <span
                                            className={cn(
                                                "text-sm font-black",
                                                monthBalance > 0 ? "text-rose-500" : "text-slate-400"
                                            )}
                                        >
                                            {monthBalance > 0 ? fmtWon(monthBalance) : "-"}
                                        </span>
                                    </div>
                                </>
                            ) : (
                                <div className="flex flex-col items-center justify-center py-8 text-slate-300">
                                    <AlertCircle className="w-8 h-8 mb-2" />
                                    <p className="text-xs font-bold">데이터 없음</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
