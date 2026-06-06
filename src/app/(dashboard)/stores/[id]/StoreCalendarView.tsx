"use client";

import { useState, useEffect } from "react";
import { StoreId, StoreData } from "@/types";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { saveStoreDataSingle } from "@/lib/firebase/storeService";
import { format, subDays } from "date-fns";
import { ko } from "date-fns/locale";
import { AlertCircle, TrendingUp, ShoppingCart, Tag, XCircle, Receipt, Wifi, CreditCard, Banknote, FileText, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";

interface StoreCalendarViewProps {
    storeId: StoreId;
    data: StoreData[];
    onDataUpdate: () => void;
    onMonthChange?: (month: Date) => void;
}

const parseSafeDate = (date: any): Date | null => {
    if (!date) return null;
    try {
        let parsed: Date;
        if (date.toDate) parsed = date.toDate();
        else if (date instanceof Date) parsed = date;
        else if (typeof date === "string" || typeof date === "number") parsed = new Date(date);
        else return null;
        return isNaN(parsed.getTime()) ? null : parsed;
    } catch {
        return null;
    }
};

// 전체 숫자 포맷
const fmtMan = (n: number) => `₩${n.toLocaleString()}`;

const fmtWon = (n: number) => `₩${n.toLocaleString()}원`;

// 캘린더 셀용 — 1원 단위 그대로
const fmtCellCompact = (n: number) => `₩${n.toLocaleString("ko-KR")}`;

const HOLIDAYS_2026: Record<string, string> = {
    "2026-01-01": "신정", "2026-02-16": "설날", "2026-03-01": "삼일절",
    "2026-05-05": "어린이날", "2026-05-24": "부처님 오신 날", "2026-06-06": "현충일",
    "2026-08-15": "광복절", "2026-09-24": "추석", "2026-10-03": "개천절",
    "2026-10-09": "한글날", "2026-12-25": "크리스마스"
};

export default function StoreCalendarView({ storeId, data, onDataUpdate }: StoreCalendarViewProps) {
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [salesAmount, setSalesAmount] = useState("");
    const [loading, setLoading] = useState(false);
    const [viewMonth, setViewMonth] = useState<Date | undefined>(undefined);
    const [isClient, setIsClient] = useState(false);

    const isGukbap = storeId === "gukbap";

    useEffect(() => {
        setIsClient(true);
        setSelectedDate(subDays(new Date(), 1));
        setViewMonth(new Date());
    }, []);

    const todayStr = format(new Date(), "yyyy-MM-dd");

    const getDateData = (date: Date) =>
        data.find(d => {
            const dDate = parseSafeDate(d.date);
            return dDate && format(dDate, "yyyy-MM-dd") === format(date, "yyyy-MM-dd");
        }) ?? null;

    const selectedDayData = selectedDate ? getDateData(selectedDate) : null;

    const handleDateSelect = (date: Date | undefined) => {
        if (!date) return;
        setSelectedDate(date);
    };

    const openEditDialog = () => {
        if (!selectedDate || isGukbap) return;
        const existing = getDateData(selectedDate);
        setSalesAmount(existing ? existing.sales.toString() : "");
        setIsDialogOpen(true);
    };

    const handleSave = async () => {
        if (!selectedDate || !salesAmount) return;
        setLoading(true);
        try {
            await saveStoreDataSingle(storeId, {
                date: selectedDate,
                sales: parseInt(salesAmount),
                details: "직접 입력"
            });
            onDataUpdate();
            setIsDialogOpen(false);
        } catch (error) {
            console.error("Save error:", error);
        } finally {
            setLoading(false);
        }
    };

    // monthly totals for summary
    const viewMonthStr = viewMonth ? format(viewMonth, "yyyy-MM") : format(new Date(), "yyyy-MM");
    const monthData = data.filter(d => {
        const dDate = parseSafeDate(d.date);
        return dDate && format(dDate, "yyyy-MM") === viewMonthStr;
    });
    const monthTotal = monthData.reduce((s, d) => s + d.sales, 0);
    const monthOrders = monthData.reduce((s, d) => s + (d.details?.orderCount || 0), 0);
    const monthDiscount = monthData.reduce((s, d) => s + (d.details?.discountAmount || 0), 0);
    const monthCancel = monthData.reduce((s, d) => s + (d.details?.cancelAmount || 0), 0);

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Calendar */}
                <Card className="lg:col-span-7 border-none shadow-premium bg-white">
                    <CardHeader className="border-b border-slate-50">
                        <CardTitle className="text-sm font-black text-slate-800">매출 현황 캘린더</CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 flex justify-center">
                        {!isClient || !viewMonth ? (
                            <Skeleton className="h-[500px] w-full rounded-2xl" />
                        ) : (
                            <Calendar
                                mode="single"
                                selected={selectedDate}
                                onSelect={handleDateSelect}
                                locale={ko}
                                month={viewMonth}
                                onMonthChange={setViewMonth}
                                components={{
                                    Day: (props: any) => {
                                        const date = parseSafeDate(props.day?.date || props.date);
                                        if (!date) return <div className="p-2 opacity-0" />;

                                        const displayMonth = parseSafeDate(props.displayMonth);
                                        const dateStr = format(date, "yyyy-MM-dd");
                                        const dayData = getDateData(date);
                                        const daySales = dayData?.sales;
                                        const isHoliday = HOLIDAYS_2026[dateStr];
                                        const isOutside = displayMonth ? format(date, "MM") !== format(displayMonth, "MM") : false;
                                        const isToday = dateStr === todayStr;
                                        const isSelected = selectedDate && format(selectedDate, "yyyy-MM-dd") === dateStr;
                                        const dow = date.getDay();
                                        const isWeekend = dow === 0 || dow === 6;

                                        return (
                                            <div
                                                className={cn(
                                                    "relative w-full h-16 md:h-20 flex flex-col items-start justify-start p-1.5 cursor-pointer transition-all",
                                                    "border",
                                                    isOutside && "opacity-20 pointer-events-none",
                                                    isToday && "border-2 border-indigo-500 rounded-lg bg-indigo-50/40",
                                                    !isToday && isSelected && "border-slate-300 bg-slate-50 rounded-lg",
                                                    !isToday && !isSelected && "border-slate-100 hover:bg-indigo-50/30 hover:border-indigo-200 rounded-lg",
                                                    isHoliday && !isToday && "bg-rose-50/30"
                                                )}
                                                onClick={() => handleDateSelect(date)}
                                            >
                                                {/* Date number */}
                                                <div className="w-full flex justify-between items-center px-0.5 mb-1">
                                                    <span className={cn(
                                                        "text-xs font-black leading-none",
                                                        isToday ? "text-indigo-600" :
                                                        isHoliday ? "text-rose-500" :
                                                        isWeekend ? (dow === 0 ? "text-rose-400" : "text-blue-400") :
                                                        "text-slate-500"
                                                    )}>
                                                        {format(date, "d")}
                                                    </span>
                                                    {isHoliday && (
                                                        <span className="text-[7px] font-black text-rose-400 truncate max-w-[36px]">{isHoliday}</span>
                                                    )}
                                                    {isToday && !isHoliday && (
                                                        <span className="text-[7px] font-black text-indigo-400">오늘</span>
                                                    )}
                                                </div>

                                                {/* Sales badge */}
                                                {daySales !== undefined && daySales > 0 && (
                                                    <div className="w-full mt-auto">
                                                        <div className={cn(
                                                            "text-[10px] font-black py-1 px-1 rounded-md text-center shadow-sm",
                                                            isToday
                                                                ? "bg-indigo-600 text-white"
                                                                : isSelected
                                                                    ? "bg-slate-700 text-white"
                                                                    : "bg-indigo-50 text-indigo-700 border border-indigo-100"
                                                        )}>
                                                            {fmtCellCompact(daySales)}
                                                        </div>
                                                        {dayData?.details?.orderCount && (
                                                            <div className="text-[8px] text-center text-slate-400 font-bold mt-0.5">
                                                                {dayData.details.orderCount}건
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {!daySales && !isOutside && (
                                                    <div className="mt-auto mb-1 w-full">
                                                        <div className="text-[8px] text-center text-slate-300 font-bold">-</div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    }
                                }}
                                className="rounded-xl w-full"
                                modifiers={{
                                    recorded: data.map(d => parseSafeDate(d.date)).filter((d): d is Date => d !== null),
                                    holiday: Object.keys(HOLIDAYS_2026).map(d => new Date(d))
                                }}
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
                                isGukbap ? (
                                    <div className="space-y-3">
                                        {/* Main sales */}
                                        <div className="bg-indigo-600 rounded-xl p-4 text-white">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200 mb-1">실 매출액</p>
                                            <p className="text-2xl font-black">{fmtWon(selectedDayData.sales)}</p>
                                        </div>
                                        {/* Detail grid */}
                                        <div className="grid grid-cols-2 gap-2">
                                            {[
                                                { icon: ShoppingCart, label: "주문 건수", value: `${selectedDayData.details?.orderCount ?? "-"}건`, color: "text-emerald-600" },
                                                { icon: TrendingUp, label: "판매금액", value: selectedDayData.details?.grossSales ? fmtWon(selectedDayData.details.grossSales) : "-", color: "text-slate-700" },
                                                { icon: Tag, label: "할인액", value: selectedDayData.details?.discountAmount > 0 ? `-${fmtWon(selectedDayData.details.discountAmount)}` : "-", color: "text-amber-600" },
                                                { icon: Receipt, label: "부가세", value: selectedDayData.details?.vat ? fmtWon(selectedDayData.details.vat) : "-", color: "text-slate-500" },
                                                { icon: XCircle, label: "취소 건수", value: selectedDayData.details?.cancelCount ? `${selectedDayData.details.cancelCount}건` : "-", color: "text-rose-500" },
                                                { icon: XCircle, label: "취소액", value: selectedDayData.details?.cancelAmount > 0 ? `-${fmtWon(selectedDayData.details.cancelAmount)}` : "-", color: "text-rose-500" },
                                                { icon: Wifi, label: "채널수수료", value: selectedDayData.details?.channelFee > 0 ? fmtWon(selectedDayData.details.channelFee) : "-", color: "text-slate-400" },
                                                { icon: Receipt, label: "순매출액", value: selectedDayData.details?.netSales ? fmtWon(selectedDayData.details.netSales) : "-", color: "text-indigo-600" },
                                            ].map(({ icon: Icon, label, value, color }) => (
                                                <div key={label} className="bg-slate-50 rounded-xl p-3 flex items-start gap-2">
                                                    <Icon className={cn("w-3.5 h-3.5 mt-0.5 shrink-0", color)} />
                                                    <div>
                                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider">{label}</p>
                                                        <p className={cn("text-xs font-black mt-0.5", color)}>{value}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {/* Main sales card */}
                                        <div className="bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 rounded-xl p-4 text-white">
                                            <div className="flex items-center justify-between mb-1">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-100">일 매출</p>
                                                <button
                                                    onClick={openEditDialog}
                                                    className="text-[10px] font-black text-white/80 hover:text-white bg-white/10 hover:bg-white/20 px-2 py-1 rounded-md flex items-center gap-1 transition-colors"
                                                >
                                                    <Pencil className="w-3 h-3" /> 수정
                                                </button>
                                            </div>
                                            <p className="text-2xl font-black tabular-nums">{fmtWon(selectedDayData.sales)}</p>
                                        </div>

                                        {/* Detail grid */}
                                        <div className="grid grid-cols-2 gap-2">
                                            <div className="bg-slate-50 rounded-xl p-3 flex items-start gap-2">
                                                <ShoppingCart className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-600" />
                                                <div>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider">주문 건수</p>
                                                    <p className="text-xs font-black mt-0.5 text-emerald-600 tabular-nums">
                                                        {selectedDayData.details?.orderCount > 0 ? `${selectedDayData.details.orderCount}건` : "-"}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="bg-slate-50 rounded-xl p-3 flex items-start gap-2">
                                                <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-rose-500" />
                                                <div>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider">취소 건수</p>
                                                    <p className="text-xs font-black mt-0.5 text-rose-500 tabular-nums">
                                                        {selectedDayData.details?.cancelCount > 0 ? `${selectedDayData.details.cancelCount}건` : "-"}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="bg-slate-50 rounded-xl p-3 flex items-start gap-2">
                                                <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-rose-500" />
                                                <div>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider">취소액</p>
                                                    <p className="text-xs font-black mt-0.5 text-rose-500 tabular-nums">
                                                        {selectedDayData.details?.cancelAmount > 0 ? `-${fmtWon(selectedDayData.details.cancelAmount)}` : "-"}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="bg-slate-50 rounded-xl p-3 flex items-start gap-2">
                                                <Receipt className="w-3.5 h-3.5 mt-0.5 shrink-0 text-indigo-600" />
                                                <div>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider">거래 건수</p>
                                                    <p className="text-xs font-black mt-0.5 text-indigo-600 tabular-nums">
                                                        {selectedDayData.details?.transactions > 0 ? `${selectedDayData.details.transactions}건` : "-"}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Payment breakdown (optional) */}
                                        {(selectedDayData.details?.cardAmount > 0 || selectedDayData.details?.cashAmount > 0 || selectedDayData.details?.checkAmount > 0) && (
                                            <div className="grid grid-cols-3 gap-2 pt-1">
                                                <div className="bg-indigo-50 rounded-xl p-3 flex items-start gap-2">
                                                    <CreditCard className="w-3.5 h-3.5 mt-0.5 shrink-0 text-indigo-600" />
                                                    <div>
                                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider">카드</p>
                                                        <p className="text-[11px] font-black mt-0.5 text-indigo-600 tabular-nums">
                                                            {selectedDayData.details?.cardAmount > 0 ? `₩${selectedDayData.details.cardAmount.toLocaleString()}` : "-"}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="bg-emerald-50 rounded-xl p-3 flex items-start gap-2">
                                                    <Banknote className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-600" />
                                                    <div>
                                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider">현금</p>
                                                        <p className="text-[11px] font-black mt-0.5 text-emerald-600 tabular-nums">
                                                            {selectedDayData.details?.cashAmount > 0 ? `₩${selectedDayData.details.cashAmount.toLocaleString()}` : "-"}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="bg-amber-50 rounded-xl p-3 flex items-start gap-2">
                                                    <FileText className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600" />
                                                    <div>
                                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider">수표</p>
                                                        <p className="text-[11px] font-black mt-0.5 text-amber-600 tabular-nums">
                                                            {selectedDayData.details?.checkAmount > 0 ? `₩${selectedDayData.details.checkAmount.toLocaleString()}` : "-"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )
                            ) : (
                                <div className="flex flex-col items-center justify-center py-8 text-slate-300">
                                    <AlertCircle className="w-10 h-10 mb-2" />
                                    <p className="text-xs font-bold">데이터 없음</p>
                                    {selectedDate && <p className="text-[10px] mt-1 text-slate-300">{format(selectedDate, "M월 d일", { locale: ko })}</p>}
                                    {!isGukbap && selectedDate && (
                                        <button
                                            onClick={openEditDialog}
                                            className="mt-3 text-[10px] font-black text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors"
                                        >
                                            <Pencil className="w-3 h-3" /> 매출 입력
                                        </button>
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
                        <CardContent className="p-5 space-y-3">
                            {monthData.length > 0 ? (
                                <>
                                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                        <span className="text-xs font-bold text-slate-500">기록일수</span>
                                        <span className="text-sm font-black text-slate-900">{monthData.length}일</span>
                                    </div>
                                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                        <span className="text-xs font-bold text-slate-500">월 총 매출</span>
                                        <span className="text-sm font-black text-indigo-600">{fmtWon(monthTotal)}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                        <span className="text-xs font-bold text-slate-500">일 평균 매출</span>
                                        <span className="text-sm font-black text-slate-700">{fmtWon(Math.round(monthTotal / monthData.length))}</span>
                                    </div>
                                    {isGukbap && monthOrders > 0 && (
                                        <>
                                            <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                                <span className="text-xs font-bold text-slate-500">총 주문건수</span>
                                                <span className="text-sm font-black text-emerald-600">{monthOrders}건</span>
                                            </div>
                                            <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                                <span className="text-xs font-bold text-slate-500">건당 단가</span>
                                                <span className="text-sm font-black text-slate-700">{fmtWon(Math.round(monthTotal / monthOrders))}</span>
                                            </div>
                                            {monthDiscount > 0 && (
                                                <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                                    <span className="text-xs font-bold text-slate-500">총 할인</span>
                                                    <span className="text-sm font-black text-amber-600">-{fmtWon(monthDiscount)}</span>
                                                </div>
                                            )}
                                            {monthCancel > 0 && (
                                                <div className="flex justify-between items-center py-2">
                                                    <span className="text-xs font-bold text-slate-500">총 취소</span>
                                                    <span className="text-sm font-black text-rose-500">-{fmtWon(monthCancel)}</span>
                                                </div>
                                            )}
                                        </>
                                    )}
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

            {/* Dialog for non-gukbap stores */}
            {!isGukbap && (
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogContent className="max-w-sm bg-white border-none shadow-2xl rounded-2xl">
                        <DialogHeader>
                            <DialogTitle className="text-lg font-black tracking-tight text-slate-900">
                                {selectedDate && format(selectedDate, "M월 d일", { locale: ko })} 매출 입력
                            </DialogTitle>
                        </DialogHeader>
                        <div className="py-4 space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="sales" className="text-[10px] font-black text-slate-400 uppercase tracking-widest">일 매출 (원)</Label>
                                <Input
                                    id="sales"
                                    type="number"
                                    placeholder="금액 입력"
                                    value={salesAmount}
                                    onChange={(e) => setSalesAmount(e.target.value)}
                                    className="text-lg font-bold h-12 border-slate-200 rounded-xl"
                                />
                            </div>
                        </div>
                        <DialogFooter className="gap-2">
                            <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="flex-1 font-bold h-11 rounded-xl">
                                취소
                            </Button>
                            <Button
                                onClick={handleSave}
                                disabled={loading || !salesAmount}
                                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold h-11 rounded-xl"
                            >
                                {loading ? "저장 중..." : "저장"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
        </div>
    );
}
