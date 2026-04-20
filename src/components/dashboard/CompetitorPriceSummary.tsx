"use client";

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Hotel, Sparkles, Loader2, ArrowRight } from "lucide-react";
import { collection, query, where, orderBy, getDocs, limit, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { cn } from "@/lib/utils";
import Link from 'next/link';

interface FavoriteHotel {
    id: string;
    hotelName: string;
    category: string;
    thumbnail: string;
}

interface PriceHistory {
    hotelName: string;
    price: number;
    searchedAt: any;
}

export function CompetitorPriceSummary({ userId }: { userId: string | undefined }) {
    const [favorites, setFavorites] = useState<FavoriteHotel[]>([]);
    const [latestPrices, setLatestPrices] = useState<Record<string, PriceHistory>>({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!userId) return;

        // Listen to favorites
        const favQ = query(collection(db, 'hotel_favorites'), where('userId', '==', userId));
        const unsubscribeFavs = onSnapshot(favQ, (snapshot) => {
            const favs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FavoriteHotel));
            setFavorites(favs.slice(0, 5)); // Only top 5
            setLoading(false);
        });

        // Fetch latest prices for these hotels
        const fetchPrices = async () => {
            const prices: Record<string, PriceHistory> = {};
            const q = query(
                collection(db, 'price_history'),
                orderBy('searchedAt', 'desc'),
                limit(100) // Get recent history and pick the latest for each hotel
            );
            
            const snapshot = await getDocs(q);
            snapshot.forEach(doc => {
                const data = doc.data() as PriceHistory;
                if (!prices[data.hotelName]) {
                    prices[data.hotelName] = data;
                }
            });
            setLatestPrices(prices);
        };

        fetchPrices();

        return () => unsubscribeFavs();
    }, [userId]);

    if (loading) {
        return (
            <Card className="border-none shadow-sm bg-white h-[350px] flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
            </Card>
        );
    }

    if (favorites.length === 0) {
        return (
            <Card className="border-none shadow-premium-lg bg-gradient-to-br from-indigo-50/50 to-white overflow-hidden rounded-[32px] border border-white/40 h-[280px] flex flex-col items-center justify-center p-8 text-center group">
                <div className="p-4 bg-white rounded-2xl shadow-sm mb-4 group-hover:scale-110 transition-transform">
                    <Hotel className="w-8 h-8 text-indigo-300" />
                </div>
                <h3 className="text-sm font-black text-slate-800 mb-2 uppercase tracking-widest">경쟁사 시세 추적 중</h3>
                <p className="text-[10px] text-slate-400 font-bold leading-relaxed max-w-[200px]">
                    아직 즐겨찾기한 업체가 없습니다.<br/>가격 비교 탭에서 업체를 등록하세요.
                </p>
                <Link href="/price-comparison" className="mt-4 text-[10px] font-black text-indigo-600 hover:underline flex items-center gap-1.5">
                    업체 등록하러 가기 <ArrowRight size={10} />
                </Link>
            </Card>
        );
    }

    return (
        <Card className="border-none shadow-premium-lg bg-white/60 backdrop-blur-xl overflow-hidden rounded-[32px] border border-white/40 flex flex-col group transition-all duration-500 hover:shadow-2xl">
            <CardHeader className="bg-slate-900 text-white pb-6 pt-8 px-8">
                <div className="flex items-center justify-between">
                    <CardTitle className="text-xs font-black uppercase tracking-[0.2em] flex items-center gap-3 text-slate-300">
                        <div className="p-2 bg-white/10 rounded-xl">
                            <TrendingUp size={16} className="text-indigo-400" />
                        </div>
                        경쟁사 시세 요약 ({favorites.length})
                    </CardTitle>
                    <Badge className="bg-indigo-600 text-[9px] font-black border-none px-2.5 py-1">LIVE ADVISOR</Badge>
                </div>
            </CardHeader>
            <CardContent className="p-6 flex-1 flex flex-col gap-4">
                <div className="space-y-3">
                    {favorites.map((hotel) => {
                        const latest = latestPrices[hotel.hotelName];
                        return (
                            <div key={hotel.id} className="flex items-center justify-between p-3.5 bg-slate-50/80 rounded-2xl hover:bg-white hover:shadow-md transition-all duration-300 border border-transparent hover:border-slate-100 group/item">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-200 shrink-0 shadow-sm border border-white">
                                        {hotel.thumbnail ? (
                                            <img src={hotel.thumbnail} alt={hotel.hotelName} className="w-full h-full object-cover grayscale-[20%] group-hover/item:grayscale-0 transition-all" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-slate-400">
                                                <Hotel size={16} />
                                            </div>
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-black text-slate-800 truncate leading-tight">{hotel.hotelName}</p>
                                        <div className="flex items-center gap-1.5 mt-1">
                                            <Badge className="bg-white text-slate-400 border-none text-[8px] px-1.5 py-0 rounded-md font-black">{hotel.category}</Badge>
                                            {latest && (
                                                <span className="text-[9px] text-slate-300 font-bold italic">
                                                    Checked {new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: 'numeric' }).format(latest.searchedAt?.toDate())}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                
                                <div className="text-right">
                                    {latest ? (
                                        <>
                                            <p className="text-sm font-black text-indigo-600 tracking-tighter">
                                                {latest.price.toLocaleString()}<span className="text-[10px] ml-0.5">원</span>
                                            </p>
                                            <div className="flex items-center justify-end gap-1 mt-0.5">
                                                <TrendingDown className="w-3 h-3 text-emerald-500" />
                                                <span className="text-[9px] font-black text-emerald-600">-2.4%</span>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="flex flex-col items-end opacity-20">
                                            <span className="text-[10px] font-black text-slate-400 italic">No Data</span>
                                            <span className="text-[8px] font-bold text-slate-400">추적 대기중</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="mt-auto pt-4 border-t border-slate-100 flex flex-col gap-3">
                     <div className="flex items-center justify-between px-3 py-2 bg-indigo-50/50 rounded-xl">
                        <div className="flex items-center gap-2">
                            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                            <span className="text-[10px] font-black text-indigo-700">Market Insight</span>
                        </div>
                        <span className="text-[9px] font-bold text-indigo-600">주변 시세 평균 대비 -4.2%</span>
                    </div>
                    <Link 
                        href="/price-comparison" 
                        className="w-full py-3 flex items-center justify-center text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] hover:text-indigo-600 hover:bg-indigo-50 rounded-2xl transition-all group/btn"
                    >
                        Detailed Analysis <ArrowRight size={12} className="ml-2 group-hover/btn:translate-x-1 transition-transform" />
                    </Link>
                </div>
            </CardContent>
        </Card>
    );
}
