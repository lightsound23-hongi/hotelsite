"use client";

import { useEffect, useState, useCallback } from "react";
import {
    getPmsDailySales, getPmsMonthSales, getPmsDateRangeSales,
    subscribeSyncStatus,
    PmsDailySales, PmsMonthSummary, RoomRecord, SyncStatus,
} from "@/lib/firebase/pmsService";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format, subDays, addDays, subMonths, addMonths, startOfMonth } from "date-fns";
import { ko } from "date-fns/locale";
import {
    ChevronLeft, ChevronRight,
    CalendarDays, CalendarRange,
    RefreshCw, AlertCircle, CheckCircle2,
    LogIn, LogOut, X, WifiOff, ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";

// ── Helpers ──────────────────────────────────────────────────────────────────

const parseMoney = (v: string) => parseInt((v || "0").replace(/,/g, ""), 10) || 0;

function fmtKRW(n: number) {
    return n === 0 ? "—" : `₩${n.toLocaleString("ko-KR")}`;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SyncAlert({ status, onDismiss }: { status: SyncStatus; onDismiss: () => void }) {
    if (status.state === "success") return null;
    const isLogin = status.state === "login_required";
    const bg    = isLogin ? "bg-amber-50 border-amber-200" : "bg-rose-50 border-rose-200";
    const text  = isLogin ? "text-amber-700"               : "text-rose-700";
    const Icon  = isLogin ? ShieldAlert                    : WifiOff;
    const msg   = isLogin
        ? "PMS 로그인 필요 — pms.harmonyhotel.kr에 먼저 로그인하십시오."
        : `동기화 실패: ${status.error || "알 수 없는 오류"}`;
    return (
        <div className={cn("flex items-start gap-3 border rounded-xl px-4 py-3", bg)}>
            <Icon className={cn("w-4 h-4 flex-shrink-0 mt-0.5", text)} />
            <p className={cn("text-xs font-medium flex-1", text)}>{msg}</p>
            <button onClick={onDismiss} className={cn("flex-shrink-0", text)}>
                <X className="w-3.5 h-3.5" />
            </button>
        </div>
    );
}

function StatusBadge({ status }: { status: string }) {
    const isIn = status === "CHECK IN";
    return (
        <span className={cn(
            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold",
            isIn
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-slate-100 text-slate-500 border border-slate-200"
        )}>
            {isIn ? <LogIn className="w-2.5 h-2.5" /> : <LogOut className="w-2.5 h-2.5" />}
            {status || "—"}
        </span>
    );
}

function SummaryCard({ label, value, sub, accent }: {
    label: string; value: string; sub?: string; accent?: string;
}) {
    return (
        <div className={cn(
            "bg-white rounded-xl p-4 border border-slate-100 shadow-sm",
            accent && `border-l-4 ${accent}`
        )}>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
            <p className="text-lg font-black text-slate-900 tabular-nums">{value}</p>
            {sub && <p className="text-[10px] text-slate-400 mt-0.5">{sub}</p>}
        </div>
    );
}

// ── Main ──────────────────────────────────────────────────────────────────────

type ViewMode = "daily" | "monthly";

export default function RoomDailySalesView() {
    const [viewMode, setViewMode]               = useState<ViewMode>("daily");

    // ── Daily ──
    const [selectedDate, setSelectedDate]       = useState<Date>(new Date());
    const [datePickerOpen, setDatePickerOpen]   = useState(false);
    const [pmsData, setPmsData]                 = useState<PmsDailySales | null>(null);
    const [loading, setLoading]                 = useState(false);
    const [notFound, setNotFound]               = useState(false);

    // ── Monthly ──
    const [selectedMonth, setSelectedMonth]     = useState<Date>(startOfMonth(new Date()));
    const [monthPickerOpen, setMonthPickerOpen] = useState(false);
    const [monthData, setMonthData]             = useState<PmsMonthSummary[]>([]);
    const [monthLoading, setMonthLoading]       = useState(false);

    // ── Common ──
    const [syncStatus, setSyncStatus]           = useState<SyncStatus | null>(null);
    const [alertDismissed, setAlertDismissed]   = useState(false);
    const [availableDates, setAvailableDates]   = useState<Set<string>>(new Set());

    // sync status subscription
    useEffect(() => {
        const unsub = subscribeSyncStatus((s) => {
            setSyncStatus(s);
            setAlertDismissed(false);
        });
        return unsub;
    }, []);

    // 데이터 있는 날짜 목록 (캘린더 disable 용)
    useEffect(() => {
        const today = new Date();
        const start = format(subDays(today, 730), "yyyy-MM-dd"); // 최근 2년
        const end   = format(today, "yyyy-MM-dd");
        getPmsDateRangeSales(start, end)
            .then((data) => setAvailableDates(new Set(data.map((d) => d.date))))
            .catch(() => {});
    }, []);

    // 캘린더 disabled 함수: 미래 + 데이터 없는 과거 날짜 비활성화
    const isDateDisabled = useCallback((date: Date) => {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        if (date > todayStart) return true;
        if (availableDates.size === 0) return false; // 아직 로드 전이면 막지 않음
        return !availableDates.has(format(date, "yyyy-MM-dd"));
    }, [availableDates]);

    // ── Daily fetch ──────────────────────────────────────────────────────────

    const fetchDaily = useCallback(async (d: Date) => {
        setLoading(true);
        setNotFound(false);
        setPmsData(null);
        const result = await getPmsDailySales(format(d, "yyyy-MM-dd"));
        if (result) setPmsData(result);
        else setNotFound(true);
        setLoading(false);
    }, []);

    useEffect(() => { if (viewMode === "daily") fetchDaily(selectedDate); }, [selectedDate, fetchDaily, viewMode]);

    // ── Monthly fetch ────────────────────────────────────────────────────────

    const fetchMonthly = useCallback(async (m: Date) => {
        setMonthLoading(true);
        setMonthData([]);
        const result = await getPmsMonthSales(format(m, "yyyy-MM"));
        setMonthData(result);
        setMonthLoading(false);
    }, []);

    useEffect(() => { if (viewMode === "monthly") fetchMonthly(selectedMonth); }, [selectedMonth, fetchMonthly, viewMode]);

    // switch mode
    const switchMode = (mode: ViewMode) => {
        setViewMode(mode);
        if (mode === "monthly" && monthData.length === 0 && !monthLoading) fetchMonthly(selectedMonth);
    };

    // ── Derived (daily) ──────────────────────────────────────────────────────

    const records: RoomRecord[] = pmsData?.records ?? [];
    const checkInCount  = records.filter(r => r.status === "CHECK IN").length;
    const checkOutCount = records.filter(r => r.status === "CHECK OUT").length;
    const s = pmsData?.summary;

    // ── Derived (monthly) ────────────────────────────────────────────────────

    const monthTotals = monthData.reduce(
        (acc, d) => ({
            totalSale:      acc.totalSale      + (d.summary?.totalSale      ?? 0),
            totalRoomSales: acc.totalRoomSales + (d.summary?.totalRoomSales ?? 0),
            totalPaid:      acc.totalPaid      + (d.summary?.totalPaid      ?? 0),
            totalBalance:   acc.totalBalance   + (d.summary?.totalBalance   ?? 0),
            recordCount:    acc.recordCount    + (d.recordCount             ?? 0),
        }),
        { totalSale: 0, totalRoomSales: 0, totalPaid: 0, totalBalance: 0, recordCount: 0 }
    );

    // ── Render ───────────────────────────────────────────────────────────────

    return (
        <div className="space-y-5 animate-in fade-in duration-300">

            {/* Sync Alert */}
            {syncStatus && !alertDismissed && syncStatus.state !== "success" && syncStatus.state !== "syncing" && (
                <SyncAlert status={syncStatus} onDismiss={() => setAlertDismissed(true)} />
            )}

            {/* ── Top bar ── */}
            <div className="flex items-center justify-between gap-3">

                {/* Left: nav */}
                <div className="flex items-center gap-2">
                    {viewMode === "daily" ? (
                        <>
                            <button
                                onClick={() => setSelectedDate(d => subDays(d, 1))}
                                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center transition-colors shadow-sm"
                            >
                                <ChevronLeft className="w-4 h-4 text-slate-500" />
                            </button>

                            {/* Date picker trigger */}
                            <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                                <PopoverTrigger className="flex items-center gap-2 bg-white border border-slate-200 hover:border-indigo-300 rounded-xl px-4 py-2 shadow-sm transition-colors cursor-pointer">
                                    <CalendarDays className="w-4 h-4 text-indigo-500" />
                                    <span className="text-sm font-black text-slate-800">
                                        {format(selectedDate, "yyyy년 MM월 dd일 (EEE)", { locale: ko })}
                                    </span>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0 bg-white border border-slate-200 shadow-xl" align="start">
                                    <Calendar
                                        mode="single"
                                        selected={selectedDate}
                                        onSelect={(d) => { if (d) { setSelectedDate(d); setDatePickerOpen(false); } }}
                                        locale={ko}
                                        captionLayout="dropdown"
                                        disabled={isDateDisabled}
                                        defaultMonth={selectedDate}
                                    />
                                </PopoverContent>
                            </Popover>

                            <button
                                onClick={() => setSelectedDate(d => addDays(d, 1))}
                                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center transition-colors shadow-sm"
                            >
                                <ChevronRight className="w-4 h-4 text-slate-500" />
                            </button>

                            <Button
                                variant="outline"
                                className="text-xs h-8 font-bold text-slate-500 border-slate-200 bg-white rounded-lg"
                                onClick={() => setSelectedDate(new Date())}
                            >
                                오늘
                            </Button>
                        </>
                    ) : (
                        <>
                            <button
                                onClick={() => setSelectedMonth(m => subMonths(m, 1))}
                                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center transition-colors shadow-sm"
                            >
                                <ChevronLeft className="w-4 h-4 text-slate-500" />
                            </button>

                            {/* Month picker trigger */}
                            <Popover open={monthPickerOpen} onOpenChange={setMonthPickerOpen}>
                                <PopoverTrigger className="flex items-center gap-2 bg-white border border-slate-200 hover:border-indigo-300 rounded-xl px-4 py-2 shadow-sm transition-colors cursor-pointer">
                                    <CalendarRange className="w-4 h-4 text-indigo-500" />
                                    <span className="text-sm font-black text-slate-800">
                                        {format(selectedMonth, "yyyy년 MM월", { locale: ko })}
                                    </span>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0 bg-white border border-slate-200 shadow-xl" align="start">
                                    <Calendar
                                        mode="single"
                                        selected={selectedMonth}
                                        onSelect={(d) => {
                                            if (d) {
                                                setSelectedMonth(startOfMonth(d));
                                                setMonthPickerOpen(false);
                                            }
                                        }}
                                        locale={ko}
                                        captionLayout="dropdown"
                                        disabled={{ after: new Date() }}
                                        defaultMonth={selectedMonth}
                                    />
                                </PopoverContent>
                            </Popover>

                            <button
                                onClick={() => setSelectedMonth(m => addMonths(m, 1))}
                                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center transition-colors shadow-sm"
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
                        </>
                    )}
                </div>

                {/* Right: mode toggle + refresh */}
                <div className="flex items-center gap-2">
                    {/* View mode toggle */}
                    <div className="flex bg-slate-100 rounded-lg p-0.5 gap-0.5">
                        <button
                            onClick={() => switchMode("daily")}
                            className={cn(
                                "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-bold transition-all",
                                viewMode === "daily"
                                    ? "bg-white text-indigo-600 shadow-sm"
                                    : "text-slate-400 hover:text-slate-600"
                            )}
                        >
                            <CalendarDays className="w-3.5 h-3.5" /> 일별
                        </button>
                        <button
                            onClick={() => switchMode("monthly")}
                            className={cn(
                                "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-bold transition-all",
                                viewMode === "monthly"
                                    ? "bg-white text-indigo-600 shadow-sm"
                                    : "text-slate-400 hover:text-slate-600"
                            )}
                        >
                            <CalendarRange className="w-3.5 h-3.5" /> 월별
                        </button>
                    </div>

                    {viewMode === "daily" && pmsData?.syncedAt && (
                        <span className="text-[10px] text-slate-400 font-medium">
                            동기화: {format(new Date(pmsData.syncedAt), "MM/dd HH:mm")}
                        </span>
                    )}

                    <Button
                        variant="outline"
                        className="text-xs h-8 font-bold text-indigo-600 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
                        onClick={() => viewMode === "daily" ? fetchDaily(selectedDate) : fetchMonthly(selectedMonth)}
                        disabled={viewMode === "daily" ? loading : monthLoading}
                    >
                        <RefreshCw className={cn("w-3.5 h-3.5 mr-1.5",
                            (viewMode === "daily" ? loading : monthLoading) && "animate-spin"
                        )} />
                        새로고침
                    </Button>
                </div>
            </div>

            {/* ══════════════════ DAILY VIEW ══════════════════ */}
            {viewMode === "daily" && (
                <>
                    {loading && (
                        <div className="grid grid-cols-5 gap-3">
                            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
                        </div>
                    )}

                    {!loading && notFound && (
                        <Card className="border-none shadow-sm bg-slate-50">
                            <CardContent className="flex flex-col items-center justify-center py-16 gap-3">
                                <div className="w-12 h-12 rounded-full bg-slate-200 flex items-center justify-center">
                                    <AlertCircle className="w-6 h-6 text-slate-400" />
                                </div>
                                <p className="text-sm font-black text-slate-500">{format(selectedDate, "yyyy-MM-dd")} 데이터 없음</p>
                                <p className="text-xs text-slate-400 text-center max-w-xs">
                                    Chrome 확장프로그램에서 동기화하거나<br />
                                    PMS 사이트에서 해당 날짜를 조회 후 동기화하십시오.
                                </p>
                            </CardContent>
                        </Card>
                    )}

                    {!loading && pmsData && (() => {
                        // PMS 원본 합계 행(summaryRow) 우선 사용 — 이 화면은 PMS 객실판매 보고서 1:1 미러
                        // summary는 CHECK IN만 필터된 값이라 PMS 화면과 다름
                        const sr = pmsData.summaryRow;
                        const rawTotalSale  = sr?.totalSale  ? parseMoney(sr.totalSale)  : (s?.totalSale  ?? 0);
                        const rawRoomSales  = sr?.room       ? parseMoney(sr.room)       : (s?.totalRoomSales ?? 0);
                        const rawTotalPaid  = sr?.totalPaid  ? parseMoney(sr.totalPaid)  : (s?.totalPaid ?? 0);
                        const rawBalance    = sr?.balance    ? parseMoney(sr.balance)    : (s?.totalBalance ?? 0);
                        const rawRecCount   = pmsData.records?.length ?? pmsData.recordCount ?? 0;
                        return (
                        <>
                            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                                <SummaryCard label="총 매출"   value={fmtKRW(rawTotalSale)}      sub={`${rawRecCount}건`}              accent="border-indigo-500" />
                                <SummaryCard label="객실 매출" value={fmtKRW(rawRoomSales)}                                              accent="border-violet-400" />
                                <SummaryCard label="수납 합계" value={fmtKRW(rawTotalPaid)}                                              accent="border-emerald-400" />
                                <SummaryCard label="Balance"  value={fmtKRW(rawBalance)}   sub={rawBalance > 0 ? "미수금 있음" : "정산 완료"} accent={rawBalance > 0 ? "border-rose-400" : "border-slate-300"} />
                                <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">체크인/아웃</p>
                                    <div className="flex items-center gap-2">
                                        <span className="flex items-center gap-1 text-xs font-black text-emerald-600"><LogIn className="w-3 h-3" />{checkInCount}</span>
                                        <span className="text-slate-200">/</span>
                                        <span className="flex items-center gap-1 text-xs font-black text-slate-500"><LogOut className="w-3 h-3" />{checkOutCount}</span>
                                    </div>
                                </div>
                            </div>

                            <Card className="border-none shadow-sm bg-white overflow-hidden">
                                <CardHeader className="pb-0 pt-4 px-5 border-b border-slate-50">
                                    <CardTitle className="text-xs font-black text-slate-700 flex items-center gap-2 uppercase tracking-wide">
                                        <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                                        객실 일일 판매 현황
                                        <span className="ml-auto text-[10px] font-bold text-slate-400 normal-case">{records.length}건</span>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-xs min-w-[960px]">
                                            <thead>
                                                <tr className="bg-slate-50/80 border-b border-slate-100">
                                                    {["객실타입","객실","고객명","거래처","숙박기간","상태","총매출","총입금","Balance","객실료","CASH","CARD","비고"].map(h => (
                                                        <th key={h} className="py-3 px-3 text-left font-black text-[10px] text-slate-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {records.map((r, i) => {
                                                    const balance = parseMoney(r.balance);
                                                    return (
                                                        <tr key={i} className="border-b border-slate-50 hover:bg-indigo-50/20 transition-colors last:border-0">
                                                            <td className="py-2.5 px-3 font-bold text-slate-700 whitespace-nowrap">{r.roomType || "—"}</td>
                                                            <td className="py-2.5 px-3 font-black text-indigo-600">{r.roomNo || "—"}</td>
                                                            <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{r.guestName || "—"}</td>
                                                            <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">{r.agent || "—"}</td>
                                                            <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap text-[10px]">{r.stayPeriod || "—"}</td>
                                                            <td className="py-2.5 px-3 whitespace-nowrap"><StatusBadge status={r.status} /></td>
                                                            <td className="py-2.5 px-3 font-black text-slate-900 tabular-nums text-right whitespace-nowrap">{parseMoney(r.totalSale) > 0 ? fmtKRW(parseMoney(r.totalSale)) : "—"}</td>
                                                            <td className="py-2.5 px-3 text-slate-600 tabular-nums text-right whitespace-nowrap">{parseMoney(r.totalPaid) > 0 ? fmtKRW(parseMoney(r.totalPaid)) : "—"}</td>
                                                            <td className={cn("py-2.5 px-3 font-bold tabular-nums text-right whitespace-nowrap", balance > 0 ? "text-rose-500" : balance < 0 ? "text-emerald-600" : "text-slate-400")}>
                                                                {balance !== 0 ? fmtKRW(balance) : "—"}
                                                            </td>
                                                            <td className="py-2.5 px-3 text-indigo-600 font-bold tabular-nums text-right whitespace-nowrap">{parseMoney(r.room) > 0 ? fmtKRW(parseMoney(r.room)) : "—"}</td>
                                                            <td className="py-2.5 px-3 text-slate-500 tabular-nums text-right whitespace-nowrap">{parseMoney(r.cash) > 0 ? fmtKRW(parseMoney(r.cash)) : "—"}</td>
                                                            <td className="py-2.5 px-3 text-slate-500 tabular-nums text-right whitespace-nowrap">{parseMoney(r.card) > 0 ? fmtKRW(parseMoney(r.card)) : "—"}</td>
                                                            <td className="py-2.5 px-3 text-slate-400 text-[10px]">{r.memo || ""}</td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                            {pmsData.summaryRow && (
                                                <tfoot>
                                                    <tr className="bg-indigo-50/60 border-t border-indigo-100 font-black">
                                                        <td colSpan={6} className="py-2.5 px-3 text-xs font-black text-indigo-700 uppercase tracking-widest">
                                                            합계 &nbsp;<span className="text-slate-400 font-bold">{pmsData.summaryRow.count}</span>
                                                        </td>
                                                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-900 whitespace-nowrap">{pmsData.summaryRow.totalSale ? fmtKRW(parseMoney(pmsData.summaryRow.totalSale)) : "—"}</td>
                                                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-600 whitespace-nowrap">{pmsData.summaryRow.totalPaid ? fmtKRW(parseMoney(pmsData.summaryRow.totalPaid)) : "—"}</td>
                                                        <td className="py-2.5 px-3 text-right tabular-nums text-rose-500 whitespace-nowrap">{pmsData.summaryRow.balance ? fmtKRW(parseMoney(pmsData.summaryRow.balance)) : "—"}</td>
                                                        <td className="py-2.5 px-3 text-right tabular-nums text-indigo-600 whitespace-nowrap">{pmsData.summaryRow.room ? fmtKRW(parseMoney(pmsData.summaryRow.room)) : "—"}</td>
                                                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-500 whitespace-nowrap">{pmsData.summaryRow.cash ? fmtKRW(parseMoney(pmsData.summaryRow.cash)) : "—"}</td>
                                                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-500 whitespace-nowrap">{pmsData.summaryRow.card ? fmtKRW(parseMoney(pmsData.summaryRow.card)) : "—"}</td>
                                                        <td />
                                                    </tr>
                                                </tfoot>
                                            )}
                                        </table>
                                    </div>
                                </CardContent>
                            </Card>

                            <div className="flex items-center gap-3 bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3">
                                <CheckCircle2 className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                                <p className="text-[10px] text-indigo-600 font-medium">
                                    데이터는 Chrome 확장프로그램 <strong>Harmony PMS Sync</strong>를 통해 자동 동기화됩니다.
                                    매일 03:00 KST에 자동 수집되며, 확장프로그램 팝업에서 수동 동기화도 가능합니다.
                                </p>
                            </div>
                        </>
                        );
                    })()}
                </>
            )}

            {/* ══════════════════ MONTHLY VIEW ══════════════════ */}
            {viewMode === "monthly" && (
                <>
                    {monthLoading && (
                        <div className="space-y-3">
                            <div className="grid grid-cols-5 gap-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
                            <Skeleton className="h-64 rounded-xl" />
                        </div>
                    )}

                    {!monthLoading && monthData.length === 0 && (
                        <Card className="border-none shadow-sm bg-slate-50">
                            <CardContent className="flex flex-col items-center justify-center py-16 gap-3">
                                <div className="w-12 h-12 rounded-full bg-slate-200 flex items-center justify-center">
                                    <AlertCircle className="w-6 h-6 text-slate-400" />
                                </div>
                                <p className="text-sm font-black text-slate-500">{format(selectedMonth, "yyyy년 MM월")} 데이터 없음</p>
                                <p className="text-xs text-slate-400 text-center max-w-xs">
                                    확장프로그램에서 해당 월의 날짜 범위를 동기화하십시오.
                                </p>
                            </CardContent>
                        </Card>
                    )}

                    {!monthLoading && monthData.length > 0 && (
                        <>
                            {/* Monthly summary cards */}
                            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                                <SummaryCard label="월 총 매출"   value={fmtKRW(monthTotals.totalSale)}      sub={`총 ${monthTotals.recordCount}건`}      accent="border-indigo-500" />
                                <SummaryCard label="객실 매출"    value={fmtKRW(monthTotals.totalRoomSales)}                                              accent="border-violet-400" />
                                <SummaryCard label="수납 합계"    value={fmtKRW(monthTotals.totalPaid)}                                                   accent="border-emerald-400" />
                                <SummaryCard label="Balance"     value={fmtKRW(monthTotals.totalBalance)}  sub={monthTotals.totalBalance > 0 ? "미수금" : "정산 완료"} accent={monthTotals.totalBalance > 0 ? "border-rose-400" : "border-slate-300"} />
                                <SummaryCard label="동기화 완료"  value={`${monthData.length}일`}           sub={format(selectedMonth, "yyyy년 MM월")}     accent="border-slate-300" />
                            </div>

                            {/* Daily breakdown table */}
                            <Card className="border-none shadow-sm bg-white overflow-hidden">
                                <CardHeader className="pb-0 pt-4 px-5 border-b border-slate-50">
                                    <CardTitle className="text-xs font-black text-slate-700 flex items-center gap-2 uppercase tracking-wide">
                                        <div className="w-1 h-3.5 bg-indigo-500 rounded-full" />
                                        {format(selectedMonth, "yyyy년 MM월")} 일별 매출 현황
                                        <span className="ml-auto text-[10px] font-bold text-slate-400 normal-case">{monthData.length}일치 데이터</span>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-xs">
                                            <thead>
                                                <tr className="bg-slate-50/80 border-b border-slate-100">
                                                    {["날짜", "건수", "총 매출", "객실료", "수납 합계", "Balance"].map(h => (
                                                        <th key={h} className="py-3 px-4 text-left font-black text-[10px] text-slate-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {monthData.map((d) => {
                                                    const balance = d.summary?.totalBalance ?? 0;
                                                    return (
                                                        <tr
                                                            key={d.date}
                                                            className="border-b border-slate-50 hover:bg-indigo-50/20 transition-colors last:border-0 cursor-pointer"
                                                            onClick={() => { setSelectedDate(new Date(d.date + "T12:00:00")); setViewMode("daily"); }}
                                                        >
                                                            <td className="py-3 px-4 font-black text-slate-700 whitespace-nowrap">
                                                                {format(new Date(d.date + "T12:00:00"), "MM월 dd일 (EEE)", { locale: ko })}
                                                            </td>
                                                            <td className="py-3 px-4 text-slate-500">{d.recordCount}건</td>
                                                            <td className="py-3 px-4 font-black text-slate-900 tabular-nums text-right whitespace-nowrap">{fmtKRW(d.summary?.totalSale ?? 0)}</td>
                                                            <td className="py-3 px-4 text-indigo-600 font-bold tabular-nums text-right whitespace-nowrap">{fmtKRW(d.summary?.totalRoomSales ?? 0)}</td>
                                                            <td className="py-3 px-4 text-emerald-600 tabular-nums text-right whitespace-nowrap">{fmtKRW(d.summary?.totalPaid ?? 0)}</td>
                                                            <td className={cn("py-3 px-4 font-bold tabular-nums text-right whitespace-nowrap", balance > 0 ? "text-rose-500" : "text-slate-400")}>
                                                                {balance > 0 ? fmtKRW(balance) : "—"}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                            <tfoot>
                                                <tr className="bg-indigo-50/60 border-t border-indigo-100">
                                                    <td className="py-3 px-4 font-black text-indigo-700 text-xs uppercase tracking-widest" colSpan={2}>
                                                        합계 &nbsp;<span className="text-slate-400 font-bold normal-case">{monthData.length}일</span>
                                                    </td>
                                                    <td className="py-3 px-4 font-black text-slate-900 tabular-nums text-right whitespace-nowrap">{fmtKRW(monthTotals.totalSale)}</td>
                                                    <td className="py-3 px-4 font-black text-indigo-600 tabular-nums text-right whitespace-nowrap">{fmtKRW(monthTotals.totalRoomSales)}</td>
                                                    <td className="py-3 px-4 font-black text-emerald-600 tabular-nums text-right whitespace-nowrap">{fmtKRW(monthTotals.totalPaid)}</td>
                                                    <td className={cn("py-3 px-4 font-black tabular-nums text-right whitespace-nowrap", monthTotals.totalBalance > 0 ? "text-rose-500" : "text-slate-400")}>
                                                        {monthTotals.totalBalance > 0 ? fmtKRW(monthTotals.totalBalance) : "—"}
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                </CardContent>
                            </Card>
                        </>
                    )}
                </>
            )}
        </div>
    );
}
