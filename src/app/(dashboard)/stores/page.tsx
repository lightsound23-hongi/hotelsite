"use client";

import React from 'react';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
    Hotel,
    Utensils,
    Beer,
    Music,
    ArrowRight,
    Activity,
    Users,
    TrendingUp,
    BarChart3,
    ArrowUpRight,
    Target,
    Zap,
    Scale
} from 'lucide-react';
import { 
    LineChart, 
    Line, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    ResponsiveContainer,
    AreaChart,
    Area
} from 'recharts';
import { cn } from '@/lib/utils';
import SemPlusQuickSync from './SemPlusQuickSync';

const STORES = [
    { 
        id: 'hotel', 
        name: '전주 관광 호텔', 
        type: '숙박 시설', 
        icon: Hotel, 
        color: 'text-indigo-600', 
        bg: 'bg-indigo-50', 
        link: '/stores/hotel',
        currentRevenue: 85000000,
        goalRevenue: 95000000,
        dailyAvg: 3100000,
        trend: [
            { date: '03-20', revenue: 2800000 },
            { date: '03-21', revenue: 3200000 },
            { date: '03-22', revenue: 4500000 },
            { date: '03-23', revenue: 2900000 },
            { date: '03-24', revenue: 3100000 },
            { date: '03-25', revenue: 3400000 },
            { date: '03-26', revenue: 3600000 },
        ]
    },
    { 
        id: 'kukbab', 
        name: '전주 현대옥', 
        type: '음식점', 
        icon: Utensils, 
        color: 'text-emerald-600', 
        bg: 'bg-emerald-50', 
        link: '/stores/kukbab',
        currentRevenue: 42000000,
        goalRevenue: 50000000,
        dailyAvg: 1500000,
        trend: [
            { date: '03-20', revenue: 1200000 },
            { date: '03-21', revenue: 1800000 },
            { date: '03-22', revenue: 2200000 },
            { date: '03-23', revenue: 1400000 },
            { date: '03-24', revenue: 1500000 },
            { date: '03-25', revenue: 1600000 },
            { date: '03-26', revenue: 1700000 },
        ]
    },
    { 
        id: 'lounge6', 
        name: '라운지 6', 
        type: '카페 및 바', 
        icon: Music, 
        color: 'text-rose-600', 
        bg: 'bg-rose-50', 
        link: '/stores/lounge6',
        currentRevenue: 28000000,
        goalRevenue: 35000000,
        dailyAvg: 1100000,
        trend: [
            { date: '03-20', revenue: 900000 },
            { date: '03-21', revenue: 1400000 },
            { date: '03-22', revenue: 1800000 },
            { date: '03-23', revenue: 1000000 },
            { date: '03-24', revenue: 1100000 },
            { date: '03-25', revenue: 1200000 },
            { date: '03-26', revenue: 1300000 },
        ]
    },
    { 
        id: 'loungeb1', 
        name: '라운지 B1', 
        type: '클럽 및 라운지', 
        icon: Beer, 
        color: 'text-amber-600', 
        bg: 'bg-amber-50', 
        link: '/stores/loungeb1',
        currentRevenue: 15000000,
        goalRevenue: 25000000,
        dailyAvg: 800000,
        trend: [
            { date: '03-20', revenue: 500000 },
            { date: '03-21', revenue: 1200000 },
            { date: '03-22', revenue: 2500000 },
            { date: '03-23', revenue: 400000 },
            { date: '03-24', revenue: 600000 },
            { date: '03-25', revenue: 700000 },
            { date: '03-26', revenue: 900000 },
        ]
    },
];

export default function StoresIndexPage() {
    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-1000">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-2 uppercase">
                        지점 관리 시스템 <span className="text-indigo-600">v2.0</span>
                    </h1>
                    <p className="text-slate-500 font-bold max-w-lg">
                        실시간 지점별 운영 상태 및 매출 데이터를 통합 관리합니다.
                    </p>
                </div>
                <div className="flex gap-3 items-center">
                    <SemPlusQuickSync />
                    <button className="px-6 py-3 bg-slate-900 text-white rounded-2xl font-black text-xs hover:bg-slate-800 transition-all flex items-center gap-2 uppercase">
                        <Activity className="w-4 h-4" /> 통합 분석 리포트
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {STORES.map((store) => (
                    <Link href={store.link} key={store.id} className="group">
                        <Card className="border-none shadow-premium-sm hover:shadow-premium-lg transition-all duration-500 bg-white rounded-[32px] overflow-hidden group-hover:-translate-y-2">
                            <CardContent className="p-8">
                                <div className={`w-16 h-16 ${store.bg} ${store.color} rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500`}>
                                    <store.icon className="w-8 h-8" />
                                </div>
                                <div className="space-y-2 mb-8">
                                    <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">{store.type}</div>
                                    <h3 className="text-2xl font-black text-slate-900">{store.name}</h3>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-8">
                                    <div className="p-3 bg-slate-50 rounded-2xl">
                                        <div className="text-[9px] font-black text-slate-400 uppercase mb-1">목표 달성률</div>
                                        <div className="text-sm font-black text-slate-700">92%</div>
                                    </div>
                                    <div className="p-3 bg-slate-50 rounded-2xl">
                                        <div className="text-[9px] font-black text-slate-400 uppercase mb-1">고객 평점</div>
                                        <div className="text-sm font-black text-slate-700">4.8★</div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between group-hover:text-indigo-600 transition-colors">
                                    <span className="text-xs font-black uppercase">상세 관리하기</span>
                                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                                </div>
                            </CardContent>
                        </Card>
                    </Link>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pt-4">
                <Card className="lg:col-span-2 rounded-[2.5rem] border-none shadow-premium bg-slate-900 text-white p-10 relative overflow-hidden">
                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="px-3 py-1 bg-indigo-500 text-white text-[10px] font-black rounded-full uppercase tracking-widest">글로벌 상태</div>
                            <span className="text-xs font-bold text-slate-400">마지막 업데이트: 5분 전</span>
                        </div>
                        <h2 className="text-3xl font-black mb-6 leading-tight">
                            전 주 대비 운영 효율이 <br />
                            약 <span className="text-indigo-400">12.5%</span> 향상되었습니다.
                        </h2>
                        <div className="flex gap-4">
                            <button className="px-8 py-4 bg-white text-slate-900 rounded-2xl font-black text-xs hover:bg-slate-100 transition-all uppercase">
                                상세 분석 리포트 보기
                            </button>
                        </div>
                    </div>
                    {/* Decorative Background */}
                    <div className="absolute bottom-0 right-0 w-80 h-80 bg-indigo-500/20 rounded-full blur-[100px] -mr-40 -mb-40" />
                </Card>

                <Card className="rounded-[2.5rem] border-none shadow-premium bg-white p-8">
                    <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center gap-2 uppercase">
                        <TrendingUp className="w-5 h-5 text-emerald-500" /> 지점별 점유율
                    </h3>
                    <div className="space-y-6">
                        {STORES.map(s => (
                            <div key={s.id} className="space-y-2">
                                <div className="flex justify-between text-xs font-black">
                                    <span className="text-slate-600">{s.name}</span>
                                    <span className="text-slate-400">85%</span>
                                </div>
                                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                    <div className={`h-full ${s.bg.replace('bg-', 'bg-').split(' ')[0]} w-[85%] rounded-full`} style={{ backgroundColor: 'currentColor' }} />
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            </div>

            {/* Performance Analytics Section */}
            <div className="pt-8 space-y-6">
                <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-black text-slate-800 flex items-center gap-3 uppercase">
                        성과 분석 <span className="text-indigo-600 italic">AI 예측 모델</span>
                    </h3>
                    <div className="flex gap-2">
                        <span className="px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-black rounded-full uppercase tracking-widest border border-emerald-100">라이브 데이터</span>
                        <span className="px-3 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-black rounded-full uppercase tracking-widest border border-indigo-100 italic">v2.0 모델</span>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {STORES.map(store => {
                        const remainingDays = 5; // March has 31 days, assuming today is 26th
                        const projectedRevenue = store.currentRevenue + (store.dailyAvg * remainingDays);
                        const achievementRate = (store.currentRevenue / store.goalRevenue) * 100;
                        const projectedAchievementRate = (projectedRevenue / store.goalRevenue) * 100;

                        return (
                            <Card key={store.id} className="rounded-[2.5rem] border-none shadow-premium-lg bg-white overflow-hidden p-8 flex flex-col md:flex-row gap-8">
                                <div className="flex-1 space-y-6">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 ${store.bg} ${store.color} rounded-xl flex items-center justify-center`}>
                                            <store.icon className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h4 className="font-black text-slate-800">{store.name}</h4>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{store.type}</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-1">
                                            <p className="text-[9px] font-black text-slate-400 uppercase">현재 매출액</p>
                                            <p className="text-xl font-black text-slate-900">₩{store.currentRevenue.toLocaleString("ko-KR")}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-[9px] font-black text-indigo-500 uppercase">예상 월간 매출</p>
                                            <p className="text-xl font-black text-indigo-600">₩{Math.round(projectedRevenue).toLocaleString("ko-KR")}</p>
                                        </div>
                                    </div>

                                    <div className="space-y-3">
                                        <div className="flex justify-between items-end">
                                            <div className="space-y-1">
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">목표 달성률</p>
                                                <p className="text-sm font-black text-slate-800 italic">{achievementRate.toFixed(1)}%</p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">예상 도달률</p>
                                                <p className="text-sm font-black text-emerald-600">{projectedAchievementRate.toFixed(1)}%</p>
                                            </div>
                                        </div>
                                        <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden relative">
                                            <div 
                                                className="h-full bg-slate-200 absolute left-0 top-0 transition-all duration-1000" 
                                                style={{ width: `${Math.min(achievementRate, 100)}%` }} 
                                            />
                                            <div 
                                                className="h-full bg-indigo-500 absolute left-0 top-0 transition-all duration-1000 opacity-60 animate-pulse" 
                                                style={{ width: `${Math.min(projectedAchievementRate, 100)}%` }} 
                                            />
                                        </div>
                                    </div>

                                    <div className="pt-4 border-t border-slate-50 flex items-center gap-4">
                                        <div className="flex items-center gap-2">
                                            <Target className="w-4 h-4 text-rose-500" />
                                            <span className="text-[10px] font-black text-slate-400 uppercase">목표: ₩{store.goalRevenue.toLocaleString("ko-KR")}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Zap className="w-4 h-4 text-amber-500" />
                                            <span className="text-[10px] font-black text-slate-400 uppercase">상태: {projectedAchievementRate >= 100 ? '정상 궤도' : '목표 미달 예상'}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="w-full md:w-48 lg:w-40 xl:w-56 h-48 md:h-auto">
                                    <p className="text-[9px] font-black text-slate-400 uppercase mb-4 text-center">지난 7일간 매출 추이</p>
                                    <ResponsiveContainer width="100%" height="80%">
                                        <AreaChart data={store.trend}>
                                            <defs>
                                                <linearGradient id={`grad-${store.id}`} x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor={store.id === 'hotel' ? '#065f46' : store.id === 'kukbab' ? '#059669' : store.id === 'lounge6' ? '#e11d48' : '#d97706'} stopOpacity={0.3}/>
                                                    <stop offset="95%" stopColor={store.id === 'hotel' ? '#065f46' : store.id === 'kukbab' ? '#059669' : store.id === 'lounge6' ? '#e11d48' : '#d97706'} stopOpacity={0}/>
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis dataKey="date" hide />
                                            <YAxis hide domain={['dataMin - 500000', 'dataMax + 500000']} />
                                            <Tooltip 
                                                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)', fontSize: '10px', fontWeight: 'bold' }}
                                                formatter={(val: any) => [`₩${Number(val).toLocaleString("ko-KR")}`, '매출']}
                                            />
                                            <Area 
                                                type="monotone" 
                                                dataKey="revenue" 
                                                stroke={store.id === 'hotel' ? '#065f46' : store.id === 'kukbab' ? '#059669' : store.id === 'lounge6' ? '#e11d48' : '#d97706'} 
                                                strokeWidth={3}
                                                fillOpacity={1} 
                                                fill={`url(#grad-${store.id})`} 
                                            />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
