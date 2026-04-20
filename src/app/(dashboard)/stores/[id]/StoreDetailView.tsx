"use client";

import { useEffect, useState } from "react";
import { StoreId, StoreData } from "@/types";
import { getStoreData } from "@/lib/firebase/storeService";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    TrendingUp,
    Download,
    ArrowRight,
    Upload,
    AlertTriangle,
    Monitor,
    RefreshCw,
    CheckCircle2,
    AlertCircle
} from "lucide-react";
import { useRouter } from "next/navigation";
import UploadControl from "@/components/excel/UploadControl";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import BulkUploadModal from "@/components/stores/BulkUploadModal";
import GukbapUpload from "@/components/stores/GukbapUpload";
import GukbapAnalyticsView from "@/components/stores/GukbapAnalyticsView";
import { cn } from "@/lib/utils";
import { useAlert } from "@/lib/contexts/AlertContext";
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer
} from "recharts";

const storeNames: Record<StoreId, string> = {
    hotel: "호텔 운영",
    gukbap: "조식당",
    lounge6: "더 테라스",
    loungeb1: "벙커 라운지"
};

const storeTargets: Record<StoreId, number> = {
    hotel: 100000000,
    gukbap: 40000000,
    lounge6: 30000000,
    loungeb1: 30000000
};

interface StoreDetailViewProps {
    id: StoreId;
}

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import StoreCalendarView from "./StoreCalendarView";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { Calendar as CalendarIcon, BarChart3, History as HistoryIcon, Clock } from "lucide-react";
import ScheduleTable from "@/components/stores/ScheduleTable";

function DataMissingAlert({ data }: { data: StoreData[] }) {
    const today = new Date();
    const todayStr = format(today, 'yyyy-MM-dd');

    const parseStoreDate = (d: any): Date | null => {
        if (!d) return null;
        try {
            let parsed: Date;
            if (d.toDate) parsed = d.toDate();
            else if (d instanceof Date) parsed = d;
            else parsed = new Date(d);
            return isNaN(parsed.getTime()) ? null : parsed;
        } catch (e) {
            return null;
        }
    };

    const hasTodayData = data.some(d => {
        const dDate = parseStoreDate(d.date);
        return dDate && format(dDate, 'yyyy-MM-dd') === todayStr;
    });

    // Calculate missing days (based on last 7 days)
    let missingDaysCount = 0;
    for (let i = 1; i <= 7; i++) {
        const checkDate = new Date();
        checkDate.setDate(today.getDate() - i);
        const checkDateStr = format(checkDate, 'yyyy-MM-dd');
        const hasData = data.some(d => {
            const dDate = parseStoreDate(d.date);
            return dDate && format(dDate, 'yyyy-MM-dd') === checkDateStr;
        });
        if (!hasData) missingDaysCount++;
        else break; // Check only consecutive missing days
    }

    if (hasTodayData && missingDaysCount === 0) return null;

    return (
        <div className="bg-rose-50 border border-rose-100 p-4 rounded-xl flex items-center justify-between animate-in slide-in-from-top duration-500">
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-rose-500 rounded-full flex items-center justify-center animate-pulse">
                    <AlertTriangle className="w-5 h-5 text-white" />
                </div>
                <div>
                    <h4 className="text-sm font-black text-rose-900">데이터 입력 누락 알림</h4>
                    <p className="text-xs font-bold text-rose-600 flex items-center gap-2">
                        {!hasTodayData && <span className="animate-pulse">● 오늘자 데이터가 업로드되지 않았습니다.</span>}
                        {missingDaysCount > 0 && <span className="animate-pulse">● 최근 {missingDaysCount}일간의 데이터가 누락되었습니다.</span>}
                    </p>
                </div>
            </div>
            <div className="text-[10px] font-black text-rose-400 bg-white px-3 py-1.5 rounded-full border border-rose-100 tracking-tighter shadow-sm">
                지속적인 데이터 누락은 AI 분석 정확도를 저하시킵니다.
            </div>
        </div>
    );
}

export default function StoreDetailView({ id }: StoreDetailViewProps) {
    const router = useRouter();
    const [data, setData] = useState<StoreData[]>([]);
    const [loading, setLoading] = useState(true);
    const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [isClient, setIsClient] = useState(false);
    const [trendDays, setTrendDays] = useState<number | null>(30);
    const { showAlert } = useAlert();

    useEffect(() => {
        setIsClient(true);
    }, []);

    const fetchData = async () => {
        setLoading(true);
        const result = await getStoreData(id);
        setData(result);
        setLoading(false);
    };

    const handleSync = async () => {
        setIsSyncing(true);
        try {
            const { syncBunkerPosData } = await import("@/lib/firebase/storeService");
            await syncBunkerPosData();
            await fetchData();
            showAlert({
                title: "동기화 완료",
                message: "POS 데이터 동기화가 성공적으로 완료되었습니다.",
                type: "success"
            });
        } catch (error) {
            console.error("Sync error:", error);
            showAlert({
                title: "동기화 실패",
                message: "동기화 중 오류가 발생했습니다. 네트워크 상태를 확인해주세요.",
                type: "error"
            });
        } finally {
            setIsSyncing(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [id]);

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-black tracking-tight text-slate-900 uppercase">전주관광호텔: {storeNames[id]}</h2>
                    <p className="text-slate-500 font-bold tracking-tight">경영 지표 및 실시간 데이터 통합 관리 시스템</p>
                </div>
                <div className="flex items-center gap-2">
                    {id === "gukbap" ? (
                        <GukbapUpload onSuccess={fetchData} />
                    ) : (
                        <>
                            <UploadControl storeId={id} onSuccess={fetchData} variant="minimal" />
                            <Button
                                onClick={() => setIsBulkUploadOpen(true)}
                                variant="default"
                                className="text-xs h-9 font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm rounded-lg"
                            >
                                <Upload className="w-3.5 h-3.5 mr-2" /> 일괄 업로드
                            </Button>
                            <Button variant="outline" className="text-xs h-9 font-bold text-slate-600 border-slate-200 bg-white shadow-sm rounded-lg">
                                <Download className="w-3.5 h-3.5 mr-2" /> 엑셀 템플릿
                            </Button>
                        </>
                    )}
                    {id === "loungeb1" && (
                        <>
                            <Button
                                onClick={handleSync}
                                disabled={isSyncing}
                                variant="outline"
                                className="text-xs h-9 font-bold text-indigo-600 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 shadow-sm rounded-lg"
                            >
                                <RefreshCw className={cn("w-3.5 h-3.5 mr-2", isSyncing && "animate-spin")} />
                                {isSyncing ? "동기화 중..." : "POS 데이터 동기화"}
                            </Button>
                            <Button
                                onClick={() => window.open("/pos/bunker", "_blank")}
                                variant="default"
                                className="text-xs h-9 font-black bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-200 rounded-lg animate-pulse"
                            >
                                <Monitor className="w-3.5 h-3.5 mr-2" /> POS 시스템 열기
                            </Button>
                        </>
                    )}
                </div>
            </div>

            {/* Data Missing Alert Section */}
            {isClient && !loading && (
                <DataMissingAlert data={data} />
            )}

            <Tabs defaultValue="calendar" className="w-full">
                <TabsList className="bg-slate-100 p-1 rounded-xl mb-6">
                    <TabsTrigger value="calendar" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm px-6 py-2 text-xs font-bold">
                        <CalendarIcon className="w-4 h-4 mr-2" /> 캘린더
                    </TabsTrigger>
                    <TabsTrigger value="schedule" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm px-6 py-2 text-xs font-bold">
                        <Clock className="w-4 h-4 mr-2" /> 근무표
                    </TabsTrigger>
                    <TabsTrigger value="analytics" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm px-6 py-2 text-xs font-bold">
                        <BarChart3 className="w-4 h-4 mr-2" /> 분석
                    </TabsTrigger>
                    <TabsTrigger value="history" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm px-6 py-2 text-xs font-bold">
                        <HistoryIcon className="w-4 h-4 mr-2" /> 내역
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="calendar" className="mt-0 focus-visible:ring-0">
                    {!isClient ? (
                        <Skeleton className="h-[500px] w-full rounded-2xl" />
                    ) : (
                        <StoreCalendarView storeId={id} data={data} onDataUpdate={fetchData} />
                    )}
                </TabsContent>

                <TabsContent value="schedule" className="mt-0 focus-visible:ring-0">
                    <ScheduleTable storeId={id} />
                </TabsContent>

                <TabsContent value="analytics" className="mt-0 focus-visible:ring-0">
                    {id === "gukbap" && <div className="mb-6"><GukbapAnalyticsView data={data} /></div>}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <Card className="lg:col-span-2 border-none shadow-premium bg-white overflow-hidden">
                            <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-50">
                                <CardTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
                                    <div className="w-1 h-3.5 bg-indigo-500 rounded-full"></div>
                                    매출 트렌드 분석
                                </CardTitle>
                                <div className="flex bg-slate-100 rounded-xl p-1 gap-1">
                                    {([7, 14, 30, null] as (number | null)[]).map((d) => (
                                        <button
                                            key={String(d)}
                                            onClick={() => setTrendDays(d)}
                                            className={cn(
                                                "text-[10px] font-black px-2.5 py-1 rounded-lg transition-all",
                                                trendDays === d ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                                            )}
                                        >
                                            {d ? `${d}일` : "전체"}
                                        </button>
                                    ))}
                                </div>
                            </CardHeader>
                            <CardContent className="h-[350px] pt-8">
                                {loading || !isClient ? (
                                    <Skeleton className="w-full h-full rounded-xl" />
                                ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={(() => {
                                            const sorted = data.slice().sort((a, b) => {
                                                const da = a.date instanceof Date ? a.date : new Date(a.date);
                                                const db2 = b.date instanceof Date ? b.date : new Date(b.date);
                                                return da.getTime() - db2.getTime();
                                            });
                                            const sliced = trendDays ? sorted.slice(-trendDays) : sorted;
                                            return sliced.map(d => {
                                                const dDate = d.date?.toDate ? d.date.toDate() : new Date(d.date);
                                                return { ...d, date: isNaN(dDate.getTime()) ? new Date() : dDate };
                                            });
                                        })()}>
                                            <defs>
                                                <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                                                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                                            <XAxis
                                                dataKey="date"
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 500 }}
                                                tickFormatter={(val) => {
                                                    const d = val instanceof Date ? val : new Date(val);
                                                    if (isNaN(d.getTime())) return "";
                                                    return format(d, 'MM/dd', { locale: ko });
                                                }}
                                            />
                                            <YAxis
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 500 }}
                                                tickFormatter={(val) => `₩${(val / 10000).toLocaleString()}만`}
                                            />
                                            <Tooltip
                                                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                                                labelFormatter={(val) => {
                                                    const d = val instanceof Date ? val : new Date(val);
                                                    if (isNaN(d.getTime())) return "";
                                                    return format(d, 'yyyy년 MM월 dd일', { locale: ko });
                                                }}
                                                formatter={(val: any) => [`₩${Number(val).toLocaleString()}`, '매출']}
                                            />
                                            <Area type="monotone" dataKey="sales" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                )}
                            </CardContent>
                        </Card>

                        <div className="space-y-6">
                            <Card className="border-none shadow-premium bg-slate-900 text-white group">
                                <CardContent className="p-6">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-1 tracking-widest">월 목표 매출</p>
                                    <h3 className="text-2xl font-black tracking-tighter">₩{storeTargets[id].toLocaleString()}</h3>
                                    <div className="mt-4 w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                                        <div
                                            className="bg-indigo-500 h-full rounded-full transition-all duration-1000"
                                            style={{ width: `${Math.min(100, (data.reduce((acc, d) => acc + d.sales, 0) / storeTargets[id]) * 100)}%` }}
                                        />
                                    </div>
                                    <p className="text-[10px] text-indigo-400 font-bold mt-2">달성률: {Math.round((data.reduce((acc, d) => acc + d.sales, 0) / storeTargets[id]) * 100)}%</p>
                                </CardContent>
                            </Card>
                            <Card className="border-none shadow-premium bg-white group border-l-4 border-emerald-500">
                                <CardContent className="p-6">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-1 tracking-widest">당월 총 매출</p>
                                    <h3 className="text-2xl font-black text-slate-900 tracking-tighter">₩{data.reduce((acc, d) => acc + d.sales, 0).toLocaleString()}</h3>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="history" className="mt-0 focus-visible:ring-0">
                    <Card className="border-none shadow-premium bg-white overflow-hidden">
                        <CardContent className="p-0">
                            {id === "gukbap" ? (
                                <div className="overflow-x-auto">
                                    {/* gukbap summary */}
                                    <div className="grid grid-cols-4 gap-4 p-6 border-b border-slate-100">
                                        {[
                                            { label: "기간 총 매출", value: `₩${data.reduce((s, d) => s + d.sales, 0).toLocaleString()}`, color: "text-indigo-600" },
                                            { label: "총 주문 건수", value: `${data.reduce((s, d) => s + (d.details?.orderCount || 0), 0)}건`, color: "text-emerald-600" },
                                            { label: "총 할인액", value: `₩${data.reduce((s, d) => s + (d.details?.discountAmount || 0), 0).toLocaleString()}`, color: "text-amber-600" },
                                            { label: "총 취소액", value: `₩${data.reduce((s, d) => s + (d.details?.cancelAmount || 0), 0).toLocaleString()}`, color: "text-rose-600" },
                                        ].map((c) => (
                                            <div key={c.label} className="bg-slate-50 rounded-xl p-4">
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">{c.label}</p>
                                                <p className={`text-lg font-black ${c.color}`}>{c.value}</p>
                                            </div>
                                        ))}
                                    </div>
                                    <table className="w-full text-xs">
                                        <thead>
                                            <tr className="bg-slate-50/80 border-b border-slate-100">
                                                {["날짜", "건수", "실매출액", "판매금액", "할인", "부가세", "순매출액", "취소건", "취소액", "채널수수료"].map((h) => (
                                                    <th key={h} className="py-3 px-4 text-left font-black text-[10px] text-slate-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.map((item) => {
                                                const d = item.details || {};
                                                return (
                                                    <tr key={item.id} className="border-b border-slate-50 hover:bg-indigo-50/20 transition-colors">
                                                        <td className="py-3 px-4 font-bold text-slate-700 whitespace-nowrap">{formatDate(item.date)}</td>
                                                        <td className="py-3 px-4 text-slate-600">{d.orderCount ?? "-"}</td>
                                                        <td className="py-3 px-4 font-black text-slate-900 tabular-nums">₩{item.sales.toLocaleString()}</td>
                                                        <td className="py-3 px-4 text-slate-600 tabular-nums">{d.grossSales ? d.grossSales.toLocaleString() : "-"}</td>
                                                        <td className="py-3 px-4 text-amber-600 tabular-nums">{d.discountAmount > 0 ? `-${d.discountAmount.toLocaleString()}` : "-"}</td>
                                                        <td className="py-3 px-4 text-slate-500 tabular-nums">{d.vat ? d.vat.toLocaleString() : "-"}</td>
                                                        <td className="py-3 px-4 text-slate-600 tabular-nums">{d.netSales ? d.netSales.toLocaleString() : "-"}</td>
                                                        <td className="py-3 px-4 text-slate-500">{d.cancelCount || "-"}</td>
                                                        <td className="py-3 px-4 text-rose-500 tabular-nums">{d.cancelAmount > 0 ? `-${d.cancelAmount.toLocaleString()}` : "-"}</td>
                                                        <td className="py-3 px-4 text-slate-500 tabular-nums">{d.channelFee > 0 ? d.channelFee.toLocaleString() : "-"}</td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader className="bg-slate-50/50">
                                        <TableRow className="hover:bg-transparent border-slate-100 uppercase">
                                            <TableHead className="py-4 px-6 text-slate-400 font-black text-[10px] tracking-widest">날짜</TableHead>
                                            <TableHead className="py-4 px-6 text-slate-400 font-black text-[10px] tracking-widest">상세 내역</TableHead>
                                            <TableHead className="py-4 px-6 text-right text-slate-400 font-black text-[10px] tracking-widest">매출액</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {data.map((item) => (
                                            <TableRow key={item.id} className="hover:bg-indigo-50/20 transition-colors border-slate-50 last:border-0">
                                                <TableCell className="text-xs font-semibold py-4 px-6 text-slate-600">
                                                    {formatDate(item.date)}
                                                </TableCell>
                                                <TableCell className="text-xs font-medium py-4 px-6 text-slate-500">
                                                    {typeof item.details === "string" ? item.details : "데이터 통합됨"}
                                                </TableCell>
                                                <TableCell className="text-xs font-bold text-right py-4 px-6 text-slate-900 tabular-nums">
                                                    ₩{item.sales.toLocaleString()}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
            <BulkUploadModal
                isOpen={isBulkUploadOpen}
                onClose={() => setIsBulkUploadOpen(false)}
                storeId={id}
                onSuccess={fetchData}
            />
        </div>
    );
}

const formatDate = (date: any) => {
    if (!date) return "";
    try {
        let d: Date;
        if (date?.toDate) d = date.toDate();
        else if (date instanceof Date) d = date;
        else d = new Date(date);

        if (isNaN(d.getTime())) return "날짜 없음";
        return format(d, 'yyyy-MM-dd', { locale: ko });
    } catch (e) {
        return "날짜 오류";
    }
};
