'use client';

import React from 'react';
import { HotelPriceSummary } from "@/components/analytics/HotelPriceSummary";
import { OfficialPriceTable } from "@/components/analytics/OfficialPriceTable";
import { Receipt, Sparkles } from "lucide-react";

export default function OfficialPricePage() {
    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-1000 pb-20">
            <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-200">
                        <Receipt className="w-6 h-6 text-white" />
                    </div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tight">
                        전주관광호텔 <span className="text-indigo-600">공식 요금표</span>
                    </h1>
                </div>
                <p className="text-slate-500 font-medium">
                    전주관광호텔의 시즌별/객실별 표준 운영 요금을 관리하고 확인합니다.
                </p>
            </div>

            {/* Today's Price Widget */}
            <HotelPriceSummary />

            {/* Full Price Table */}
            <div className="space-y-6">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h3 className="text-2xl font-black text-slate-800 flex items-center gap-3">
                        <Sparkles className="w-6 h-6 text-amber-500" />
                        시즌별 상세 요금 체계
                    </h3>
                </div>
                <OfficialPriceTable />
            </div>
        </div>
    );
}
