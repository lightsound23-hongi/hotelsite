"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    AreaChart,
    Area,
    Legend,
    Cell,
    PieChart,
    Pie
} from "recharts";
import {
    TrendingUp,
    DollarSign,
    Target,
    Users,
    Zap,
    UserCheck,
    Clock,
    Loader2,
    Bell,
    MessageSquare,
    Calendar as CalendarIcon,
    CheckSquare,
    Plus,
    FileText,
    BarChart3,
    ArrowUpRight,
    ArrowDownRight,
    UserCircle2,
    StickyNote,
    Building2,
    Utensils,
    Coffee,
    Moon,
    AlertCircle,
    CheckCircle2,
    RefreshCw,
    BedDouble,
    ChevronRight as ChevronRightIcon
} from "lucide-react";
import { cn } from "@/lib/utils";
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/lib/auth/AuthContext";
import { collection, query, where, onSnapshot, Timestamp, orderBy, limit, addDoc, serverTimestamp } from "firebase/firestore";
import { format, subDays, startOfMonth, endOfMonth, isSameDay, eachDayOfInterval, startOfDay, endOfDay, isAfter, differenceInDays, parseISO, getDay } from "date-fns";
import { OFFICIAL_ROOM_PRICES } from "@/lib/hotelPriceData";
import { DateRange } from "react-day-picker";
import { DateRangePicker } from "@/components/dashboard/DateRangePicker";
import UploadControl from "@/components/excel/UploadControl";
import { getRecentMemos, addMemo, Memo } from "@/lib/firebase/memoService";
import WeatherWidget from "@/components/dashboard/WeatherWidget";
import WeeklyAIReport from "@/components/dashboard/WeeklyAIReport";

// ==========================================
// V1.14.0 PRODUCTION BUILD
// ==========================================

const UPCOMING_EVENTS = [
    { name: "근로자의 날", date: "2026-05-01", type: "공휴일" },
    { name: "어린이날", date: "2026-05-05", type: "공휴일" },
    { name: "어버이날", date: "2026-05-08", type: "기념일" },
    { name: "스승의 날", date: "2026-05-15", type: "기념일" },
    { name: "부처님 오신 날", date: "2026-05-24", type: "공휴일" },
    { name: "현충일", date: "2026-06-06", type: "공휴일" },
    { name: "전주 단오 축제", date: "2026-06-19", type: "지역축제" },
    { name: "전주 가맥축제", date: "2026-08-07", type: "지역축제" },
    { name: "광복절", date: "2026-08-15", type: "공휴일" },
    { name: "추석 연휴", date: "2026-09-25", type: "명절" },
    { name: "개천절", date: "2026-10-03", type: "공휴일" },
    { name: "한글날", date: "2026-10-09", type: "공휴일" },
    { name: "전주 비빔밥 축제", date: "2026-10-15", type: "지역축제" },
    { name: "크리스마스", date: "2026-12-25", type: "공휴일" },
    { name: "제야의 종 축제", date: "2026-12-31", type: "지역축제" },
];

const EVENT_TYPE_STYLE: Record<string, { bg: string; text: string }> = {
    "공휴일":  { bg: "bg-rose-50",    text: "text-rose-600" },
    "명절":    { bg: "bg-amber-50",   text: "text-amber-600" },
    "기념일":  { bg: "bg-indigo-50",  text: "text-indigo-600" },
    "지역축제":{ bg: "bg-emerald-50", text: "text-emerald-600" },
};

const STAFF_LIST = ["김아란", "이영희", "박지민", "최현우", "정다은"];
const MEMO_TEMPLATES = [
    "객실 만실 예상, 추가 어메니티 주문 확인 필요",
    "지하 라벨링 점검 완료, 특이사항 없음",
    "6층 라운지 단체 예약 (15명) 오후 8시",
    "입구 조명 센서 교체 필요 (시설팀 요청)",
    "오늘 국밥 식자재 재고 충분함"
];

const EMBEDDED_DATA = Array.from({ length: 30 }, (_, i) => {
    const day = i + 1;
    const today = new Date();
    const date = new Date(today.getFullYear(), today.getMonth(), day);
    const dateStr = `${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
    const getSales = (base: number, seed: number) => base + Math.floor(((Math.sin(day + seed) + 1) / 2) * 500000);

    // Assign pseudo-random staff and memos
    const dayStaff = STAFF_LIST[day % STAFF_LIST.length];
    const dayMemo = day === today.getDate() ? "현장 대시보드 시스템 V1.14.0 정식 가동 중" : MEMO_TEMPLATES[day % MEMO_TEMPLATES.length];

    return [
        { id: `hotel_${dateStr} `, storeId: "hotel", name: "호텔 객실", sales: getSales(1550000, 1), date: { toDate: () => date }, staff: dayStaff, memo: dayMemo },
        { id: `gukbap_${dateStr} `, storeId: "gukbap", name: "1층 국밥 레스토랑", sales: getSales(780000, 2), date: { toDate: () => date }, staff: dayStaff, memo: dayMemo },
        { id: `lounge6_${dateStr} `, storeId: "lounge6", name: "6층 라운지 바", sales: getSales(1250000, 3), date: { toDate: () => date }, staff: dayStaff, memo: dayMemo },
        { id: `loungeb1_${dateStr} `, storeId: "loungeb1", name: "B1 VIP 라운지", sales: getSales(890000, 4), date: { toDate: () => date }, staff: dayStaff, memo: dayMemo }
    ];
}).flat();

const STORES = [
    { id: 'hotel', name: '호텔 운영', color: '#4f46e5', icon: Building2, bg: 'bg-blue-50' },
    { id: 'gukbap', name: '조식당', color: '#f43f5e', icon: Utensils, bg: 'bg-rose-50' },
    { id: 'lounge6', name: '더 테라스', color: '#f59e0b', icon: Coffee, bg: 'bg-amber-50' },
    { id: 'loungeb1', name: '벙커 라운지', color: '#10b981', icon: Moon, bg: 'bg-emerald-50' },
];

// ── 오늘 요금 계산 헬퍼 ───────────────────────────────────────────────────────
function getTodaySeason(date: Date): "OFF" | "SEMI" | "PEAK" | "SPECIAL" {
    const m = date.getMonth() + 1;
    const d = date.getDate();
    const holidays = ["01-01","05-01","05-05","08-15","10-03","10-09","12-25"];
    const mmdd = `${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    if (holidays.includes(mmdd)) return "SPECIAL";
    if (m >= 7 && m <= 8) return "PEAK";
    if ((m >= 5 && m <= 6) || m === 9 || m === 10) return "SEMI";
    return "OFF";
}
function getTodayDayCategory(date: Date): "MON_THU" | "FRI" | "SAT" | "SUN" {
    const dow = getDay(date); // 0=Sun,1=Mon,...,6=Sat
    if (dow === 0) return "SUN";
    if (dow === 6) return "SAT";
    if (dow === 5) return "FRI";
    return "MON_THU";
}
const SEASON_KO: Record<string, string> = { OFF: "비수기", SEMI: "준성수기", PEAK: "성수기", SPECIAL: "특별" };

// ==========================================
// SUB-COMPONENTS (Professional UI)
// ==========================================

const StatCard = ({ title, value, subValue, icon: Icon, trend, trendValue, colorClass }: any) => (
    <Card className="border-none shadow-sm bg-white hover:shadow-md transition-all overflow-hidden">
        <div className="p-5">
            <div className="flex justify-between items-start">
                <div>
                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-1">{title}</p>
                    <h3 className="text-2xl font-black text-slate-900 tracking-tighter">{value}</h3>
                </div>
                <div className={cn("p-2.5 rounded-xl", colorClass || "bg-slate-50 text-slate-400")}>
                    <Icon size={18} />
                </div>
            </div>
            <div className="mt-4 flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 italic">{subValue}</span>
                {trendValue && (
                    <span className={cn(
                        "text-[10px] font-black flex items-center gap-0.5 px-1.5 py-0.5 rounded-md",
                        trend === 'up' ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                    )}>
                        {trend === 'up' ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
                        {trendValue}
                    </span>
                )}
            </div>
        </div>
    </Card>
);

const DistributionPieLocal = ({ data }: { data: any[] }) => {
    const pieData = STORES.map(store => ({
        name: store.name,
        value: data.filter(d => d.storeId === store.id).reduce((acc, curr) => acc + curr.sales, 0),
        color: store.color
    }));

    return (
        <div className="h-[200px] w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie
                        data={pieData}
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                    >
                        {pieData.map((entry, index) => (
                            <Cell key={`cell - ${index} `} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                        formatter={(val: any) => [`₩${(val / 10000).toLocaleString()} (만)`, "매출"]}
                    />
                </PieChart>
            </ResponsiveContainer>
            <div className="grid grid-cols-2 gap-2 mt-4">
                {pieData.map(item => (
                    <div key={item.name} className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="text-[9px] font-bold text-slate-500 truncate">{item.name}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

// ==========================================
// MAIN DASHBOARD
// ==========================================

export default function MainDashboard() {
    const { user } = useAuth();
    const [recentNotifications, setRecentNotifications] = useState<any[]>([]);
    const [allData, setAllData] = useState<any[]>([]);
    const [entryStatus, setEntryStatus] = useState<Record<string, boolean>>({});
    const [loading, setLoading] = useState(true);
    const [memos, setMemos] = useState<Memo[]>([]);
    const [calendarTasks, setCalendarTasks] = useState<any[]>([]);
    const [activeNotepadTab, setActiveNotepadTab] = useState<'work' | 'memo' | 'staff'>('work');
    const [todayShifts, setTodayShifts] = useState<any[]>([]);
    const [quickNote, setQuickNote] = useState("");
    const [isSavingNote, setIsSavingNote] = useState(false);
    const [posSales, setPosSales] = useState<any[]>([]);

    useEffect(() => {
        const q = query(collection(db, "pos_bunker_sales"), orderBy("paidAt", "desc"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const sales = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    storeId: "loungeb1",
                    name: "벙커 라운지",
                    sales: data.totalAmount,
                    date: data.paidAt?.toDate() || new Date(),
                    staff: "시스템",
                    memo: "POS 자동 동기화"
                };
            });
            setPosSales(sales);
        });
        return () => unsubscribe();
    }, []);

    useEffect(() => {
        if (!user) return;
        const q = query(
            collection(db, "notifications"),
            where("recipientUids", "array-contains", user.uid),
            orderBy("createdAt", "desc"),
            limit(3)
        );
        const unsubscribe = onSnapshot(q, (snapshot) => {
            setRecentNotifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });
        return () => unsubscribe();
    }, [user]);
    const [dateRange, setDateRange] = useState<DateRange | undefined>({
        from: startOfMonth(new Date()),
        to: endOfMonth(new Date())
    });

    useEffect(() => {
        // Combine Embedded Data (excluding dummy bunker lounge) with Real POS Sales
        const dummyData = EMBEDDED_DATA
            .filter(d => d.storeId !== "loungeb1")
            .map(d => ({ ...d, date: d.date.toDate() }));
        
        setAllData([...dummyData, ...posSales]);

        // Real-time Entry Status Check (Today)
        const todayStart = startOfDay(new Date());
        const todayEnd = endOfDay(new Date());

        const unsubscribes = STORES.map(store => {
            const q = query(
                collection(db, 'stores'),
                where('storeId', '==', store.id),
                where('date', '>=', Timestamp.fromDate(todayStart)),
                where('date', '<=', Timestamp.fromDate(todayEnd))
            );

            return onSnapshot(q, (snapshot) => {
                setEntryStatus(prev => ({
                    ...prev,
                    [store.id]: !snapshot.empty
                }));
            });
        });

        setLoading(false);
        
        // Memos Listener
        const unsubMemos = getRecentMemos(setMemos, 5);

        // Today's Calendar Tasks Listener
        const qTasks = query(
            collection(db, "calendar_tasks"),
            where("date", ">=", Timestamp.fromDate(todayStart)),
            where("date", "<=", Timestamp.fromDate(todayEnd)),
            orderBy("date", "asc")
        );
        const unsubTasks = onSnapshot(qTasks, (snapshot) => {
            setCalendarTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        });

        // Today's shifts (for 근무중 tab)
        const todayStr = format(new Date(), "yyyy-MM-dd");
        const qShifts = query(collection(db, "schedules"), where("date", "==", todayStr));
        const unsubShifts = onSnapshot(qShifts, (snap) => {
            setTodayShifts(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });

        return () => {
            unsubscribes.forEach(unsub => unsub());
            unsubMemos();
            unsubTasks();
            unsubShifts();
        };
    }, [posSales]);

    const handleQuickNoteSave = async () => {
        if (!quickNote.trim()) return;
        setIsSavingNote(true);
        try {
            if (activeNotepadTab === 'work') {
                // Save to calendar_tasks (Work)
                await addDoc(collection(db, "calendar_tasks"), {
                    title: quickNote,
                    date: Timestamp.fromDate(new Date()),
                    status: 'todo',
                    createdAt: serverTimestamp(),
                    priority: 'medium',
                    assignee: user?.displayName || "Admin"
                });
            } else {
                // Save to memos (General Memo)
                await addMemo(quickNote, format(new Date(), "yyyy-MM-dd"));
            }
            setQuickNote("");
        } catch (error) {
            console.error("노트 저장 중 오류:", error);
        } finally {
            setIsSavingNote(false);
        }
    };

    const allEntriesDone = useMemo(() =>
        STORES.every(s => entryStatus[s.id]),
        [entryStatus]);

    if (loading) return <div className="flex h-screen items-center justify-center bg-slate-50"><Loader2 className="animate-spin text-indigo-600" /></div>;

    // Filter Logic
    const start = dateRange?.from ? startOfDay(dateRange.from) : startOfMonth(new Date());
    const end = dateRange?.to ? endOfDay(dateRange.to) : (dateRange?.from ? endOfDay(dateRange.from) : endOfMonth(new Date()));

    // Today Context (System Time 2026-03-23)
    const todayDate = new Date();
    const todayData = allData.filter(d => isSameDay(d.date, todayDate));
    const todayTotal = todayData.reduce((acc, curr) => acc + curr.sales, 0);
    const todayStaff = todayData[0]?.staff || "-";
    const todayMemo = todayData[0]?.memo || "-";

    // Period Context
    const filteredData = allData.filter(d => d.date >= start && d.date <= end);
    const periodTotal = filteredData.reduce((acc, curr) => acc + curr.sales, 0);
    const GOAL = 200000000; // 200M
    const achievementRate = (periodTotal / GOAL) * 100;

    // Predicted Sales Calculation
    const daysInMonth = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0).getDate();
    const daysPassed = todayDate.getDate();
    const avgDailySales = periodTotal / daysPassed;
    const predictedSales = avgDailySales * daysInMonth;
    const predictedAchievementRate = (predictedSales / GOAL) * 100;

    const chartData = eachDayOfInterval({ start, end }).map(day => ({
        date: day,
        sales: filteredData.filter(d => isSameDay(d.date, day)).reduce((acc, curr) => acc + curr.sales, 0)
    }));

    return (
        <div className="min-h-screen bg-slate-50/50 p-6 space-y-6">
            {/* Top Control Desk */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2 border-b border-slate-200">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                        전주관광호텔
                        <span className="text-[10px] font-black text-white px-2 py-0.5 bg-indigo-500 rounded-full">V1.14.0</span>
                    </h1>
                    <p className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-widest flex items-center gap-2">
                        <CalendarIcon size={12} className="text-indigo-500" /> {format(new Date(), "yyyy년 M월")} 경영 보고서 | <Clock size={12} className="text-indigo-500" /> 데이터 업데이트: 실시간 (시스템)
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <UploadControl storeId="hotel" variant="minimal" onSuccess={() => { }} />
                    <DateRangePicker date={dateRange} setDate={setDateRange} />
                </div>
            </div>

            {/* Section: Data Entry Status (Minimized) - NOW AT TOP */}
            <div className="animate-in fade-in slide-in-from-top-4 duration-700">
                <div className="flex items-center justify-between px-4 py-2 bg-white/60 backdrop-blur-md rounded-2xl border border-white shadow-sm ring-1 ring-black/5">
                    <div className="flex items-center gap-3">
                        <div className="p-1.5 bg-indigo-600 rounded-lg">
                            <Clock className="w-3.5 h-3.5 text-white" />
                        </div>
                        <h2 className="text-[11px] font-black text-slate-900 flex items-center gap-2">
                            실시간 지점별 업무 입력 현황
                            <span className="text-[10px] font-bold text-slate-400">
                                (<span className="text-indigo-600">{Object.values(entryStatus).filter(Boolean).length}</span>/4 완료)
                            </span>
                        </h2>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-hidden">
                        {STORES.map((store) => {
                            const isDone = entryStatus[store.id];
                            return (
                                <Link
                                    key={store.id}
                                    href={`/stores/${store.id}/`}
                                    className={cn(
                                        "flex items-center gap-1.5 px-3 py-1 rounded-xl border transition-all text-[9px] font-black",
                                        isDone
                                            ? "bg-emerald-50 border-emerald-100 text-emerald-600"
                                            : "bg-white border-slate-100 text-rose-500 hover:border-rose-200"
                                    )}
                                >
                                    <store.icon size={8} className={!isDone ? "animate-pulse" : ""} />
                                    {store.name.split(' ').pop()}
                                    {isDone && <CheckCircle2 size={8} className="text-emerald-500" />}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            </div>



            {/* Key Metrics (StatCards) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="오늘의 총 매출"
                    value={`₩${(todayTotal / 10000).toLocaleString()} (만)`}
                    subValue={`${format(todayDate, "yyyy년 M월 d일")} 기준`}
                    icon={DollarSign}
                    trend="up"
                    trendValue="12.4%"
                    colorClass="bg-indigo-50 text-indigo-600"
                />
                <StatCard
                    title={`${format(todayDate, "M월")} 예상 매출`}
                    value={`₩${(predictedSales / 100000000).toFixed(2)} 억`}
                    subValue={`목표 대비 예상: ${(predictedAchievementRate).toFixed(1)}%`}
                    icon={TrendingUp}
                    trend={predictedAchievementRate >= 100 ? "up" : "down"}
                    trendValue={`${(predictedAchievementRate - 100).toFixed(1)}%`}
                    colorClass="bg-slate-900 text-white"
                />
                <StatCard
                    title="목표 달성 지수"
                    value={`${achievementRate.toFixed(1)}%`}
                    subValue={`부족액: ₩${(Math.max(0, GOAL - periodTotal) / 10000).toLocaleString()} (만)`}
                    icon={Target}
                    trend={achievementRate > 80 ? "up" : "down"}
                    trendValue={achievementRate > 100 ? "목표 달성!" : ""}
                    colorClass="bg-amber-50 text-amber-600"
                />
                {/* 오늘 호텔 요금 카드 */}
                {(() => {
                    const season = getTodaySeason(todayDate);
                    const daycat = getTodayDayCategory(todayDate);
                    const std = OFFICIAL_ROOM_PRICES[0].prices[season][daycat];
                    const dlx = OFFICIAL_ROOM_PRICES[2].prices[season][daycat];
                    return (
                        <Card className="border-none shadow-sm bg-white hover:shadow-md transition-all overflow-hidden">
                            <div className="p-5">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-1">오늘 객실 요금</p>
                                        <h3 className="text-2xl font-black text-slate-900 tracking-tighter">₩{std.toLocaleString()}</h3>
                                    </div>
                                    <div className="p-2.5 rounded-xl bg-sky-50 text-sky-600">
                                        <BedDouble size={18} />
                                    </div>
                                </div>
                                <div className="mt-3 space-y-1">
                                    <div className="flex justify-between text-[10px]">
                                        <span className="font-bold text-slate-400">스탠다드</span>
                                        <span className="font-black text-slate-700">₩{std.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between text-[10px]">
                                        <span className="font-bold text-slate-400">디럭스</span>
                                        <span className="font-black text-slate-700">₩{dlx.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between items-center mt-1">
                                        <span className="text-[9px] font-black px-1.5 py-0.5 bg-sky-50 text-sky-600 rounded-full">{SEASON_KO[season]}</span>
                                        <Link href="/official-price" className="text-[9px] font-black text-indigo-500 hover:underline flex items-center gap-0.5">
                                            전체 요금표 <ChevronRightIcon size={9} />
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </Card>
                    );
                })()}
            </div>

            {/* Main Analysis Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Performance Trend Graph */}
                <Card className="lg:col-span-2 border-none shadow-sm bg-white overflow-hidden">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                        <CardTitle className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                            <TrendingUp size={14} className="text-indigo-600" /> 일별 매출 트렌드
                        </CardTitle>
                        <div className="flex gap-4">
                            <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-indigo-500" /><span className="text-[10px] font-bold text-slate-500">전 지점 합계</span></div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="h-[280px] w-full mt-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData}>
                                    <defs>
                                        <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.1} />
                                            <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis
                                        dataKey="date"
                                        tickFormatter={(val) => format(val, "d일")}
                                        fontSize={10}
                                        tick={{ fill: '#94a3b8', fontWeight: 700 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tickFormatter={(val) => `${val / 10000} (만)`}
                                        fontSize={10}
                                        tick={{ fill: '#94a3b8', fontWeight: 700 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip
                                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                        formatter={(val: any) => [`₩${(val / 10000).toLocaleString()} (만)`, "총 매출"]}
                                        labelFormatter={(val: any) => val instanceof Date ? format(val, "yyyy년 MM월 dd일") : val}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="sales"
                                        stroke="#4f46e5"
                                        strokeWidth={4}
                                        fillOpacity={1}
                                        fill="url(#colorSales)"
                                        activeDot={{ r: 6, strokeWidth: 0 }}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>

                {/* Sales Share by Store (PieChart) */}
                <Card className="border-none shadow-sm bg-white overflow-hidden">
                    <CardHeader>
                        <CardTitle className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                            <Target size={14} className="text-indigo-600" /> 지점별 매출 결산
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col items-center">
                        <DistributionPieLocal data={filteredData} />
                    </CardContent>
                </Card>
            </div>

            {/* AI Report + Weather Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                <div className="lg:col-span-2 flex flex-col">
                    <WeeklyAIReport data={allData} />
                </div>
                <div className="flex flex-col" style={{ minHeight: "460px" }}>
                    <WeatherWidget />
                </div>
            </div>

            {/* Bottom Detailed Section */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Daily Store Performance - 6/12 columns */}
                <Card className="lg:col-span-6 border-none shadow-sm bg-white overflow-hidden">
                    <CardHeader className="bg-slate-50/50 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-800">
                                오늘의 지점별 실적 ({format(todayDate, "d일")})
                            </h3>
                            <div className="px-2 py-0.5 bg-slate-100 rounded-full">
                                <Zap size={10} className="text-indigo-600" />
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-tighter">
                                    <tr>
                                        <th className="px-6 py-4">지점명</th>
                                        <th className="px-6 py-4">오늘 매출</th>
                                        <th className="px-6 py-4 text-center">점유율</th>
                                        <th className="px-6 py-4">상태</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {STORES.map(store => {
                                        const storeToday = todayData.find(d => d.storeId === store.id);
                                        const share = todayTotal > 0 ? ((storeToday?.sales || 0) / todayTotal) * 100 : 0;
                                        return (
                                            <tr key={store.id} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-6 py-4 font-black text-slate-900 flex items-center gap-3">
                                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: store.color }} />
                                                    {store.name}
                                                </td>
                                                <td className="px-6 py-4 font-black text-indigo-600">₩{(storeToday?.sales || 0).toLocaleString()}</td>
                                                <td className="px-6 py-4 text-center">
                                                    <div className="flex items-center gap-2 justify-center">
                                                        <div className="w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                            <div className="h-full bg-slate-900" style={{ width: `${share}%` }} />
                                                        </div>
                                                        <span className="text-[10px] font-bold text-slate-400 w-8">{share.toFixed(1)}%</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase">정상</span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>

                {/* Upcoming Events - 3/12 columns */}
                {(() => {
                    const today = new Date();
                    const upcoming = UPCOMING_EVENTS
                        .filter(e => isAfter(parseISO(e.date), today) || format(parseISO(e.date), "yyyy-MM-dd") === format(today, "yyyy-MM-dd"))
                        .slice(0, 4);
                    return (
                        <Card className="lg:col-span-3 border-none shadow-sm bg-white overflow-hidden flex flex-col h-[500px]">
                            <div className="h-12 bg-amber-500 flex items-center px-4 shrink-0">
                                <span className="text-xs font-black uppercase tracking-widest flex items-center gap-2 text-white">
                                    <CalendarIcon size={14} /> 다가오는 일정
                                </span>
                            </div>
                            <CardContent className="p-4 flex-1 flex flex-col justify-between overflow-hidden">
                                <div className="space-y-3">
                                    {upcoming.map((evt, i) => {
                                        const evtDate = parseISO(evt.date);
                                        const daysLeft = differenceInDays(evtDate, today);
                                        const style = EVENT_TYPE_STYLE[evt.type] || EVENT_TYPE_STYLE["기념일"];
                                        return (
                                            <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-amber-50/50 transition-colors border border-transparent hover:border-amber-100">
                                                <div className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center shrink-0 ${style.bg}`}>
                                                    <span className={`text-[14px] font-black leading-none ${style.text}`}>{format(evtDate, "d")}</span>
                                                    <span className={`text-[8px] font-bold ${style.text}`}>{format(evtDate, "M월")}</span>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-[11px] font-black text-slate-800 leading-tight truncate">{evt.name}</p>
                                                    <div className="flex items-center gap-1.5 mt-0.5">
                                                        <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-full ${style.bg} ${style.text}`}>{evt.type}</span>
                                                    </div>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    {daysLeft === 0 ? (
                                                        <span className="text-[10px] font-black text-rose-500">D-Day</span>
                                                    ) : (
                                                        <span className="text-[10px] font-black text-slate-500">D-{daysLeft}</span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                                <Link href="/event" className="block text-center text-[10px] font-black text-amber-600 hover:underline mt-4">
                                    이벤트 전체 보기 →
                                </Link>
                            </CardContent>
                        </Card>
                    );
                })()}

                {/* Compact Integrated Notepad Desk - 3/12 columns */}
                <Card className="lg:col-span-3 border-none shadow-sm bg-white overflow-hidden flex flex-col h-[500px]">
                    <CardHeader className="p-0">
                        <div className="flex h-12">
                            <button
                                onClick={() => setActiveNotepadTab('work')}
                                className={cn(
                                    "flex-1 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all",
                                    activeNotepadTab === 'work' ? "bg-rose-500 text-white" : "bg-slate-50 text-slate-400 hover:bg-slate-100"
                                )}
                            >
                                <Zap size={12} /> 업무
                            </button>
                            <button
                                onClick={() => setActiveNotepadTab('memo')}
                                className={cn(
                                    "flex-1 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all",
                                    activeNotepadTab === 'memo' ? "bg-indigo-600 text-white" : "bg-slate-50 text-slate-400 hover:bg-slate-100"
                                )}
                            >
                                <MessageSquare size={12} /> 메모
                            </button>
                            <button
                                onClick={() => setActiveNotepadTab('staff')}
                                className={cn(
                                    "flex-1 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all",
                                    activeNotepadTab === 'staff' ? "bg-emerald-600 text-white" : "bg-slate-50 text-slate-400 hover:bg-slate-100"
                                )}
                            >
                                <Users size={12} /> 근무중
                            </button>
                        </div>
                    </CardHeader>
                    <CardContent className="p-4 flex flex-col gap-4 overflow-hidden h-[calc(500px-48px)]">
                        <div className="relative group/input">
                            <Textarea 
                                placeholder={activeNotepadTab === 'work' ? "오늘 수행할 업무 입력 (캘린더 연동)..." : "기억해야 할 내용 기록..."}
                                className={cn(
                                    "min-h-[100px] pr-10 resize-none border-none text-[11px] font-bold focus:ring-0 rounded-xl p-3 placeholder:text-slate-300 transition-all focus:bg-white text-slate-800",
                                    activeNotepadTab === 'work' ? "bg-rose-50/50" : "bg-indigo-50/50"
                                )}
                                value={quickNote}
                                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setQuickNote(e.target.value)}
                            />
                            <Button 
                                size="icon" 
                                variant="ghost" 
                                className={cn(
                                    "absolute bottom-2 right-2 w-8 h-8 rounded-lg transition-all",
                                    activeNotepadTab === 'work' ? "text-rose-500 hover:bg-rose-100" : "text-indigo-600 hover:bg-indigo-100"
                                )}
                                onClick={handleQuickNoteSave}
                                disabled={isSavingNote || !quickNote.trim()}
                            >
                                {isSavingNote ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-4 h-4 font-black" />}
                            </Button>
                        </div>

                        <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-1">
                            {activeNotepadTab === 'staff' ? (
                                (() => {
                                    const nowH = new Date().getHours() + new Date().getMinutes() / 60;
                                    const toH = (t: string) => { const [h, m] = t.split(":").map(Number); return h + m / 60; };
                                    const STAFF_SCHEDULE = [
                                        { worker: "장석윤", store: "호텔 운영", start: "08:00", end: "16:00" },
                                        { worker: "공유란", store: "조식당", start: "12:00", end: "21:00" },
                                        { worker: "박인애", store: "더 테라스", start: "07:00", end: "13:00" },
                                        { worker: "이영희", store: "벙커 라운지", start: "09:00", end: "17:00" },
                                        { worker: "최지수", store: "호텔 운영", start: "10:00", end: "19:00" },
                                    ];
                                    const all = [
                                        ...STAFF_SCHEDULE.map((s: { worker: string; store: string; start: string; end: string }) => ({
                                            worker: s.worker, store: s.store, startTime: s.start, endTime: s.end, isDummy: true
                                        })),
                                        ...todayShifts.map((s: any) => ({ worker: s.worker, store: s.store, startTime: s.startTime, endTime: s.endTime, isDummy: false }))
                                    ] as { worker: string; store: string; startTime: string; endTime: string; isDummy: boolean }[];
                                    const onNow = all.filter(s => toH(s.startTime) <= nowH && nowH < toH(s.endTime));
                                    const upcoming = all.filter(s => toH(s.startTime) > nowH);
                                    const done = all.filter(s => toH(s.endTime) <= nowH);
                                    return (
                                        <div className="space-y-3">
                                            {onNow.length > 0 && (
                                                <div>
                                                    <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" /> 현재 근무중
                                                    </p>
                                                    {onNow.map((s, i) => (
                                                        <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 mb-1.5">
                                                            <div>
                                                                <p className="text-[11px] font-black text-slate-800">{s.worker}</p>
                                                                <p className="text-[9px] font-bold text-slate-400">{s.store}</p>
                                                            </div>
                                                            <div className="text-right">
                                                                <p className="text-[10px] font-black text-emerald-700 tabular-nums">{s.startTime} ~ {s.endTime}</p>
                                                                {s.isDummy && <span className="text-[8px] text-slate-300">더미</span>}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                            {upcoming.length > 0 && (
                                                <div>
                                                    <p className="text-[9px] font-black text-amber-500 uppercase tracking-widest mb-1.5">예정</p>
                                                    {upcoming.map((s, i) => (
                                                        <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/50 border border-amber-100 mb-1.5">
                                                            <div>
                                                                <p className="text-[11px] font-black text-slate-700">{s.worker}</p>
                                                                <p className="text-[9px] font-bold text-slate-400">{s.store}</p>
                                                            </div>
                                                            <p className="text-[10px] font-black text-amber-600 tabular-nums">{s.startTime} ~</p>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                            {done.length > 0 && (
                                                <div>
                                                    <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest mb-1.5">퇴근</p>
                                                    {done.map((s, i) => (
                                                        <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 mb-1.5 opacity-50">
                                                            <p className="text-[11px] font-bold text-slate-500">{s.worker}</p>
                                                            <p className="text-[9px] text-slate-400 tabular-nums line-through">{s.startTime} ~ {s.endTime}</p>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                            {all.length === 0 && (
                                                <div className="flex flex-col items-center justify-center py-10 opacity-20">
                                                    <UserCheck size={24} className="mb-2 text-emerald-500" />
                                                    <p className="text-[9px] font-black uppercase tracking-widest text-center">No Shifts Today</p>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()
                            ) : activeNotepadTab === 'work' ? (
                                calendarTasks.length > 0 ? (
                                    calendarTasks.map((task) => (
                                        <div key={task.id} className="p-3 rounded-xl bg-orange-50/30 border border-orange-100 hover:bg-white hover:border-orange-200 transition-all">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="text-[9px] font-black text-orange-600 uppercase tracking-tighter">오늘 업무</span>
                                                <span className="text-[8px] text-slate-400">#CalendarSync</span>
                                            </div>
                                            <p className="font-bold text-slate-800 text-[11px] leading-snug">{task.title}</p>
                                        </div>
                                    ))
                                ) : (
                                    <div className="flex flex-col items-center justify-center py-10 opacity-20">
                                        <Zap size={24} className="mb-2 text-rose-500" />
                                        <p className="text-[9px] font-black uppercase tracking-widest text-center">No Tasks Scheduled</p>
                                    </div>
                                )
                            ) : (
                                memos.length > 0 ? (
                                    memos.map((memo) => (
                                        <div key={memo.id} className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 hover:bg-white hover:border-indigo-100 transition-all group/item">
                                            <p className="font-bold text-slate-800 text-[11px] leading-snug">{memo.content}</p>
                                            <div className="flex items-center gap-2 mt-2">
                                                <Clock size={10} className="text-slate-300" />
                                                <p className="text-[9px] text-slate-400 font-bold">
                                                    {memo.createdAt instanceof Timestamp 
                                                        ? format(memo.createdAt.toDate(), "MM.dd HH:mm") 
                                                        : "Syncing..."}
                                                </p>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="flex flex-col items-center justify-center py-10 opacity-20">
                                        <StickyNote size={24} className="mb-2 text-indigo-600" />
                                        <p className="text-[9px] font-black uppercase tracking-widest text-center">No Recent Memos</p>
                                    </div>
                                )
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
