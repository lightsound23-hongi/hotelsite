"use client";

import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
    Star, ExternalLink, TrendingDown, TrendingUp, 
    Hotel, Building2, MapPin, Calendar, Clock, ArrowRight,
    History as HistoryIcon
} from "lucide-react";
import { 
    AreaChart, Area, XAxis, YAxis, CartesianGrid, 
    Tooltip, ResponsiveContainer 
} from 'recharts';
import { cn } from "@/lib/utils";
import { format, differenceInDays } from "date-fns";
import { getHotelFallback } from "@/lib/hotelUtils";


interface PriceHistoryEntry {
    hotelName: string;
    price: number;
    searchedAt: any;
    checkIn: string;
}

interface HotelTrendCardProps {
    name: string;
    category: string;
    thumbnail: string;
    currentPrice: number;
    prices: {
        yanolja?: number;
    };
    rating: number;
    reviewCount: number;
    originalUrl: string;
    history: PriceHistoryEntry[];
    baselinePrice: number;
    onToggleFavorite: () => void;
}

export function HotelTrendCard({
    name,
    category,
    thumbnail,
    currentPrice,
    prices,
    rating,
    reviewCount,
    originalUrl,
    history,
    baselinePrice,
    onToggleFavorite
}: HotelTrendCardProps) {
    // Process history for chart
    const chartData = useMemo(() => {
        if (!history || history.length === 0) return [];

        // Group by search date (searchedAt) to show trend over time
        const sorted = [...history].sort((a, b) => {
            const dateA = a.searchedAt?.seconds ? a.searchedAt.seconds : new Date(a.searchedAt).getTime() / 1000;
            const dateB = b.searchedAt?.seconds ? b.searchedAt.seconds : new Date(b.searchedAt).getTime() / 1000;
            return dateA - dateB;
        });

        const uniqueMap: Record<string, number> = {};
        sorted.forEach(item => {
            // Get date string from searchedAt (which can be Firestore Timestamp or Date)
            let searchDate: Date;
            if (item.searchedAt?.seconds) {
                searchDate = new Date(item.searchedAt.seconds * 1000);
            } else {
                searchDate = new Date(item.searchedAt);
            }
            
            const dateStr = format(searchDate, 'yyyy-MM-dd');
            uniqueMap[dateStr] = item.price;
        });

        return Object.entries(uniqueMap).map(([date, price]) => ({
            date,
            price,
            displayDate: format(new Date(date), 'MM.dd')
        })).sort((a, b) => a.date.localeCompare(b.date));
    }, [history]);

    // Calculate stats
    const stats = useMemo(() => {
        if (history.length === 0) return null;
        const pricesList = history.map(h => h.price);
        const min = Math.min(...pricesList);
        const max = Math.max(...pricesList);
        const avg = Math.round(pricesList.reduce((a, b) => a + b, 0) / pricesList.length);
        
        return { min, max, avg };
    }, [history]);

    const priceDiff = baselinePrice ? currentPrice - baselinePrice : 0;
    const isLower = priceDiff <= 0;

    return (
        <Card className="border-none shadow-2xl shadow-slate-200/50 bg-white/90 backdrop-blur-md rounded-[32px] overflow-hidden group hover:shadow-indigo-200/50 transition-all duration-500 border border-white">
            {/* Image & Header */}
            <div className="relative h-44 overflow-hidden">
                {(() => {
                    let displayThumbnail = '';
                    if (thumbnail) {
                        if (typeof thumbnail === 'string') {
                            displayThumbnail = thumbnail;
                        } else if (typeof (thumbnail as any) === 'object' && (thumbnail as any).url) {
                            displayThumbnail = (thumbnail as any).url;
                        }
                    }

                    if (displayThumbnail.startsWith('//')) {
                        displayThumbnail = 'https:' + displayThumbnail;
                    }
                    const fallbackImage = getHotelFallback(name);

                    
                    return (
                        <img 
                            src={displayThumbnail || fallbackImage} 
                            alt={name} 
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000"
                            onError={(e) => {
                                (e.target as HTMLImageElement).src = fallbackImage;
                            }}
                        />
                    );
                })()}
                <div className="absolute top-4 right-4 z-10">
                    <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite();
                        }}
                        className="p-2.5 rounded-2xl bg-white/95 backdrop-blur-sm text-amber-500 shadow-xl ring-1 ring-black/5 active:scale-90 transition-all"
                    >
                        <Star className="w-5 h-5 fill-amber-500" />
                    </button>
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 via-black/40 to-transparent">
                    <div className="flex items-center gap-2 mb-1.5">
                        <Badge className="bg-amber-500/20 backdrop-blur-md text-amber-200 border-none text-[9px] font-black px-2 py-0.5">
                            {category || '숙박'}
                        </Badge>
                        <div className="flex items-center gap-1 text-[10px] text-white/70 font-bold">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            {rating.toFixed(1)} ({reviewCount.toLocaleString()})
                        </div>
                    </div>
                    <h3 className="text-white font-black text-lg truncate leading-tight tracking-tight">{name}</h3>
                </div>
            </div>

            <CardContent className="p-5 space-y-5">
                {/* Current Price Comparison */}
                {baselinePrice > 0 && (
                    <div className="flex justify-between items-center bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                        <div className="space-y-0.5">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">실시간 최저가</span>
                            <div className="flex items-baseline gap-1">
                                <h4 className="text-xl font-[1000] text-slate-900 tracking-tighter">{currentPrice.toLocaleString()}</h4>
                                <span className="text-xs font-bold text-slate-500">원</span>
                            </div>
                        </div>
                        
                        <div className="text-right">
                            <Badge className={cn(
                                "font-black text-[10px] px-2 py-1 border-none shadow-sm",
                                isLower ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"
                            )}>
                                {isLower ? <TrendingDown className="w-3 h-3 mr-1 inline" /> : <TrendingUp className="w-3 h-3 mr-1 inline" />}
                                {Math.abs(priceDiff).toLocaleString()}원 차이
                            </Badge>
                            <p className="text-[9px] font-bold text-slate-400 mt-1">전주관광호텔 기준</p>
                        </div>
                    </div>
                )}

                {/* 30-Day Trend Chart */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                        <h5 className="text-[11px] font-black text-slate-900 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-indigo-500" />
                            최근 30일 시세 변동
                        </h5>
                        {stats && (
                            <span className="text-[10px] font-bold text-slate-400">
                                평균 {stats.avg.toLocaleString()}원
                            </span>
                        )}
                    </div>
                    
                    <div className="h-28 w-full bg-slate-50/30 rounded-2xl overflow-hidden py-2">
                        {chartData.length > 1 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData}>
                                    <defs>
                                        <linearGradient id={`grad-${name.replace(/\s+/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis 
                                        dataKey="displayDate" 
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 11, fontWeight: 800, fill: '#94a3b8' }}
                                        dy={5}
                                    />
                                    <YAxis 
                                        hide 
                                        domain={['dataMin - 5000', 'dataMax + 5000']}
                                    />
                                    <Tooltip 
                                        content={({ active, payload, label }) => {
                                            if (active && payload && payload.length) {
                                                return (
                                                    <div className="bg-slate-900/95 backdrop-blur-md text-white px-3 py-1.5 rounded-xl shadow-2xl border border-white/10 ring-1 ring-black/5">
                                                        <div className="text-[8px] font-black uppercase tracking-widest opacity-50 mb-0.5">{label} 숙박가</div>
                                                        <div className="text-xs font-[1000] text-indigo-400">
                                                            {payload[0].value?.toLocaleString()}원
                                                        </div>
                                                    </div>
                                                );
                                            }
                                            return null;
                                        }}
                                    />
                                    <Area 
                                        type="monotone" 
                                        dataKey="price" 
                                        stroke="#6366f1" 
                                        strokeWidth={2.5}
                                        fillOpacity={1} 
                                        fill={`url(#grad-${name.replace(/\s+/g, '')})`}
                                        animationDuration={2000}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full opacity-30 gap-1">
                                <HistoryIcon className="w-6 h-6 text-slate-400" />
                                <span className="text-[9px] font-black">데이터 축적 중...</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Summary Table Section */}
                {stats && (
                    <div className="grid grid-cols-2 gap-2 pb-2">
                        <div className="p-3 bg-indigo-50/30 rounded-2xl border border-indigo-100/50 flex flex-col justify-center">
                            <span className="text-[9px] font-black text-indigo-400 uppercase tracking-tighter mb-1">최고가</span>
                            <p className="text-sm font-black text-slate-800 tracking-tighter">
                                {stats.max.toLocaleString()}<span className="text-[10px] ml-0.5">원</span>
                            </p>
                        </div>
                        <div className="p-3 bg-emerald-50/30 rounded-2xl border border-emerald-100/50 flex flex-col justify-center">
                            <span className="text-[9px] font-black text-emerald-400 uppercase tracking-tighter mb-1">최저가</span>
                            <p className="text-sm font-black text-slate-800 tracking-tighter">
                                {stats.min.toLocaleString()}<span className="text-[10px] ml-0.5">원</span>
                            </p>
                        </div>
                    </div>
                )}

                <div className="pt-4 flex items-center justify-between border-t border-slate-50 mt-2">
                    <div className="flex gap-2">
                        {prices.yanolja && <Badge className="bg-rose-50 text-rose-500 border-rose-100 text-[8px] px-1.5 py-0">야놀자 시세 정보</Badge>}
                    </div>
                    <a 
                        href={originalUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-[10px] font-black text-indigo-500 hover:text-indigo-700 underline flex items-center gap-1 group/link"
                    >
                        예약 사이트 <ArrowRight className="w-3 h-3 group-hover/link:translate-x-0.5 transition-transform" />
                    </a>
                </div>
            </CardContent>
        </Card>
    );
}
