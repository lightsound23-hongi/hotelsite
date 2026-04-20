"use client";
import React, { useState, useEffect } from 'react';
import { db } from '@/lib/firebase/config';
import { collection, query, where, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { TrendingUp, ShoppingBag, Clock, Star, DollarSign, Users, Calendar, ChevronRight, List } from 'lucide-react';
import { getBusinessDateString, getBusinessDayBounds } from '@/lib/utils/businessDay';
import { cn } from '@/lib/utils';
import AdminModal from './AdminModal';

interface SaleRecord { totalAmount: number; finalAmount?: number; paidAt: any; items: any[]; tableId: string; businessDate?: string; }

export default function AdminHome() {
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() - 6);
        return d.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
    
    const [todaySales, setTodaySales] = useState(0);
    const [todayOrders, setTodayOrders] = useState(0);
    const [weekSales, setWeekSales] = useState<{day:string;date:string;amount:number}[]>([]);
    const [topByOrders, setTopByOrders] = useState<{name:string;count:number;revenue:number}[]>([]);
    const [topByRevenue, setTopByRevenue] = useState<{name:string;count:number;revenue:number}[]>([]);
    const [avgTicket, setAvgTicket] = useState(0);
    const [peakHour, setPeakHour] = useState('');
    const [growthRate, setGrowthRate] = useState(0);
    const [rotationRate, setRotationRate] = useState(0);
    const [todayStats, setTodayStats] = useState({ sales: 0, orders: 0, occupiedTables: 0 });
    const [todayDataList, setTodayDataList] = useState<SaleRecord[]>([]);
    const [showTodayDetails, setShowTodayDetails] = useState(false);

    useEffect(() => { fetchData(); }, [startDate, endDate]);

    const fetchData = async () => {
        const start = new Date(startDate);
        start.setHours(0,0,0,0);
        const end = new Date(endDate);
        end.setHours(23,59,59,999);

        // Previous period for growth comparison
        const diff = end.getTime() - start.getTime();
        const prevStart = new Date(start.getTime() - diff - 86400000);
        const prevEnd = new Date(start.getTime() - 86400000);

        const snap = await getDocs(query(collection(db, "pos_bunker_sales"), orderBy("paidAt", "desc")));
        const allSales: SaleRecord[] = snap.docs.map(d => d.data() as SaleRecord);

        // Filter current period
        const periodData = allSales.filter(s => {
            const pd = s.paidAt?.toDate();
            return pd >= start && pd <= end;
        });

        const totalSales = periodData.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
        setTodaySales(totalSales);
        setTodayOrders(periodData.length);
        setAvgTicket(periodData.length > 0 ? Math.round(totalSales / periodData.length) : 0);

        // Growth rate
        const prevPeriodData = allSales.filter(s => {
            const pd = s.paidAt?.toDate();
            return pd >= prevStart && pd <= prevEnd;
        });
        const prevSales = prevPeriodData.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
        const growth = prevSales > 0 ? ((totalSales - prevSales) / prevSales) * 100 : 100;
        setGrowthRate(Math.round(growth));

        // Peak hour
        const hourMap: Record<number, number> = {};
        periodData.forEach(s => { 
            const h = s.paidAt?.toDate().getHours(); 
            hourMap[h] = (hourMap[h]||0)+1; 
        });
        const peak = Object.entries(hourMap).sort((a,b) => b[1]-a[1])[0];
        setPeakHour(peak ? `${peak[0]}시` : '-');

        // Rotation rate (Orders per day per estimated 10 tables)
        const daysDiff = Math.ceil(diff / (1000 * 60 * 60 * 24)) || 1;
        setRotationRate(Number((periodData.length / daysDiff / 10).toFixed(1)));

        // Trend Data (영업일 기준)
        const trend: {day:string;date:string;amount:number}[] = [];
        for (let i = 0; i < daysDiff; i++) {
            const d = new Date(start); d.setDate(d.getDate() + i);
            const dStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
            const { start: bizStart, end: bizEnd } = getBusinessDayBounds(dStr);
            const dayName = ['일','월','화','수','목','금','토'][d.getDay()];
            const amt = allSales.filter(s => {
                if (s.businessDate) return s.businessDate === dStr;
                const pd = s.paidAt?.toDate();
                return pd >= bizStart && pd <= bizEnd;
            }).reduce((sum,s)=>sum+(s.finalAmount??s.totalAmount??0),0);
            trend.push({ day: dayName, date: dStr, amount: amt });
        }
        setWeekSales(trend);

        // Top items
        const itemMap: Record<string, {count:number;revenue:number}> = {};
        periodData.forEach(s => s.items?.forEach((it:any) => {
            if (!itemMap[it.name]) itemMap[it.name] = {count:0,revenue:0};
            itemMap[it.name].count += it.quantity || 1;
            itemMap[it.name].revenue += (it.price||0) * (it.quantity||1);
        }));
        const sortedByOrders = Object.entries(itemMap).sort((a,b) => b[1].count - a[1].count).slice(0,5);
        setTopByOrders(sortedByOrders.map(([name, v]) => ({ name, ...v })));

        const sortedByRevenue = Object.entries(itemMap).sort((a,b) => b[1].revenue - a[1].revenue).slice(0,5);
        setTopByRevenue(sortedByRevenue.map(([name, v]) => ({ name, ...v })));

        // Today's specific stats (영업일 기준 새벽 3시 마감)
        const { start: todayBizStart, end: todayBizEnd } = getBusinessDayBounds(getBusinessDateString());
        const todayData = allSales.filter(s => {
            const pd = s.paidAt?.toDate();
            return pd >= todayBizStart && pd <= todayBizEnd;
        });

        // Live table count
        const tablesSnap = await getDocs(collection(db, "pos_bunker_tables"));
        const occupiedCount = tablesSnap.docs.filter(d => d.data().orderId).length;

        setTodayStats({
            sales: todayData.reduce((sum, s) => sum + (s.totalAmount || 0), 0),
            orders: todayData.length,
            occupiedTables: occupiedCount
        });
        setTodayDataList(todayData);
    };

    const maxTrend = Math.max(...weekSales.map(w=>w.amount), 1);

    // SVG Line Chart calculation with padding to prevent clipping
    const chartWidth = 600;
    const chartHeight = 160;
    const paddingX = 40;
    const paddingY = 40;
    
    const points = weekSales.map((w, i) => {
        const x = paddingX + (i / (weekSales.length - 1 || 1)) * (chartWidth - paddingX * 2);
        const y = (chartHeight - paddingY) - (w.amount / maxTrend) * (chartHeight - paddingY * 2);
        return `${x},${y}`;
    }).join(' ');

    return (
        <div className="space-y-4 max-h-[calc(100vh-120px)] overflow-y-auto pr-2 no-scrollbar">
            {/* Real-time Today Status - Most Prominent */}
            <div className="grid grid-cols-3 gap-4">
                <div className="bg-indigo-600 rounded-3xl p-5 text-white shadow-lg shadow-indigo-100 flex items-center justify-between group overflow-hidden relative">
                    <div className="relative z-10 w-full">
                        <div className="flex items-center justify-between mb-1">
                            <p className="text-[10px] font-black text-indigo-200 uppercase tracking-widest">오늘 총 매출액</p>
                            <button 
                                onClick={() => setShowTodayDetails(true)}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white text-[10px] font-black text-white hover:text-indigo-600 transition-all border border-white/10"
                            >
                                <List size={10} /> 상세
                            </button>
                        </div>
                        <p className="text-2xl font-black tabular-nums">₩{todayStats.sales.toLocaleString()}</p>
                    </div>
                    <div className="absolute right-[-10px] bottom-[-10px] opacity-10 rotate-12 transition-transform group-hover:scale-110 pointer-events-none">
                        <DollarSign size={80} />
                    </div>
                </div>
                <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">오늘 주문 건수</p>
                        <p className="text-2xl font-black text-slate-900 tabular-nums">{todayStats.orders}건</p>
                    </div>
                    <div className="w-12 h-12 bg-emerald-50 text-emerald-500 rounded-2xl flex items-center justify-center">
                        <ShoppingBag size={24} />
                    </div>
                </div>
                <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">현재 이용 중 테이블</p>
                        <p className="text-2xl font-black text-slate-900 tabular-nums">{todayStats.occupiedTables}개</p>
                    </div>
                    <div className="w-12 h-12 bg-amber-50 text-amber-500 rounded-2xl flex items-center justify-center">
                        <Users size={24} />
                    </div>
                </div>
            </div>

            {/* Header & Date Picker */}
            <div className="flex items-center justify-between bg-white rounded-3xl border border-slate-100 py-3 px-5 shadow-sm">
                <div>
                    <h2 className="text-base font-black text-slate-900 tracking-tight">통계 기간 설정</h2>
                </div>
                <div className="flex items-center gap-3 bg-slate-50 p-1 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-2 px-2">
                        <Calendar size={12} className="text-slate-400" />
                        <input 
                            type="date" 
                            value={startDate} 
                            onChange={(e) => setStartDate(e.target.value)}
                            className="bg-transparent text-xs font-bold text-slate-600 outline-none"
                        />
                        <span className="text-slate-300">~</span>
                        <input 
                            type="date" 
                            value={endDate} 
                            onChange={(e) => setEndDate(e.target.value)}
                            className="bg-transparent text-xs font-bold text-slate-600 outline-none"
                        />
                    </div>
                </div>
            </div>

            {/* KPI Cards Row - Compact */}
            <div className="grid grid-cols-4 gap-4">
                {[
                    { label: '기간내 총매출', value: `₩${todaySales.toLocaleString()}`, subValue: `${growthRate > 0 ? '+' : ''}${growthRate}%`, icon: DollarSign, color: 'from-indigo-500 to-blue-600', iconBg: 'bg-indigo-500' },
                    { label: '주문 건수', value: `${todayOrders}건`, subValue: '기간 합계', icon: ShoppingBag, color: 'from-emerald-500 to-teal-600', iconBg: 'bg-emerald-500' },
                    { label: '평균 객단가', value: `₩${avgTicket.toLocaleString()}`, subValue: '주문당 평균', icon: TrendingUp, color: 'from-amber-500 to-orange-600', iconBg: 'bg-amber-500' },
                    { label: '테이블 회전율', value: `${rotationRate}`, subValue: '일평균 (추정)', icon: Clock, color: 'from-rose-500 to-pink-600', iconBg: 'bg-rose-500' },
                ].map((kpi, i) => (
                    <div key={i} className="relative overflow-hidden rounded-2xl bg-white border border-slate-100 p-4 shadow-sm group hover:shadow-md transition-all">
                        <div className="flex justify-between items-start mb-2">
                            <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center text-white", kpi.iconBg)}>
                                <kpi.icon size={16} />
                            </div>
                            <span className={cn(
                                "text-[9px] font-black px-1.5 py-0.5 rounded-lg",
                                kpi.subValue.startsWith('+') ? "bg-emerald-50 text-emerald-600" : 
                                kpi.subValue.startsWith('-') ? "bg-rose-50 text-rose-600" : "bg-slate-50 text-slate-500"
                            )}>
                                {kpi.subValue}
                            </span>
                        </div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{kpi.label}</p>
                        <p className="text-lg font-black text-slate-900 tracking-tight">{kpi.value}</p>
                    </div>
                ))}
            </div>

            {/* Charts Row - 2:1:1 Layout */}
            <div className="grid grid-cols-4 gap-4">
                {/* Revenue Trend Chart (50% - col-span-2) */}
                <div className="col-span-2 bg-white rounded-3xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">매출 변화 추이</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-lg shadow-indigo-200" />
                            <span className="text-[10px] font-bold text-slate-600">일별 매출</span>
                        </div>
                    </div>

                    <div className="relative h-48">
                        {/* SVG Line Chart Overlay */}
                        <div className="absolute inset-0 pointer-events-none pb-8">
                            <svg width="100%" height="100%" viewBox={`0 0 ${chartWidth} ${chartHeight}`} preserveAspectRatio="none">
                                <defs>
                                    <linearGradient id="lineGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#6366f1" stopOpacity="0.1" />
                                        <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
                                    </linearGradient>
                                </defs>
                                <path
                                    d={`M ${paddingX},${chartHeight-paddingY} L ${points} L ${chartWidth-paddingX},${chartHeight-paddingY} Z`}
                                    fill="url(#lineGradient)"
                                />
                                <path
                                    d={`M ${points}`}
                                    fill="none"
                                    stroke="#6366f1"
                                    strokeWidth="4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                                {weekSales.map((w, i) => {
                                    const x = paddingX + (i / (weekSales.length - 1 || 1)) * (chartWidth - paddingX * 2);
                                    const y = (chartHeight - paddingY) - (w.amount / maxTrend) * (chartHeight - paddingY * 2);
                                    return (
                                        <g key={i}>
                                            <circle cx={x} cy={y} r="5" fill="white" stroke="#4f46e5" strokeWidth="3" />
                                            <text x={x} y={y - 12} textAnchor="middle" className="fill-indigo-600 text-[10px] font-black">
                                                {w.amount >= 10000 ? `${(w.amount/10000).toFixed(0)}만` : w.amount.toLocaleString()}
                                            </text>
                                        </g>
                                    );
                                })}
                            </svg>
                        </div>

                        {/* X-Axis Labels */}
                        <div className="absolute bottom-0 inset-x-0 flex justify-between px-6 pt-2 border-t border-slate-50">
                            {weekSales.map((w, i) => (
                                <div key={i} className="flex flex-col items-center">
                                    <span className="text-[10px] font-black text-slate-900">{w.day}</span>
                                    <span className="text-[8px] font-bold text-slate-400">{w.date.split('-').slice(2).join('/')}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Top By Orders (25%) */}
                <div className="bg-white rounded-3xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-center gap-2 mb-4 text-emerald-500">
                        <ShoppingBag size={12} />
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">인기 (건수)</p>
                    </div>
                    <div className="space-y-3">
                        {topByOrders.map((item, i) => (
                            <div key={i} className="flex items-center gap-3">
                                <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-black text-white shadow-sm shrink-0",
                                    i === 0 ? "bg-emerald-500" : i === 1 ? "bg-emerald-400" : i === 2 ? "bg-emerald-300" : "bg-slate-100 text-slate-400"
                                )}>
                                    {i+1}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-black text-slate-800 truncate">{item.name}</p>
                                    <p className="text-[9px] font-bold text-slate-400">{item.count}건</p>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="text-[11px] font-black text-slate-900 tabular-nums">₩{(item.revenue/10000).toFixed(1)}만</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Top By Revenue (25%) */}
                <div className="bg-white rounded-3xl border border-slate-100 p-5 shadow-sm">
                    <div className="flex items-center gap-2 mb-4 text-indigo-500">
                        <DollarSign size={12} />
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">수익 (실적)</p>
                    </div>
                    <div className="space-y-3">
                        {topByRevenue.map((item, i) => (
                            <div key={i} className="flex items-center gap-3">
                                <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-black text-white shadow-sm shrink-0",
                                    i === 0 ? "bg-indigo-600" : i === 1 ? "bg-indigo-500" : i === 2 ? "bg-indigo-400" : "bg-slate-100 text-slate-400"
                                )}>
                                    {i+1}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-black text-slate-800 truncate">{item.name}</p>
                                    <p className="text-[9px] font-bold text-slate-400">{item.count}건</p>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="text-[11px] font-black text-indigo-600 tabular-nums">₩{(item.revenue/10000).toFixed(1)}만</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Today's Sales Details Modal */}
            <AdminModal 
                isOpen={showTodayDetails} 
                onClose={() => setShowTodayDetails(false)} 
                title="오늘 매출 상세 내역"
            >
                <div className="max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                    {todayDataList.length === 0 ? (
                        <div className="py-20 text-center text-slate-300 font-bold">오늘 거래 내역이 없습니다</div>
                    ) : (
                        <div className="space-y-3">
                            {todayDataList.map((sale, i) => (
                                <div key={i} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 hover:border-indigo-200 transition-all">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-2">
                                            <span className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center text-xs font-black">
                                                {sale.tableId}
                                            </span>
                                            <span className="text-sm font-black text-slate-900">
                                                {sale.paidAt?.toDate().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        </div>
                                        <p className="text-sm font-black text-indigo-600">₩{sale.totalAmount?.toLocaleString()}</p>
                                    </div>
                                    <div className="bg-white rounded-xl p-3 border border-slate-100 flex flex-wrap gap-x-4 gap-y-2">
                                        {sale.items?.map((item: any, idx: number) => (
                                            <div key={idx} className="flex items-center gap-2">
                                                <span className="text-xs font-bold text-slate-700">{item.name}</span>
                                                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500">x{item.quantity}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <div className="mt-6 flex justify-end">
                    <button 
                        onClick={() => setShowTodayDetails(false)}
                        className="px-6 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors"
                    >
                        닫기
                    </button>
                </div>
            </AdminModal>
        </div>
    );
}
