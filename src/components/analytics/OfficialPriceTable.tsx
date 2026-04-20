"use client";

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import { 
    OFFICIAL_ROOM_PRICES, 
    formatPrice,
    Season,
    DayCategory
} from "@/lib/hotelPriceData";
import { 
    Calendar, Sun, Snowflake, Leaf, Flower2, 
    Info, Building2, Users, Receipt, Gem
} from "lucide-react";
import { cn } from "@/lib/utils";

const SEASONS: { id: Season, label: string, months: string, icon: any, color: string }[] = [
    { id: 'OFF', label: '비수기', months: '12월 ~ 2월', icon: Snowflake, color: 'text-blue-500 bg-blue-50 border-blue-100' },
    { id: 'SEMI', label: '준성수기', months: '3~6월, 9~11월', icon: Leaf, color: 'text-emerald-500 bg-emerald-50 border-emerald-100' },
    { id: 'PEAK', label: '성수기', months: '7~8월, 연휴', icon: Sun, color: 'text-orange-500 bg-orange-50 border-orange-100' },
    { id: 'SPECIAL', label: '특성수기', months: '추석, 5월 연휴', icon: Gem, color: 'text-purple-500 bg-purple-50 border-purple-100' },
];

const DAY_CATEGORIES: { id: DayCategory, label: string }[] = [
    { id: 'MON_THU', label: '월~목' },
    { id: 'FRI', label: '금요일' },
    { id: 'SAT', label: '토요일' },
    { id: 'SUN', label: '일요일' },
];

export function OfficialPriceTable() {
    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Header info */}
            <div className="flex flex-col gap-4 px-2">
                <div className="flex items-center gap-3">
                    <div className="w-1.5 h-8 bg-indigo-600 rounded-full shadow-lg shadow-indigo-100"></div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight italic">
                        SEASONAL PRICING <span className="text-indigo-600 ml-1">POLICY</span>
                    </h2>
                </div>
                <p className="text-sm font-bold text-slate-500 leading-relaxed max-w-2xl">
                    전주관광호텔의 시즌별 공식 요금 체계입니다. 
                    시장 상황 및 특별 이벤트 기간에 따라 요금이 조정될 수 있으며, 
                    <span className="text-indigo-600 ml-1">세금 및 봉사료가 포함된 최종 금액</span>입니다.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-12">
                {SEASONS.map((season) => {
                    const Icon = season.icon;
                    return (
                        <Card key={season.id} className="border-none shadow-2xl shadow-slate-200/50 bg-white/90 backdrop-blur-md rounded-[40px] overflow-hidden border border-white group">
                            <CardHeader className="pb-2 p-8">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                    <div className="flex items-center gap-5">
                                        <div className={cn("p-4 rounded-2xl shadow-sm transition-transform duration-500 group-hover:scale-110", season.color)}>
                                            <Icon className="w-8 h-8" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-3 mb-1">
                                                <CardTitle className="text-2xl font-black text-slate-900">{season.label}</CardTitle>
                                                <Badge variant="outline" className="border-slate-200 text-slate-500 font-black px-3 py-1">
                                                    {season.months}
                                                </Badge>
                                            </div>
                                            <CardDescription className="text-sm font-bold text-slate-500 flex items-center gap-2">
                                                <Info className="w-3.5 h-3.5" />
                                                표준 요금 대비 할인/할증률이 적용된 기간입니다.
                                            </CardDescription>
                                        </div>
                                    </div>
                                    
                                    <div className="flex items-center gap-3 bg-slate-50/50 p-2 rounded-2xl border border-slate-100">
                                        {DAY_CATEGORIES.map(day => (
                                            <div key={day.id} className="px-3 py-1.5 text-[11px] font-black text-slate-400 border border-slate-100 bg-white rounded-xl shadow-sm">
                                                {day.label}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </CardHeader>
                            
                            <CardContent className="p-8 pt-4">
                                <div className="overflow-hidden rounded-[32px] border border-slate-100 bg-slate-50/30">
                                    <Table>
                                        <TableHeader className="bg-slate-100/50">
                                            <TableRow className="hover:bg-transparent border-none">
                                                <TableHead className="py-6 px-8 text-xs font-black text-slate-600 uppercase tracking-widest border-r border-slate-200/50">객실 유형</TableHead>
                                                <TableHead className="py-6 px-8 text-xs font-black text-slate-600 uppercase tracking-widest border-r border-slate-200/50">옵션/인원</TableHead>
                                                {DAY_CATEGORIES.map(day => (
                                                    <TableHead key={day.id} className="py-6 px-8 text-xs font-black text-slate-600 text-center uppercase tracking-widest">
                                                        {day.label}
                                                    </TableHead>
                                                ))}
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {OFFICIAL_ROOM_PRICES.map((room, idx) => (
                                                <TableRow key={room.id} className={cn(
                                                    "group/row hover:bg-white transition-colors border-slate-100",
                                                    idx === OFFICIAL_ROOM_PRICES.length - 1 ? "border-none" : ""
                                                )}>
                                                    <TableCell className="py-6 px-8 font-black text-slate-900 border-r border-slate-100">
                                                        <div className="flex items-center gap-4">
                                                            <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-lg shadow-indigo-100 group-hover/row:scale-125 transition-transform"></div>
                                                            {room.roomType}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-6 px-8 text-xs font-bold text-slate-500 border-r border-slate-100">
                                                        <div className="flex flex-col gap-1">
                                                            <div className="flex items-center gap-2">
                                                                <Users className="w-3.5 h-3.5" />
                                                                <span>{room.capacity}</span>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <Building2 className="w-3.5 h-3.5" />
                                                                <span>{room.roomCount}실 보유</span>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    {DAY_CATEGORIES.map(day => (
                                                        <TableCell key={day.id} className="py-6 px-8 text-right font-black text-slate-900 tabular-nums group-hover/row:text-indigo-600 transition-colors">
                                                            {formatPrice(room.prices[season.id][day.id])}
                                                        </TableCell>
                                                    ))}
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            {/* Footer Disclaimer */}
            <Card className="border-none shadow-xl bg-slate-900 rounded-[32px] overflow-hidden text-white mt-10">
                <CardContent className="p-10 flex flex-col md:flex-row items-center justify-between gap-10">
                    <div className="space-y-4 max-w-xl text-center md:text-left">
                        <h3 className="text-2xl font-black tracking-tight">요금 정책 및 예약 안내</h3>
                        <div className="space-y-2.5">
                            <p className="text-sm font-bold text-slate-400 flex items-center justify-center md:justify-start gap-3">
                                <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></div>
                                체크인 15:00 / 체크아웃 11:00 기준 요금입니다.
                            </p>
                            <p className="text-sm font-bold text-slate-400 flex items-center justify-center md:justify-start gap-3">
                                <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></div>
                                기준 인원 초과 시 (최대 인원까지) 추가 요금이 발생할 수 있습니다.
                            </p>
                            <p className="text-sm font-bold text-slate-400 flex items-center justify-center md:justify-start gap-3">
                                <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></div>
                                성수기 및 특정 기간에는 환불 규정이 평시와 다르게 적용되오니 주의바랍니다.
                            </p>
                        </div>
                    </div>
                    <div className="p-8 bg-white/10 backdrop-blur-md rounded-[32px] border border-white/10 text-center min-w-[240px]">
                        <Receipt className="w-10 h-10 mx-auto mb-4 text-indigo-400" />
                        <div className="text-3xl font-black mb-1">상담/예약</div>
                        <div className="text-sm font-bold text-indigo-300">문의: 0507-1331-1502</div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
