"use client";

import React, { useEffect, useState, useMemo } from 'react';
import { 
    LineChart, Line, XAxis, YAxis, CartesianGrid, 
    Tooltip, Legend, ResponsiveContainer, TooltipProps 
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Calendar, Filter, Sparkles, AlertCircle } from "lucide-react";
import { collection, query, where, orderBy, getDocs, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { format, subDays } from 'date-fns';
import { cn } from "@/lib/utils";
import { HotelTrendCard } from './HotelTrendCard';

interface PriceHistoryEntry {
    hotelName: string;
    price: number;
    searchedAt: any;
    isWeekend: boolean;
    checkIn: string;
    rating?: number;
    reviewCount?: number;
}

interface ChartDataPoint {
    date: string;
    [hotelName: string]: string | number | boolean;
}

interface PriceHistoryChartProps {
    userId?: string;
    data?: PriceHistoryEntry[];
    baselinePrice?: number;
}

export function PriceHistoryChart({ userId, data: propData, baselinePrice: propBaseline }: PriceHistoryChartProps) {
    const [history, setHistory] = useState<PriceHistoryEntry[]>([]);
    const [favoritesMetadata, setFavoritesMetadata] = useState<Record<string, any>>({});
    const [loading, setLoading] = useState(true);
    const [selectedHotels, setSelectedHotels] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [baselinePrice, setBaselinePrice] = useState<number>(0);

    useEffect(() => {
        if (propData) {
            setHistory(propData);
            if (propBaseline !== undefined) setBaselinePrice(propBaseline);
            
            // Auto-select hotels from provided data
            const hotelsInData = Array.from(new Set(propData.map(h => h.hotelName)));
            setSelectedHotels(hotelsInData);
            setLoading(false);
            return;
        }

        const fetchHistory = async () => {
            if (!userId) return;
            setLoading(true);
            try {
                // 1. Get baseline and favorites
                const savedBaseline = localStorage.getItem('hc_baseline');
                if (savedBaseline) setBaselinePrice(Number(savedBaseline));

                const favQ = query(collection(db, 'hotel_favorites'), where('userId', '==', userId));
                const favSnapshot = await getDocs(favQ);
                const metadata: Record<string, any> = {};
                const favHotelNames: string[] = [];
                
                favSnapshot.docs.forEach(doc => {
                    const data = doc.data();
                    metadata[data.hotelName] = data;
                    favHotelNames.push(data.hotelName);
                });
                
                setFavoritesMetadata(metadata);

                if (favHotelNames.length === 0) {
                    setHistory([]);
                    setLoading(false);
                    return;
                }

                // 2. Fetch history (Last 30 days)
                const q = query(
                    collection(db, 'price_history'),
                    where('searchedAt', '>=', subDays(new Date(), 30)),
                    orderBy('searchedAt', 'desc')
                );
                
                const snapshot = await getDocs(q);
                const data: PriceHistoryEntry[] = [];
                snapshot.forEach(doc => {
                    const entry = doc.data() as PriceHistoryEntry;
                    if (favHotelNames.includes(entry.hotelName)) {
                        data.push(entry);
                    }
                });
                
                setHistory(data);
                
                // Pre-select top favorites from favorites list (instead of just history)
                // This ensures newly added favorites appear immediately even if they don't have history yet
                setSelectedHotels(favHotelNames.slice(0, 5));
            } catch (err: any) {
                console.error("Error fetching price history:", err);
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchHistory();
    }, [userId, propData, propBaseline]);

    // Calculate aggregate trend data for the summary table
    const hotelAggregateStats = useMemo(() => {
        const stats: Record<string, { 
            name: string; 
            current: number; 
            avg: number; 
            min: number; 
            max: number; 
            trend: 'up' | 'down' | 'stable';
            change: number;
        }> = {};

        selectedHotels.forEach(name => {
            const hotelHistory = history.filter(h => h.hotelName === name).sort((a, b) => b.searchedAt - a.searchedAt);
            if (hotelHistory.length === 0) return;

            const prices = hotelHistory.map(h => h.price);
            const current = hotelHistory[0].price;
            const prev = hotelHistory.length > 1 ? hotelHistory[1].price : current;
            const avg = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);
            const min = Math.min(...prices);
            const max = Math.max(...prices);
            
            const change = current - prev;
            const trend = change > 0 ? 'up' : change < 0 ? 'down' : 'stable';

            stats[name] = { name, current, avg, min, max, trend, change };
        });

        return Object.values(stats);
    }, [history, selectedHotels]);

    const chartData = useMemo(() => {
        // Group by search date (searchedAt) for better visualization of daily market movement
        const dateMap: Record<string, ChartDataPoint> = {};
        
        history.forEach(item => {
            if (!selectedHotels.includes(item.hotelName)) return;
            
            let searchDate: Date;
            if (item.searchedAt?.seconds) {
                searchDate = new Date(item.searchedAt.seconds * 1000);
            } else {
                searchDate = new Date(item.searchedAt);
            }
            
            const dateStr = format(searchDate, 'yyyy-MM-dd');
            if (!dateMap[dateStr]) {
                dateMap[dateStr] = { 
                    date: dateStr,
                    displayDate: format(searchDate, 'MM.dd')
                };
            }
            
            // If multiple records per day, keep the latest search results
            // (Assumes history is already somewhat sorted or we're fine with overrides)
            dateMap[dateStr][item.hotelName] = item.price;
        });

        return Object.values(dateMap).sort((a, b) => a.date.localeCompare(b.date));
    }, [history, selectedHotels]);

    const hotels = useMemo(() => {
        const names = Array.from(new Set(history.map(h => h.hotelName)));
        return names.sort();
    }, [history]);

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            // label is likely the full ISO date string from the database (e.g., "2026-03-31")
            let displayDate = label;
            try {
                const date = new Date(label);
                displayDate = `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
            } catch (e) {
                displayDate = label;
            }

            return (
                <div className="bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-2xl p-4 shadow-2xl ring-1 ring-black/20 min-w-[200px]">
                    <div className="flex items-center gap-2 mb-3 border-b border-white/5 pb-2">
                        <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                        <span className="text-xs font-black text-slate-400 tracking-tighter uppercase">{displayDate}</span>
                    </div>
                    <div className="space-y-2.5">
                        {payload.map((entry: any, index: number) => (
                            <div key={index} className="flex items-center justify-between gap-4 group">
                                <div className="flex items-center gap-2">
                                    <div 
                                        className="w-1.5 h-1.5 rounded-full shadow-[0_0_8px_rgba(0,0,0,0.5)]" 
                                        style={{ backgroundColor: entry.color }} 
                                    />
                                    <span className="text-[11px] font-bold text-slate-300 group-hover:text-white transition-colors">{entry.name}</span>
                                </div>
                                <span className="text-sm font-[1000] text-white tabular-nums">
                                    {entry.value.toLocaleString()}원
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        return null;
    };

    if (loading) {
        return (
            <Card className="border-none shadow-xl bg-white/50 backdrop-blur-sm h-[450px] flex items-center justify-center">
                <div className="flex flex-col items-center gap-4 text-slate-400">
                    <div className="w-12 h-12 rounded-full border-4 border-slate-100 border-t-indigo-600 animate-spin" />
                    <p className="font-black text-sm">Analyzing trend data...</p>
                </div>
            </Card>
        );
    }

    if (history.length === 0) {
        return (
            <Card className="border-none shadow-xl bg-white/50 backdrop-blur-sm h-[400px] flex items-center justify-center">
                <div className="flex flex-col items-center gap-4 opacity-40 max-w-sm text-center">
                    <div className="p-6 bg-slate-100 rounded-full">
                        <TrendingUp className="w-12 h-12 text-slate-400" />
                    </div>
                    <h3 className="font-black text-lg text-slate-900">No records analyzed yet</h3>
                    <p className="text-xs font-medium text-slate-500">
                        History is automatically recorded when you search for prices,<br />and you can check price trends by date here.
                    </p>
                </div>
            </Card>
        );
    }

    const COLORS = ['#047857', '#10b981', '#f59e0b', '#ef4444', '#44403c', '#ec4899'];

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-amber-500 rounded-2xl shadow-lg shadow-amber-100">
                        <TrendingUp className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-[900] text-slate-900 tracking-tight">Price Change Trends</h2>
                        <p className="text-xs font-bold text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <Sparkles className="w-3 h-3 text-amber-500" />
                            Market analysis based on accumulated data (By Search Date)
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    {selectedHotels.map((name, idx) => (
                        <Badge 
                            key={name}
                            className="bg-white border-slate-200 text-slate-600 font-bold px-3 py-1.5 rounded-xl flex items-center gap-2"
                        >
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                            {name}
                            <button onClick={() => setSelectedHotels(prev => prev.filter(h => h !== name))} className="hover:text-rose-500 ml-1">×</button>
                        </Badge>
                    ))}
                </div>
            </div>

            <Card className="border-none shadow-2xl shadow-indigo-100/30 bg-white overflow-hidden rounded-[40px]">
                <CardHeader className="border-b border-slate-50 pb-6">
                    <div className="flex flex-col md:flex-row justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <Badge className="bg-indigo-500 text-white border-none px-2 py-0.5 rounded-lg font-black text-[9px]">OVERVIEW</Badge>
                                <CardTitle className="text-lg font-black text-slate-800">통합 가격 변동 추이</CardTitle>
                            </div>
                            <CardDescription className="text-xs font-bold text-slate-400">선택된 업체들의 시세를 한눈에 비교합니다.</CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                             <select 
                                className="h-9 px-3 rounded-xl bg-slate-50 border-none text-[11px] font-black focus:ring-2 focus:ring-amber-500/20 outline-none w-[200px]"
                                onChange={(e) => {
                                    if (e.target.value && !selectedHotels.includes(e.target.value)) {
                                        setSelectedHotels(prev => [...prev, e.target.value]);
                                    }
                                }}
                                value=""
                            >
                                <option value="">분석할 업체 추가...</option>
                                {hotels.filter(h => !selectedHotels.includes(h)).map(h => (
                                    <option key={h} value={h}>{h}</option>
                                ))}
                            </select>
                            <Badge className="bg-indigo-50 text-indigo-600 border-none px-3 py-1.5 h-9 rounded-xl font-black text-[10px]">
                                {chartData.length} 데이터 포인트
                            </Badge>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-8">
                    {/* Summary Table for Quick Trends */}
                    <div className="mb-8 overflow-hidden rounded-2xl border border-slate-100 shadow-sm">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50">
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">분석 업체명</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">현재가</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">평균가</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">변동폭</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right pr-6">상태</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {hotelAggregateStats.length > 0 ? (
                                    hotelAggregateStats.map((stat, idx) => (
                                        <tr key={stat.name} className="hover:bg-slate-50/30 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                                                    <span className="text-sm font-black text-slate-700">{stat.name}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center font-black text-slate-900 text-sm">
                                                {stat.current.toLocaleString()}원
                                            </td>
                                            <td className="px-6 py-4 text-center font-bold text-slate-400 text-xs">
                                                {stat.avg.toLocaleString()}원
                                            </td>
                                            <td className="px-6 py-4 text-center font-black">
                                                <div className={cn(
                                                    "flex items-center justify-center gap-1 text-xs",
                                                    stat.trend === 'up' ? "text-rose-500" : stat.trend === 'down' ? "text-emerald-500" : "text-slate-400"
                                                )}>
                                                    {stat.trend === 'up' ? <TrendingUp className="w-3 h-3" /> : stat.trend === 'down' ? <TrendingDown className="w-3 h-3" /> : null}
                                                    {Math.abs(stat.change).toLocaleString()}원
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right pr-6">
                                                <Badge className={cn(
                                                    "text-[9px] font-black border-none",
                                                    stat.trend === 'up' ? "bg-rose-50 text-rose-500" : stat.trend === 'down' ? "bg-emerald-50 text-emerald-500" : "bg-slate-50 text-slate-400"
                                                )}>
                                                    {stat.trend === 'up' ? "상승" : stat.trend === 'down' ? "하락" : "보합"}
                                                </Badge>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-8 text-center text-slate-300 italic text-xs">
                                            데이터를 분석 중입니다...
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis 
                                    dataKey="displayDate" 
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 10, fontWeight: 800, fill: '#94a3b8' }}
                                    dy={10}
                                />
                                <YAxis 
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 10, fontWeight: 800, fill: '#94a3b8' }}
                                    tickFormatter={(value) => `${(value / 1000).toLocaleString()}k`}
                                />
                                <Tooltip content={<CustomTooltip />} />
                                <Legend 
                                    verticalAlign="top" 
                                    align="right" 
                                    iconType="circle"
                                    wrapperStyle={{ 
                                        paddingBottom: '30px',
                                        fontSize: '11px',
                                        fontWeight: 900
                                    }}
                                />
                                {selectedHotels.map((hotel, index) => (
                                    <Line
                                        key={hotel}
                                        type="monotone"
                                        dataKey={hotel}
                                        stroke={COLORS[index % COLORS.length]}
                                        strokeWidth={3}
                                        dot={false}
                                        activeDot={{ r: 6, strokeWidth: 0 }}
                                        animationDuration={1500}
                                        name={hotel}
                                    />
                                ))}
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </CardContent>
            </Card>

            <div className="flex flex-col gap-6">
                <div className="flex items-center gap-3 px-2">
                    <div className="w-1.5 h-8 bg-indigo-500 rounded-full shadow-lg shadow-indigo-100"></div>
                    <h2 className="text-xl font-black text-slate-900 tracking-tight">
                        업체별 상세 분석 카드 <span className="text-indigo-600 ml-1">{selectedHotels.length}</span>
                    </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {selectedHotels.map((hotelName) => {
                        const meta = favoritesMetadata[hotelName] || {};
                        const hotelHistory = history.filter(h => h.hotelName === hotelName);
                        const latestEntry = hotelHistory[0];
                        
                        return (
                            <HotelTrendCard
                                key={hotelName}
                                name={hotelName}
                                category={meta.category || '호텔'}
                                thumbnail={meta.thumbnail || ''}
                                currentPrice={latestEntry?.price || 0}
                                prices={{}} // Detailed prices not needed here
                                rating={latestEntry?.rating || 0}
                                reviewCount={latestEntry?.reviewCount || 0}
                                originalUrl="#" // Search doesn't provide URL here easily
                                history={hotelHistory}
                                baselinePrice={baselinePrice}
                                onToggleFavorite={() => {}} // Disabled in history view
                            />
                        );
                    })}
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="border-none shadow-lg bg-amber-50/50 border border-amber-100">
                    <CardContent className="p-6 flex items-start gap-4">
                        <div className="p-3 bg-white rounded-2xl shadow-sm">
                            <AlertCircle className="w-5 h-5 text-amber-500" />
                        </div>
                        <div className="space-y-1">
                            <h4 className="font-black text-sm text-amber-900">가격 변동 알림 설정</h4>
                            <p className="text-xs font-medium text-amber-700 leading-relaxed">
                                즐겨찾기 업체의 가격이 평균가 대비 15% 이상 하락할 경우 실시간 대시보드에 알림이 표시됩니다.
                            </p>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-none shadow-lg bg-indigo-50/50 border border-indigo-100">
                    <CardContent className="p-6 flex items-start gap-4">
                        <div className="p-3 bg-white rounded-2xl shadow-sm">
                            <Filter className="w-5 h-5 text-indigo-500" />
                        </div>
                        <div className="space-y-1">
                            <h4 className="font-black text-sm text-indigo-900">고급 분석 필터</h4>
                            <p className="text-xs font-medium text-indigo-700 leading-relaxed">
                                주중/주말 필터를 적용하여 요일별 시세 변화를 더욱 명확하게 분석할 수 있습니다. (준비 중)
                            </p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
