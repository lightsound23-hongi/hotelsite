"use client";

import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
    Calendar, Clock, Home, Users, Info,
    ChevronRight, ArrowUpRight, CheckCircle2,
    CalendarCheck, Stars, Plane
} from "lucide-react";
import { 
    OFFICIAL_ROOM_PRICES, 
    getCurrentSeason, 
    getDayCategory, 
    formatPrice,
    Season,
    DayCategory
} from "@/lib/hotelPriceData";
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { cn } from "@/lib/utils";

export function HotelPriceSummary() {
    const today = new Date();
    const season = getCurrentSeason(today);
    const dayCategory = getDayCategory(today);
    
    const seasonLabel = {
        OFF: '비수기 (12-2월)',
        SEMI: '준성수기 (3-6월, 9-11월)',
        PEAK: '성수기 (7-8월, 연휴)',
        SPECIAL: '특성수기 (추석, 5월 연휴)'
    }[season];

    const dayLabel = {
        MON_THU: '주중 (월-목)',
        FRI: '주말 (금요일)',
        SAT: '주말 (토요일)',
        SUN: '주말 (일요일)'
    }[dayCategory];

    const currentPrices = useMemo(() => {
        return OFFICIAL_ROOM_PRICES.map(room => ({
            name: room.roomType,
            price: room.prices[season][dayCategory],
            roomCount: room.roomCount,
            capacity: room.capacity
        }));
    }, [season, dayCategory]);

    return (
        <Card className="border-none shadow-2xl shadow-indigo-100/50 bg-white/80 backdrop-blur-xl rounded-[32px] overflow-hidden border border-white mb-8">
            <CardHeader className="pb-4 border-b border-indigo-50/50 bg-gradient-to-r from-indigo-50/30 to-purple-50/30">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3.5 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-200">
                            <CalendarCheck className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 mb-0.5">
                                <CardTitle className="text-xl font-black text-slate-900 tracking-tight">오늘의 하모니 객실 요금</CardTitle>
                                <Badge variant="secondary" className="bg-indigo-100 text-indigo-700 hover:bg-indigo-100 border-none font-bold px-2.5">
                                    Official
                                </Badge>
                            </div>
                            <CardDescription className="text-sm font-bold text-slate-500">
                                {format(today, 'yyyy년 MM월 dd일 (EEEE)', { locale: ko })}
                            </CardDescription>
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-3">
                        <div className={cn(
                            "px-4 py-2.5 rounded-2xl flex items-center gap-2.5 shadow-sm border",
                            season === 'PEAK' || season === 'SPECIAL' 
                                ? "bg-rose-50 border-rose-100 text-rose-700" 
                                : "bg-indigo-50 border-indigo-100 text-indigo-700"
                        )}>
                            {season === 'PEAK' || season === 'SPECIAL' ? <Stars className="w-4 h-4" /> : <Plane className="w-4 h-4" />}
                            <span className="text-sm font-black">{seasonLabel}</span>
                        </div>
                        <div className="px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-2xl flex items-center gap-2.5 shadow-sm">
                            <Clock className="w-4 h-4 text-slate-500" />
                            <span className="text-sm font-black text-slate-700">{dayLabel}</span>
                        </div>
                    </div>
                </div>
            </CardHeader>
            
            <CardContent className="p-6 md:p-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                    {currentPrices.map((room, index) => (
                        <div 
                            key={index}
                            className="relative group p-5 bg-white rounded-[24px] border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-indigo-100/50 hover:border-indigo-100 transition-all duration-300"
                        >
                            <div className="flex flex-col gap-3">
                                <span className="text-xs font-black text-slate-400 uppercase tracking-wider">{room.name}</span>
                                <div className="space-y-0.5">
                                    <div className="text-lg font-black text-slate-900 group-hover:text-indigo-600 transition-colors">
                                        {formatPrice(room.price)}
                                    </div>
                                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                                        <Users className="w-3 h-3" />
                                        <span>{room.capacity}</span>
                                        <span className="mx-1 opacity-20">|</span>
                                        <span>{room.roomCount}실</span>
                                    </div>
                                </div>
                            </div>
                            <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                <div className="p-1 px-2 bg-indigo-50 rounded-lg text-[10px] font-black text-indigo-600">
                                    BEST
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
                
                <div className="mt-8 p-4 bg-slate-50/80 rounded-2xl border border-slate-100 flex items-center gap-3">
                    <Info className="w-4 h-4 text-slate-400 shrink-0" />
                    <p className="text-xs font-bold text-slate-500 leading-relaxed">
                        공식 요금표는 공휴일 및 호텔 사정에 따라 변동될 수 있습니다. 
                        자세한 요금 규정은 <span className="text-indigo-600 underline cursor-pointer">우리 호텔 요금표</span> 탭에서 확인하세요.
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}
