"use client";

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
    Search, Loader2, ExternalLink, Star, MapPin, XCircle,
    TrendingDown, TrendingUp, Hotel, Filter, ArrowUpDown,
    ChevronRight, Sparkles, Zap, Check, List, History, RefreshCw,
    Building2, Utensils, Coffee, Moon, Receipt
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PriceHistoryChart } from "@/components/analytics/PriceHistoryChart";
import { HotelTrendCard } from "@/components/analytics/HotelTrendCard";
import { HotelPriceSummary } from "@/components/analytics/HotelPriceSummary";
import { OfficialPriceTable } from "@/components/analytics/OfficialPriceTable";
import { format, addDays, isWeekend, subDays, startOfMonth, endOfMonth } from "date-fns";

import { 
    OFFICIAL_ROOM_PRICES, 
    getCurrentSeason, 
    getDayCategory 
} from "@/lib/hotelPriceData";
import { cn } from "@/lib/utils";
import { useAuth } from '@/lib/auth/AuthContext';
import { db } from '@/lib/firebase/config';
import { 
    collection, 
    addDoc, 
    query, 
    where, 
    getDocs, 
    deleteDoc, 
    doc, 
    onSnapshot, 
    setDoc,
    serverTimestamp,
    updateDoc 
} from 'firebase/firestore';
import { getAllStoresData, getStoreRevenues } from '@/lib/firebase/storeService';
import { StoreId } from '@/types';


import { normalizeHotelName, getThumbnail, getHotelFallback } from '@/lib/hotelUtils';


// Standardized Item Type (matches backend)
interface Accommodation {
    id: string;
    name: string;
    category: string;
    rating: number;
    reviewCount: number;
    price: number;
    prices: {
        yanolja?: number;
    };
    thumbnail: string;
    originalUrl: string;
    provider: string;
}

type SortOption = 'price_asc' | 'rating_desc' | 'reviews_desc';

export default function PriceComparisonPage() {
    const [keyword, setKeyword] = useState('전주 객사');
    const [checkIn, setCheckIn] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [checkOut, setCheckOut] = useState(format(addDays(new Date(), 1), 'yyyy-MM-dd'));
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState<Accommodation[]>([]);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isAutoRefreshing, setIsAutoRefreshing] = useState(false);
    const [filterCategory, setFilterCategory] = useState<'all' | 'hotel' | 'motel'>('all');
    const [error, setError] = useState<string | null>(null);
    const [sortOption, setSortOption] = useState<SortOption>('price_asc'); // Default changed to Lowest Price
    const [limit, setLimit] = useState(100); // Default to 100 for better matching
    const [isInitialized, setIsInitialized] = useState(false);
    const [favorites, setFavorites] = useState<Record<string, any>>({});
    const [hasAutomatedSearch, setHasAutomatedSearch] = useState(false); // To ensure search runs once on mount
    const [showOnlyFavorites, setShowOnlyFavorites] = useState(false);
    const [dayType, setDayType] = useState<'all' | 'weekday' | 'weekend'>('all');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [blacklist, setBlacklist] = useState<Set<string>>(new Set());
    const [showBlacklistModal, setShowBlacklistModal] = useState(false);
    
    // Automatically determine the official Standard Double price for today
    const defaultBaselinePrice = useMemo(() => {
        const today = new Date();
        const season = getCurrentSeason(today);
        const dayCat = getDayCategory(today);
        const standardDouble = OFFICIAL_ROOM_PRICES.find(r => r.roomType === "스탠다드 더블");
        return standardDouble ? standardDouble.prices[season][dayCat] : 65000;
    }, []);

    const [baselinePrice, setBaselinePrice] = useState<number>(defaultBaselinePrice); 
    const [storeRevenues, setStoreRevenues] = useState<Record<string, number>>({});
    const [allHistory, setAllHistory] = useState<Record<string, any[]>>({});
    const { user } = useAuth();


    // Standardized Save to History helper (needs to be defined before it's used if not hoisted)
    const saveToHistory = async (items: Accommodation[], userId: string, dateString?: string) => {
        if (!items.length) return;
        const historyRef = collection(db, 'price_history');
        const targetDate = dateString || checkIn || format(new Date(), 'yyyy-MM-dd');
        const checkInDate = new Date(targetDate);
        const weekendStatus = isWeekend(checkInDate);

        const savePromises = items.slice(0, 20).map(item => 
            addDoc(historyRef, {
                hotelName: item.name,
                price: item.price,
                yanoljaPrice: item.prices.yanolja || 0,
                rating: item.rating,
                reviewCount: item.reviewCount,
                checkIn: targetDate,
                checkOut: checkOut || format(addDays(new Date(targetDate), 1), 'yyyy-MM-dd'),
                isWeekend: weekendStatus,
                searchedAt: serverTimestamp(),
                userId: userId,
                provider: 'yanolja'
            })
        );
        await Promise.all(savePromises);
    };

    const handleSearch = async (targetKeyword?: string) => {
        setLoading(true);
        setError(null);
        try {
            // Sync state with form inputs to ensure history and UI remain consistent
            const checkInFromForm = (document.getElementById('checkIn') as HTMLInputElement)?.value;
            
            if (checkInFromForm && checkInFromForm !== checkIn) {
                setCheckIn(checkInFromForm);
                const nextDay = format(addDays(new Date(checkInFromForm), 1), 'yyyy-MM-dd');
                setCheckOut(nextDay);
            }

            const searchKeyword = targetKeyword || keyword || '전주 객사';
            const payload = {
                keyword: searchKeyword,
                checkInDate: checkInFromForm || checkIn || format(new Date(), 'yyyy-MM-dd'),
                checkOutDate: format(addDays(new Date(checkInFromForm || checkIn), 1), 'yyyy-MM-dd'),
                adults: 2,
                latitude: 35.8211,
                longitude: 127.1480,
                sort: 'RECOMMEND',
                limit: limit
            };

            const response = await fetch('/api/yanolja/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (!response.ok) throw new Error(`Search failed: ${response.status}`);
            
            const data = await response.json();
            const uniqueMap = new Map<string, Accommodation>();

            if (data?.items) {
                // Use Item ID for deduplication if possible, fallback to normalized name
                data.items.filter((i: any) => i.price > 0).forEach((item: any) => {
                    const key = item.id || normalizeHotelName(item.name);
                    
                    // Fix thumbnail URL using robust extraction
                    let thumbnailUrl = getThumbnail(item);
                    if (!thumbnailUrl || thumbnailUrl.includes('unsplash')) {
                        thumbnailUrl = getHotelFallback(item.name);
                    }


                    // Sync thumbnail with favorites if needed// [V1.10.6] HOTEL COMPETITIVE ANALYSIS BOARD
// ========================================== normalizeHotelName(item.name);
                    const normalizedName = normalizeHotelName(item.name);
                    const matchingFavKey = Object.keys(favorites).find(k => k === item.name) || 
                                           Object.keys(favorites).find(k => normalizeHotelName(k) === normalizedName);
                    
                    if (user && matchingFavKey && thumbnailUrl) {
                        const currentFavThumb = favorites[matchingFavKey]?.thumbnail;
                        const isCurrentPlaceholder = !currentFavThumb || currentFavThumb.includes('unsplash');
                        const isNewReal = thumbnailUrl && !thumbnailUrl.includes('unsplash');
                        
                        // Update Firestore if we found a real image and current is either placeholder or outdated
                        if (isNewReal && (isCurrentPlaceholder || thumbnailUrl !== currentFavThumb)) {
                            console.log(`[Thumbnail Auto-Sync] Updating ${matchingFavKey} with real API image`);
                            const q = query(collection(db, 'hotel_favorites'), where('userId', '==', user.uid), where('hotelName', '==', matchingFavKey));
                            getDocs(q).then(snapshot => {
                                snapshot.forEach(async (document) => {
                                    await updateDoc(doc(db, 'hotel_favorites', document.id), { 
                                        thumbnail: thumbnailUrl,
                                        updatedAt: serverTimestamp()
                                    });
                                });
                            });
                        }
                    }


                    uniqueMap.set(key, {
                        ...item,
                        prices: { yanolja: item.price },
                        price: item.price,
                        thumbnail: thumbnailUrl,
                        provider: 'yanolja'
                    });
                });
            }

            const normalizedBL = new Set(Array.from(blacklist).map(n => normalizeHotelName(n)));
            const finalItems = Array.from(uniqueMap.values()).filter(i => {
                const norm = normalizeHotelName(i.name);
                return !blacklist.has(i.name) && !normalizedBL.has(norm);
            });
            setResults(finalItems);

            // Auto-save history for all top results (cumulative)
            if (finalItems.length > 0 && user) {
                // Save top 20 items to avoid overwhelming Firestore but ensure good coverage
                await saveToHistory(finalItems, user.uid);
                // Manually refresh all history to update charts and trends immediately
                fetchAllHistory();
            }
        } catch (err: any) {
            console.error('Search error:', err);
            setError(err.message || '검색 데이터를 처리하는 중 오류가 발생했습니다.');
        } finally {
            setLoading(false);
        }
    };

    // Persistence: Load from localStorage
    React.useEffect(() => {
        const savedKeyword = localStorage.getItem('hc_keyword');
        const savedResults = localStorage.getItem('hc_results');
        const savedLimit = localStorage.getItem('hc_limit');
        if (savedKeyword) setKeyword(savedKeyword);
        if (savedLimit) setLimit(Number(savedLimit));
        // Baseline price is now automatically managed by defaultBaselinePrice calculation
        // if (savedBaseline) setBaselinePrice(Number(savedBaseline));
        if (savedResults) {
            try {
                setResults(JSON.parse(savedResults));
            } catch (e) {
                console.error("Failed to parse saved results");
            }
        }
        setIsInitialized(true);
    }, []);

    // Persistence: Save to localStorage (Only after initialization)
    React.useEffect(() => {
        if (isInitialized) {
            localStorage.setItem('hc_results', JSON.stringify(results));
        }
    }, [results, isInitialized]);

    React.useEffect(() => {
        if (isInitialized) {
            localStorage.setItem('hc_keyword', keyword);
        }
    }, [keyword, isInitialized]);

    React.useEffect(() => {
        if (isInitialized) {
            localStorage.setItem('hc_limit', limit.toString());
        }
    }, [limit, isInitialized]);

    React.useEffect(() => {
        if (isInitialized) {
            localStorage.setItem('hc_baseline', baselinePrice.toString());
        }
    }, [baselinePrice, isInitialized]);

    React.useEffect(() => {
        setCheckIn(format(new Date(), 'yyyy-MM-dd'));
        setCheckOut(format(addDays(new Date(), 1), 'yyyy-MM-dd'));
        
        const fetchStoreRevenues = async () => {
            const revenues = await getStoreRevenues();
            setStoreRevenues(revenues);
        };
        fetchStoreRevenues();
        
        // Initial automated search check - only if not already done in this session
        const sessionSearchDone = sessionStorage.getItem('hc_initial_search_done');
        if (!sessionSearchDone) {
            handleSearch('전주 객사');
            sessionStorage.setItem('hc_initial_search_done', 'true');
            setHasAutomatedSearch(true);
        }
    }, []);

    // Fetch Favorites
    React.useEffect(() => {
        if (!user) return;
        const q = query(collection(db, 'hotel_favorites'), where('userId', '==', user.uid));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const favData: Record<string, any> = {};
            snapshot.forEach(doc => {
                const data = doc.data();
                favData[data.hotelName] = data;
            });
            setFavorites(favData);
        });
        return () => unsubscribe();
    }, [user]);

    // Fetch Blacklist
    React.useEffect(() => {
        if (!user) return;
        const q = query(collection(db, 'hotel_blacklist'), where('userId', '==', user.uid));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const blackIds = new Set<string>();
            snapshot.forEach(doc => blackIds.add(doc.data().hotelName));
            setBlacklist(blackIds);
        });
        return () => unsubscribe();
    }, [user]);

    const toggleBlacklist = async (hotel: Accommodation | string) => {
        if (!user) return;
        const hotelName = typeof hotel === 'string' ? hotel : hotel.name;
        try {
            if (blacklist.has(hotelName)) {
                const q = query(collection(db, 'hotel_blacklist'), where('userId', '==', user.uid), where('hotelName', '==', hotelName));
                const snapshot = await getDocs(q);
                snapshot.forEach(async (document) => {
                    await deleteDoc(doc(db, 'hotel_blacklist', document.id));
                });
                // window.alert removed per user request
            } else {
                await addDoc(collection(db, 'hotel_blacklist'), {
                    userId: user.uid,
                    hotelName: hotelName,
                    createdAt: serverTimestamp()
                });
                // Remove from favorites if it was there
                if (!!favorites[hotelName]) {
                    toggleFavorite(typeof hotel === 'string' ? { name: hotelName } as any : hotel);
                }
                // window.alert removed per user request
            }
        } catch (err) {
            console.error("Blacklist toggle error:", err);
        }
    };

    const fetchAllHistory = React.useCallback(async () => {
        if (!user || Object.keys(favorites).length === 0) return;
        const historyRef = collection(db, 'price_history');
        const thirtyDaysAgo = subDays(new Date(), 30);

        const normalizedFavs = new Map<string, string>();
        Object.keys(favorites).forEach(name => normalizedFavs.set(normalizeHotelName(name), name));

        const mergeInto = (historyByHotel: Record<string, any[]>, document: any) => {
            const data = document.data() as any;
            const searchedAtDate = data.searchedAt?.toDate ? data.searchedAt.toDate() : new Date(data.searchedAt);
            if (searchedAtDate < thirtyDaysAgo) return;

            const normSearch = normalizeHotelName(data.hotelName);
            let matchedName = !!favorites[data.hotelName] ? data.hotelName : null;
            if (!matchedName && normalizedFavs.has(normSearch)) matchedName = normalizedFavs.get(normSearch)!;
            if (!matchedName || blacklist.has(matchedName)) return;

            if (!historyByHotel[matchedName]) historyByHotel[matchedName] = [];
            const isDuplicate = historyByHotel[matchedName].some(h => {
                const hDate = h.searchedAt instanceof Date ? h.searchedAt : (h.searchedAt?.toDate ? h.searchedAt.toDate() : new Date(h.searchedAt));
                const dDate = data.searchedAt?.toDate ? data.searchedAt.toDate() : new Date(data.searchedAt);
                if (!hDate || !dDate) return false;
                return h.checkIn === data.checkIn && format(hDate, 'yyyy-MM-dd HH') === format(dDate, 'yyyy-MM-dd HH');
            });
            if (!isDuplicate) historyByHotel[matchedName].push({
                ...data,
                searchedAt: data.searchedAt?.toDate ? data.searchedAt.toDate() : data.searchedAt
            });
        };

        try {
            const historyByHotel: Record<string, any[]> = {};
            const favNames = Object.keys(favorites);

            // 사용자 직접 검색 기록
            const userSnap = await getDocs(query(historyRef, where('userId', '==', user.uid)));
            userSnap.forEach(doc => mergeInto(historyByHotel, doc));

            // 자동 스케줄러(system-automation) 기록 — 즐겨찾기 이름 기준
            if (favNames.length > 0) {
                const autoSnap = await getDocs(query(
                    historyRef,
                    where('userId', '==', 'system-automation'),
                    where('hotelName', 'in', favNames.slice(0, 10))
                ));
                autoSnap.forEach(doc => mergeInto(historyByHotel, doc));
            }

            Object.keys(historyByHotel).forEach(name => {
                historyByHotel[name].sort((a, b) => {
                    const dA = a.searchedAt instanceof Date ? a.searchedAt : new Date(a.searchedAt);
                    const dB = b.searchedAt instanceof Date ? b.searchedAt : new Date(b.searchedAt);
                    return dB.getTime() - dA.getTime();
                });
            });

            setAllHistory(historyByHotel);
        } catch (error: any) {
            console.error("Error fetching history:", error);
        }
    }, [user, favorites, blacklist]);

    // Fetch history for all favorites
    React.useEffect(() => {
        fetchAllHistory();
    }, [fetchAllHistory, checkIn]);

    const toggleFavorite = async (hotel: Accommodation) => {
        if (!user) return;
        const hotelKey = hotel.name;
        try {
            if (!!favorites[hotelKey]) {
                const q = query(collection(db, 'hotel_favorites'), where('userId', '==', user.uid), where('hotelName', '==', hotelKey));
                const snapshot = await getDocs(q);
                snapshot.forEach(async (document) => {
                    await deleteDoc(doc(db, 'hotel_favorites', document.id));
                });
            } else {
                let thumbnailUrl = getThumbnail(hotel);
                
                // If we don't have a thumbnail, check if we had one in history or another source
                if (!thumbnailUrl || thumbnailUrl.includes('unsplash')) {
                    const historyItems = allHistory[hotelKey] || [];
                    const historyWithThumb = historyItems.find(h => h.thumbnail && !h.thumbnail.includes('unsplash'));
                    if (historyWithThumb) {
                        thumbnailUrl = historyWithThumb.thumbnail;
                    } else {
                        thumbnailUrl = getHotelFallback(hotelKey);
                    }
                }


                await addDoc(collection(db, 'hotel_favorites'), {
                    userId: user.uid,
                    hotelName: hotelKey,
                    hotelId: hotel.id,
                    thumbnail: thumbnailUrl,
                    category: hotel.category || '기타',
                    createdAt: serverTimestamp()
                });
                await saveToHistory([hotel], user.uid);
            }
        } catch (err) {
            console.error("Favorite toggle error:", err);
        }
    };

    // Auto-refresh logic: Run once on mount if today's data is missing
    React.useEffect(() => {
        if (isInitialized && Object.keys(favorites).length > 0 && !loading && !isRefreshing && !isAutoRefreshing) {
            const todayStr = format(new Date(), 'yyyy-MM-dd');
            // Check if any favorite is missing today's price in history
            const favNames = Object.keys(favorites);
            const missingToday = favNames.some(name => {
                const history = allHistory[name] || [];
                return !history.some(h => h.checkIn === todayStr);
            });

            if (missingToday) {
                console.log("[Auto-Refresh] Today's data missing for some favorites. Starting auto-update...");
                setIsAutoRefreshing(true);
                refreshFavorites();
            }
        }
    }, [isInitialized, favorites, allHistory]);

    const refreshFavorites = async () => {
        if (!user || Object.keys(favorites).length === 0 || isRefreshing) return;
        setIsRefreshing(true);
        setError(null);
        try {
            const favNames = Object.keys(favorites);
            const resultsMap = new Map<string, Accommodation>();
            
            for (const name of favNames) {
                const payload = { 
                    keyword: name, 
                    checkInDate: checkIn || format(new Date(), 'yyyy-MM-dd'), 
                    checkOutDate: format(addDays(new Date(checkIn || new Date()), 1), 'yyyy-MM-dd'), 
                    adults: 2, 
                    limit: 10 // Exact name search usually yields target in top few
                };
                
                const response = await fetch('/api/yanolja/', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });
                
                if (response.ok) {
                    const data = await response.json();
                    const allItems = data.items || [];
                    const normalizedTarget = normalizeHotelName(name);
                    
                    // 1. Precise match: Check if normalized names are extremely similar or original names match
                    let item = allItems.find((i: any) => i.name === name);
                    if (!item) {
                        item = allItems.find((i: any) => normalizeHotelName(i.name) === normalizedTarget);
                    }
                    
                    if (item && item.price > 0) {
                        const newThumbnail = getThumbnail(item);
                        const currentFav = favorites[name];
                        const isCurrentPlaceholder = !currentFav?.thumbnail || currentFav.thumbnail.includes('unsplash');
                        const isNewReal = newThumbnail && !newThumbnail.includes('unsplash');
                        
                        // ONLY update Firestore if the new image is a "real" API image and either:
                        // 1. Current was a placeholder
                        // 2. New image is different from current
                        if (isNewReal && (isCurrentPlaceholder || newThumbnail !== currentFav.thumbnail)) {
                            console.log(`[Thumbnail Fix] Updating ${isCurrentPlaceholder ? 'placeholder' : 'outdated'} image for ${name}`);
                            const q = query(collection(db, 'hotel_favorites'), where('userId', '==', user.uid), where('hotelName', '==', name));
                            const snapshot = await getDocs(q);
                            for (const document of snapshot.docs) {
                                await updateDoc(doc(db, 'hotel_favorites', document.id), { 
                                    thumbnail: newThumbnail,
                                    updatedAt: serverTimestamp()
                                });
                            }
                        }
                        
                        resultsMap.set(name, {
                            ...item,
                            thumbnail: newThumbnail || currentFav?.thumbnail || getHotelFallback(name),
                            prices: { yanolja: item.price },
                            provider: 'yanolja'
                        });

                    }
                }
            }
            
            const refreshedItems = Array.from(resultsMap.values());
            if (refreshedItems.length > 0) {
                const targetDate = checkIn || format(new Date(), 'yyyy-MM-dd');
                await saveToHistory(refreshedItems, user.uid, targetDate);
                await fetchAllHistory();
                
                setResults(prev => {
                    const updated = [...prev];
                    refreshedItems.forEach(item => {
                        const idx = updated.findIndex(r => normalizeHotelName(r.name) === normalizeHotelName(item.name));
                        if (idx !== -1) updated[idx] = item;
                        else updated.unshift(item);
                    });
                    return updated;
                });

                // Favorites state will be updated by onSnapshot automatically
            }
        } catch (err: any) {
            console.error('Refresh favorites error:', err);
            setError('즐겨찾기 데이터를 갱신하는 중 오류가 발생했습니다.');
        } finally {
            setIsRefreshing(false);
            setIsAutoRefreshing(false);
        }
    };

    // Client-side sorting & filtering logic
    const filteredAndSortedResults = useMemo(() => {
        // Create a set of normalized names for faster lookup
        const normalizedBlacklist = new Set(Array.from(blacklist).map(name => normalizeHotelName(name)));
        
        let filtered = results.filter(i => {
            const normalizedName = normalizeHotelName(i.name);
            return !blacklist.has(i.name) && !normalizedBlacklist.has(normalizedName);
        });

        // Filter by Category
        if (selectedCategory !== 'all') {
            filtered = filtered.filter(i => {
                const cat = (i.category || '').toLowerCase();
                if (selectedCategory === 'hotel') return cat.includes('hotel') || cat.includes('호텔');
                if (selectedCategory === 'motel') return cat.includes('motel') || cat.includes('모텔');
                return cat.includes(selectedCategory.toLowerCase());
            });
        }

        // Filter by Favorites (if toggle is on)
        if (showOnlyFavorites) {
            filtered = filtered.filter(i => {
                const normalizedName = normalizeHotelName(i.name);
                return Object.keys(favorites).some(fav => normalizeHotelName(fav) === normalizedName);
            });
        }

        // Filter by Day Type
        if (dayType !== 'all') {
            const dateObj = new Date(checkIn || new Date());
            const isTargetWeekend = isWeekend(dateObj);
            if (dayType === 'weekend' && !isTargetWeekend) return [];
            if (dayType === 'weekday' && isTargetWeekend) return [];
        }

        // Sorting Logic: Priority 1 - Favorites, Priority 2 - Selected sort
        return [...filtered].sort((a, b) => {
            const aNameNorm = normalizeHotelName(a.name);
            const bNameNorm = normalizeHotelName(b.name);
            const aFav = Object.keys(favorites).some(fav => normalizeHotelName(fav) === aNameNorm);
            const bFav = Object.keys(favorites).some(fav => normalizeHotelName(fav) === bNameNorm);
            
            if (aFav && !bFav) return -1;
            if (!aFav && bFav) return 1;

            switch (sortOption) {
                case 'price_asc': return a.price - b.price;
                case 'rating_desc': return b.rating - a.rating;
                case 'reviews_desc': return b.reviewCount - a.reviewCount;
                default: return 0;
            }
        });
    }, [results, sortOption, favorites, blacklist, showOnlyFavorites, dayType, checkIn, selectedCategory]);

    const comparisonAnalysis = useMemo(() => {
        const normalizedBlacklist = new Set(Array.from(blacklist).map(name => normalizeHotelName(name)));
        const activeResults = results.filter(i => {
            const normalizedName = normalizeHotelName(i.name);
            return !blacklist.has(i.name) && !normalizedBlacklist.has(normalizedName);
        });

        const rawItems = activeResults.filter(i => i.price > 0).sort((a, b) => a.price - b.price);
        if (rawItems.length === 0) return null;

        // Outlier detection ONLY for average calculation
        const q1 = rawItems[Math.floor(rawItems.length * 0.25)].price;
        const q3 = rawItems[Math.floor(rawItems.length * 0.75)].price;
        const iqr = q3 - q1;
        const lowerBound = q1 - 1.5 * iqr;
        const upperBound = q3 + 1.5 * iqr;
        const validItems = rawItems.filter(item => item.price >= lowerBound && item.price <= upperBound);
        
        // Use all items with price > 0 for ranking and total count to match UI display
        const ourRank = rawItems.filter(i => i.price < baselinePrice).length + 1;
        const totalCount = rawItems.length;

        const avg = validItems.length > 0 
            ? validItems.reduce((acc, curr) => acc + curr.price, 0) / validItems.length
            : rawItems.reduce((acc, curr) => acc + curr.price, 0) / rawItems.length;

        const minItem = rawItems[0];
        const maxItem = rawItems[rawItems.length - 1];

        return {
            avg,
            minName: minItem.name,
            minPrice: minItem.price,
            maxName: maxItem.name,
            maxPrice: maxItem.price,
            totalCount,
            ourRank,
            isCheapest: baselinePrice <= minItem.price
        };
    }, [results, baselinePrice, blacklist]);

    const bestValueId = useMemo(() => {
        if (results.length < 3) return null;
        const validItems = results.filter(i => i.price > 0 && i.rating >= 4.5);
        if (validItems.length === 0) return null;
        return validItems.sort((a, b) => a.price - b.price)[0]?.id;
    }, [results]);

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-1000 pb-20">
            {/* Header section */}
            <div className="relative">
                <div className="absolute -left-20 -top-20 w-64 h-64 bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none"></div>
                <div className="flex flex-col gap-3 relative z-10">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-200">
                            <Hotel className="w-8 h-8 text-white" />
                        </div>
                        <div>
                            <div className="flex items-center gap-3">
                                <h1 className="text-4xl font-[900] tracking-tight text-slate-900">주변 숙박 시설 실시간 시세 분석</h1>
                                <span className="px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-black rounded-full border border-indigo-100 uppercase tracking-widest shadow-sm">
                                    전주관광호텔
                                </span>
                            </div>
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mt-2">
                                <p className="text-slate-500 font-medium text-lg">
                                    실시간 경쟁사 가격 추적 및 데이터 분석 시스템
                                </p>
                                <div className="flex items-center gap-4">
                                    {(isRefreshing || isAutoRefreshing) && (
                                        <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-full text-xs font-black animate-pulse border border-blue-100 shadow-sm">
                                            <RefreshCw className="w-3 h-3 animate-spin" />
                                            {isAutoRefreshing ? '자동 데이터 업데이트 중...' : '실시간 업데이트 중...'}
                                        </div>
                                    )}
                                    <Button 
                                        variant="outline" 
                                        className="flex items-center gap-2 border-indigo-200 text-indigo-700 hover:bg-indigo-50 font-black text-sm bg-white/50 backdrop-blur shadow-sm h-11 px-6 rounded-xl hover:scale-105 transition-all"
                                        onClick={refreshFavorites}
                                        disabled={loading || isRefreshing || isAutoRefreshing || Object.keys(favorites).length === 0}
                                    >
                                        <RefreshCw className={cn("w-4 h-4", (loading || isRefreshing || isAutoRefreshing) && "animate-spin")} />
                                        전체 즐겨찾기 실시간 업데이트 ({format(new Date(), 'M/d')})
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <Tabs defaultValue="search" className="space-y-8">
                <div className="flex justify-start">
                    <TabsList className="bg-slate-100/50 p-1.5 rounded-2xl ring-1 ring-slate-200">
                        <TabsTrigger 
                            value="search" 
                            className="px-6 py-2.5 rounded-xl font-black text-xs data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-lg transition-all flex items-center gap-2"
                        >
                            <List className="w-4 h-4" />
                            실시간 시세 검색
                        </TabsTrigger>
                        <TabsTrigger 
                            value="favorites" 
                            className="px-6 py-2.5 rounded-xl font-black text-xs data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-lg transition-all flex items-center gap-2"
                        >
                            즐겨찾기 분석
                        </TabsTrigger>
                    </TabsList>
                </div>

                <TabsContent value="search" className="space-y-8 mt-0 focus-visible:outline-none">
                    <Card className="border-none shadow-2xl shadow-indigo-100/50 bg-white/60 backdrop-blur-xl overflow-hidden ring-1 ring-white/20">
                        <CardContent className="p-8">
                            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                                <div className="space-y-2 lg:col-span-1">
                                    <label className="text-xs font-black text-slate-500 uppercase tracking-tighter flex items-center gap-2">
                                        <Search className="w-3 h-3" />
                                        검색 키워드
                                    </label>
                                    <Input
                                        className="h-12 rounded-xl bg-white border-slate-100 font-bold focus:ring-2 focus:ring-indigo-500/20"
                                        value={keyword}
                                        onChange={(e) => setKeyword(e.target.value)}
                                        placeholder="예: 전주 객사, 전주 호텔"
                                    />
                                </div>
                                <div className="space-y-2 lg:col-span-1">
                                    <label className="text-xs font-black text-slate-500 uppercase tracking-tighter flex items-center gap-2">
                                        <TrendingDown className="w-3 h-3" />
                                        체크인 날짜
                                    </label>
                                    <Input
                                        type="date"
                                        className="h-12 rounded-xl bg-white border-slate-100 font-bold"
                                        value={checkIn}
                                        onChange={(e) => setCheckIn(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2 lg:col-span-1">
                                    <label className="text-xs font-black text-slate-500 uppercase tracking-tighter flex items-center gap-2">
                                        <Filter className="w-3 h-3 text-indigo-500" />
                                        데이터 조회 수
                                    </label>
                                    <select
                                        className="w-full h-12 px-3 rounded-xl bg-white border border-slate-100 font-bold text-sm focus:ring-2 focus:ring-indigo-500/20 outline-none"
                                        value={limit}
                                        onChange={(e) => setLimit(Number(e.target.value))}
                                    >
                                        <option value={20}>20개 항목</option>
                                        <option value={50}>50개 항목</option>
                                        <option value={100}>100개 항목 (권장)</option>
                                        <option value={200}>200개 항목</option>
                                    </select>
                                </div>
                                <div className="space-y-2 lg:col-span-1">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-black text-slate-500 uppercase tracking-tighter flex items-center gap-2">
                                            <Hotel className="w-3 h-3 text-indigo-500" />
                                            하모니 기준가
                                        </label>
                                        <Button 
                                            variant="ghost" 
                                            size="sm" 
                                            onClick={() => setBaselinePrice(defaultBaselinePrice)}
                                            className="h-5 px-1.5 text-[9px] font-black text-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 gap-1 rounded-lg"
                                        >
                                            <RefreshCw className="w-2.5 h-2.5" />
                                            동기화
                                        </Button>
                                    </div>
                                    <Input 
                                        type="text" 
                                        placeholder="65,000" 
                                        value={baselinePrice.toLocaleString()} 
                                        onChange={(e) => {
                                            const val = e.target.value.replace(/,/g, '');
                                            if (!isNaN(Number(val))) setBaselinePrice(Number(val));
                                        }}
                                        className="h-12 bg-white border-slate-100 rounded-xl font-black text-lg text-indigo-600 focus:ring-indigo-500/20 focus:border-indigo-500"
                                    />
                                </div>
                                <div className="flex items-end">
                                    <Button
                                        onClick={() => handleSearch()}
                                        disabled={loading}
                                        className="w-full h-12 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow-xl shadow-indigo-200 transition-all gap-3 active:scale-95 text-sm"
                                    >
                                        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                                        분석 시작하기
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ── 즐겨찾기 고정 패널 ── */}
                    {Object.keys(favorites).length > 0 && (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between px-1">
                                <div className="flex items-center gap-2">
                                    <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                                    <span className="text-sm font-black text-slate-700">추적 중인 업체</span>
                                    <span className="text-xs font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">{Object.keys(favorites).length}개</span>
                                </div>
                                <Button size="sm" variant="outline" onClick={refreshFavorites}
                                    disabled={isRefreshing || loading || isAutoRefreshing}
                                    className="h-7 px-3 rounded-xl text-[10px] font-black gap-1.5 border-amber-200 text-amber-600 hover:bg-amber-50">
                                    <RefreshCw className={cn("w-3 h-3", (isRefreshing || isAutoRefreshing) && "animate-spin")} />
                                    가격 갱신
                                </Button>
                            </div>
                            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
                                {Object.keys(favorites).map(name => {
                                    const normN = normalizeHotelName(name);
                                    const histKey = Object.keys(allHistory).find(k => normalizeHotelName(k) === normN);
                                    const hist = histKey ? allHistory[histKey] : [];
                                    const latest = hist[0];
                                    const prev = hist[1];
                                    const latestPrice = latest?.price || 0;
                                    const prevPrice = prev?.price || 0;
                                    const trend = latestPrice > 0 && prevPrice > 0
                                        ? (latestPrice > prevPrice ? 'up' : latestPrice < prevPrice ? 'down' : 'flat') : 'none';
                                    const currentResult = results.find(r => normalizeHotelName(r.name) === normN);
                                    const displayPrice = currentResult?.price || latestPrice;
                                    const thumb = favorites[name]?.thumbnail || getHotelFallback(name);
                                    const lastDate = latest?.searchedAt instanceof Date
                                        ? latest.searchedAt
                                        : latest?.searchedAt ? new Date(latest.searchedAt) : null;
                                    return (
                                        <div key={name} className="flex-shrink-0 w-44 bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all overflow-hidden group">
                                            <div className="relative h-20 bg-slate-100">
                                                <img src={thumb} alt={name} className="w-full h-full object-cover"
                                                    onError={(e) => { (e.target as HTMLImageElement).src = getHotelFallback(name); }} />
                                                {trend !== 'none' && (
                                                    <span className={cn("absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-lg text-[9px] font-black shadow",
                                                        trend === 'up' ? "bg-rose-500 text-white" : trend === 'down' ? "bg-emerald-500 text-white" : "bg-slate-400 text-white")}>
                                                        {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'}
                                                    </span>
                                                )}
                                                <button onClick={() => toggleFavorite(currentResult || { name, id: name } as any)}
                                                    className="absolute top-1.5 right-1.5 w-6 h-6 bg-white/90 rounded-full flex items-center justify-center shadow hover:bg-rose-50 transition-all">
                                                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                                                </button>
                                            </div>
                                            <div className="p-2.5">
                                                <p className="text-[11px] font-black text-slate-800 leading-tight truncate mb-1">{name}</p>
                                                {displayPrice > 0 ? (
                                                    <p className="text-sm font-[900] text-indigo-600 tabular-nums">₩{displayPrice.toLocaleString()}</p>
                                                ) : (
                                                    <p className="text-[10px] font-bold text-slate-300">가격 정보 없음</p>
                                                )}
                                                {lastDate && (
                                                    <p className="text-[9px] text-slate-400 font-bold mt-0.5">{format(lastDate, 'MM.dd HH:mm')} 기준</p>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className="p-5 bg-rose-50 border border-rose-100 rounded-3xl text-rose-600 font-bold text-sm flex items-center gap-3 shadow-sm">
                            <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center text-rose-600">!</div>
                            {error}
                        </div>
                    )}

                    {!loading && comparisonAnalysis && (
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <Card className="border-none shadow-xl shadow-indigo-100/30 bg-indigo-600 text-white overflow-hidden relative group">
                                <CardContent className="p-6 relative z-10">
                                    <p className="text-indigo-100 text-[10px] font-black uppercase tracking-widest mb-1">전주관광호텔 시장 순위</p>
                                    <div className="flex items-baseline gap-2">
                                        <h3 className="text-3xl font-[900]">{comparisonAnalysis.ourRank}위</h3>
                                        <span className="text-sm font-bold opacity-80">/ 전체 {comparisonAnalysis.totalCount}개 업체 중</span>
                                    </div>
                                    <p className="text-[10px] font-bold text-indigo-200 mt-2">
                                        해당 지역 상위 {Math.round((comparisonAnalysis.ourRank / comparisonAnalysis.totalCount) * 100)}% 이내 가격대
                                    </p>
                                </CardContent>
                            </Card>
                            <Card className="border-none shadow-xl shadow-slate-100/30 bg-white overflow-hidden group border border-slate-50">
                                <CardContent className="p-6 text-center">
                                    <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1 text-left">시장 평균가 (이상치 제외)</p>
                                    <div className="flex items-baseline gap-1 justify-center mt-2">
                                        <h3 className="text-2xl font-[900] text-slate-800">{Math.round(comparisonAnalysis.avg).toLocaleString()}</h3>
                                        <span className="text-sm font-bold text-slate-400">원</span>
                                    </div>
                                </CardContent>
                            </Card>
                            <Card className="border-none shadow-xl shadow-emerald-100/30 bg-white overflow-hidden group border border-emerald-50">
                                <CardContent className="p-6">
                                    <p className="text-emerald-600 text-[10px] font-black uppercase tracking-widest mb-1">최저가 업체</p>
                                    <div className="flex flex-col">
                                        <span className="text-xs font-black text-slate-400 truncate mb-1">{comparisonAnalysis.minName}</span>
                                        <div className="flex items-baseline gap-1">
                                            <h3 className="text-xl font-[900] text-slate-900">{comparisonAnalysis.minPrice.toLocaleString()}</h3>
                                            <span className="text-xs font-bold text-slate-400">원</span>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                            <Card className="border-none shadow-xl shadow-rose-100/30 bg-white overflow-hidden group border border-rose-50">
                                <CardContent className="p-6">
                                    <p className="text-rose-600 text-[10px] font-black uppercase tracking-widest mb-1">최고가 업체</p>
                                    <div className="flex flex-col">
                                        <span className="text-xs font-black text-slate-400 truncate mb-1">{comparisonAnalysis.maxName}</span>
                                        <div className="flex items-baseline gap-1">
                                            <h3 className="text-xl font-[900] text-slate-900">{comparisonAnalysis.maxPrice.toLocaleString()}</h3>
                                            <span className="text-xs font-bold text-slate-400">원</span>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    )}

                    <div className="space-y-4">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 px-2">
                            <div className="flex items-center gap-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-1.5 h-8 bg-indigo-600 rounded-full"></div>
                                    <h2 className="text-xl font-black text-slate-900 tracking-tight">
                                        검색 결과 <span className="text-indigo-600 ml-1">{filteredAndSortedResults.length}건</span>
                                    </h2>
                                </div>
                                
                                <div className="flex items-center gap-2 border-l border-slate-200 pl-4 h-8">
                                    <Button
                                        variant={showOnlyFavorites ? "default" : "outline"}
                                        size="sm"
                                        onClick={() => setShowOnlyFavorites(!showOnlyFavorites)}
                                        className={cn(
                                            "rounded-xl h-8 font-black text-[10px] gap-1.5 transition-all px-3",
                                            showOnlyFavorites ? "bg-amber-500 hover:bg-amber-600 text-white border-none shadow-lg shadow-amber-100" : "text-slate-400 border-slate-200"
                                        )}
                                    >
                                        <Star className={cn("w-3.5 h-3.5", showOnlyFavorites && "fill-white")} />
                                        즐겨찾기만 보기
                                    </Button>
                                    {Object.keys(favorites).length > 0 && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={refreshFavorites}
                                            disabled={loading || isRefreshing || isAutoRefreshing}
                                            className="rounded-xl h-8 font-black text-[10px] gap-1.5 border-amber-200 text-amber-600 hover:bg-amber-50"
                                        >
                                            <RefreshCw className={cn("w-3.5 h-3.5", (loading || isRefreshing || isAutoRefreshing) && "animate-spin")} />
                                            즐겨찾기 갱신
                                        </Button>
                                    )}
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setShowBlacklistModal(true)}
                                        className="rounded-xl h-8 font-black text-[10px] gap-1.5 border-rose-200 text-rose-600 hover:bg-rose-50"
                                    >
                                        <XCircle className="w-3.5 h-3.5" />
                                        블랙리스트 관리
                                    </Button>
                                    <div className="flex bg-slate-100 p-1 rounded-xl">
                                        {(['all', 'hotel', 'motel'] as const).map((cat) => (
                                            <button
                                                key={cat}
                                                onClick={() => setSelectedCategory(cat)}
                                                className={cn(
                                                    "px-4 py-1.5 text-[10px] font-black rounded-lg transition-all min-w-[50px]",
                                                    selectedCategory === cat ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                                                )}
                                            >
                                                {cat === 'all' ? '전체' : cat === 'hotel' ? '호텔' : '모텔'}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 bg-slate-100/50 p-1 rounded-2xl ring-1 ring-slate-200">
                                <div className="flex gap-1">
                                    {[
                                        { id: 'price_asc', label: '최저가순' },
                                        { id: 'rating_desc', label: '평점순' },
                                        { id: 'reviews_desc', label: '리뷰많은순' }
                                    ].map((opt) => (
                                        <button
                                            key={opt.id}
                                            onClick={() => setSortOption(opt.id as SortOption)}
                                            className={cn(
                                                "px-4 py-2 text-[10px] font-black rounded-xl transition-all flex items-center gap-2",
                                                sortOption === opt.id
                                                    ? "bg-white text-indigo-600 shadow-sm"
                                                    : "text-slate-400 hover:text-slate-600"
                                            )}
                                        >
                                            {sortOption === opt.id && <ArrowUpDown className="w-3 h-3" />}
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <Card className="border-none shadow-2xl shadow-slate-200/40 overflow-hidden bg-white/70 backdrop-blur-sm rounded-3xl">
                            <Table>
                                <TableHeader className="bg-slate-50/80">
                                    <TableRow className="border-slate-100 hover:bg-transparent">
                                        <TableHead className="font-black text-slate-400 uppercase text-[10px] tracking-widest py-6 pl-8">숙박 시설 명</TableHead>
                                        <TableHead className="font-black text-slate-400 uppercase text-[10px] tracking-widest py-6">카테고리</TableHead>
                                        <TableHead className="font-black text-slate-400 uppercase text-[10px] tracking-widest py-6 text-center">평점/리뷰</TableHead>
                                        <TableHead className="font-black text-slate-400 uppercase text-[10px] tracking-widest py-6 text-center">야놀자 시세</TableHead>
                                        <TableHead className="font-black text-slate-400 uppercase text-[10px] tracking-widest py-6 text-right pr-8">하모니 대비</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {loading ? (
                                        Array(5).fill(0).map((_, i) => (
                                            <TableRow key={i} className="animate-pulse border-slate-50">
                                                <TableCell colSpan={5} className="py-8 px-8">
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-20 h-20 bg-slate-100 rounded-3xl"></div>
                                                        <div className="flex-1 space-y-3">
                                                            <div className="h-4 bg-slate-100 rounded w-1/3"></div>
                                                            <div className="h-3 bg-slate-100 rounded w-1/4"></div>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    ) : filteredAndSortedResults.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="h-[400px] text-center text-slate-300">
                                                <div className="flex flex-col items-center justify-center gap-4 opacity-40">
                                                    <Search className="w-16 h-16" />
                                                    <p className="font-bold">분석 결과가 없습니다. 조회를 시작해주세요.</p>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredAndSortedResults.map((item) => {
                                            const isBestValue = item.id === bestValueId;
                                            const isFav = !!favorites[item.name];
                                            const priceDiff = item.price - baselinePrice;
                                            
                                            return (
                                                <TableRow key={item.id} className="group border-slate-50 hover:bg-slate-50/50 transition-all">
                                                    <TableCell className="py-5 pl-8">
                                                        <div className="flex items-center gap-4">
                                                            <div className="relative">
                                                                <img 
                                                                    src={item.thumbnail} 
                                                                    alt={item.name} 
                                                                    className="w-16 h-16 rounded-2xl object-cover shadow-sm group-hover:shadow-md transition-all" 
                                                                    onError={(e) => {
                                                                        (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=300&q=80";
                                                                    }}
                                                                />
                                                                {isBestValue && (
                                                                    <div className="absolute -top-2 -left-2 bg-amber-400 text-white p-1 rounded-lg shadow-lg">
                                                                        <Sparkles className="w-3 h-3 fill-white" />
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="flex flex-col">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="font-black text-slate-800 text-sm group-hover:text-indigo-600 transition-colors uppercase whitespace-normal break-all">{item.name}</span>
                                    <button 
                                                                        onClick={() => toggleFavorite(item)}
                                                                        className={cn(
                                                                            "p-1.5 rounded-lg transition-all",
                                                                            isFav ? "bg-amber-50 text-amber-500" : "text-slate-300 hover:text-slate-400 hover:bg-slate-100"
                                                                        )}
                                                                        title="즐겨찾기"
                                                                    >
                                                                        <Star className={cn("w-3.5 h-3.5", isFav && "fill-amber-500")} />
                                                                    </button>
                                                                    <button 
                                                                        onClick={() => toggleBlacklist(item)}
                                                                        className="p-1.5 rounded-lg text-slate-300 hover:text-rose-500 hover:bg-rose-50 transition-all flex items-center gap-1"
                                                                        title="블랙리스트(검색 제외) 추가"
                                                                    >
                                                                        <XCircle className="w-3.5 h-3.5" />
                                                                        <span className="text-[8px] font-bold">차단</span>
                                                                    </button>
                                                                </div>
                                                                <a 
                                                                    href={item.originalUrl} 
                                                                    target="_blank" 
                                                                    rel="noopener noreferrer"
                                                                    className="text-[10px] text-slate-400 font-bold flex items-center gap-1 hover:text-indigo-500"
                                                                >
                                                                    플랫폼 바로가기 <ExternalLink className="w-2.5 h-2.5" />
                                                                </a>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="outline" className="rounded-lg bg-slate-50 text-slate-500 text-[10px] font-black border-slate-100 uppercase tracking-tighter">
                                                            {item.category || '숙박시설'}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <div className="flex flex-col items-center">
                                                            <div className="flex items-center gap-1">
                                                                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                                                                <span className="text-sm font-black text-slate-800">{item.rating || '0.0'}</span>
                                                            </div>
                                                            <span className="text-[10px] font-bold text-slate-400">{item.reviewCount?.toLocaleString()} 리뷰</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <div className="flex flex-col">
                                                            <span className="text-lg font-[900] text-slate-900 leading-tight">
                                                                {item.price.toLocaleString()}
                                                                <span className="text-xs ml-0.5 opacity-40 uppercase font-black tracking-tighter">KRW</span>
                                                            </span>
                                                            <span className="text-[10px] text-indigo-400 font-black uppercase tracking-tighter">야놀자 최저가</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right pr-8">
                                                        <div className={cn(
                                                            "inline-flex flex-col items-end px-4 py-2 rounded-2xl",
                                                            priceDiff > 0 ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"
                                                        )}>
                                                            <span className="text-sm font-black">
                                                                {priceDiff > 0 ? '+' : ''}{priceDiff.toLocaleString()}
                                                            </span>
                                                            <span className="text-[10px] font-bold opacity-80">
                                                                {priceDiff > 0 ? '하모니보다 비쌈' : '하모니보다 저렴'}
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </Card>
                    </div>
                </TabsContent>

                <TabsContent value="favorites" className="space-y-8 mt-0 focus-visible:outline-none">
                    {Object.keys(favorites).length === 0 ? (
                        <Card className="border-none shadow-2xl shadow-slate-200/40 h-[500px] flex items-center justify-center bg-white/70 backdrop-blur-sm rounded-3xl">
                            <div className="flex flex-col items-center gap-6 opacity-40">
                                <Star className="w-20 h-20" />
                                <div className="text-center space-y-2">
                                    <h3 className="text-xl font-black text-slate-800">등록된 즐겨찾기가 없습니다</h3>
                                    <p className="text-sm font-bold text-slate-500">관심 있는 업체를 즐겨찾기에 추가하여 <br /> 실시간 가격 변동 리포트를 받아보세요.</p>
                                </div>
                            </div>
                        </Card>
                    ) : (
                        <div className="space-y-12">
                            {/* Unified Comparison Chart */}
                            <Card className="border-none shadow-2xl shadow-indigo-100/30 bg-white/80 backdrop-blur-xl rounded-[40px] overflow-hidden border border-white/20">
                                <CardHeader className="px-10 pt-10 pb-2">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-5">
                                            <div className="p-4 bg-indigo-600 rounded-3xl shadow-xl shadow-indigo-200 text-white">
                                                <TrendingUp className="w-6 h-6" />
                                            </div>
                                            <div>
                                                <CardTitle className="text-2xl font-[900] text-slate-900 tracking-tight">즐겨찾기 업체 통합 비교</CardTitle>
                                                <CardDescription className="text-slate-400 font-bold text-sm mt-1">
                                                    선택된 업체들의 실시간 최저가 변동 추이를 한눈에 파악합니다.
                                                </CardDescription>
                                            </div>
                                        </div>
                                        <Button 
                                            variant="outline" 
                                            onClick={refreshFavorites}
                                            disabled={loading}
                                            className="h-12 px-6 rounded-2xl font-black text-xs gap-3 border-slate-200 hover:bg-slate-50 transition-all active:scale-95"
                                        >
                                            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
                                            전체 새로고침
                                        </Button>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-10 pt-6">
                                    <div className="min-h-[450px]">
                                        <PriceHistoryChart 
                                            data={Object.values(allHistory).flat()} 
                                            baselinePrice={baselinePrice}
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Detailed Cards Grid */}
                            <div className="space-y-6">
                                <div className="flex items-center gap-3 ml-2">
                                    <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                                    <h2 className="text-xl font-black text-slate-900">관리 중인 업체 목록</h2>
                                    <Badge className="bg-slate-100 text-slate-500 border-none font-black px-2.5 py-1 rounded-lg">
                                        {Object.keys(favorites).filter(name => !blacklist.has(name)).length}개
                                    </Badge>
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                    {Object.keys(favorites)
                                        .filter(name => !blacklist.has(name))
                                        .map(hotelName => {
                                        const normalizedName = normalizeHotelName(hotelName);
                                        
                                        // Find history using normalized name
                                        const historyKey = Object.keys(allHistory).find(k => normalizeHotelName(k) === normalizedName);
                                        const historyItems = historyKey ? allHistory[historyKey] : [];
                                        
                                        // Find current result using normalized name
                                        const currentResult = results.find(r => normalizeHotelName(r.name) === normalizedName);
                                        
                                        // Create a dummy result if not in current search but we have history
                                        const itemToRender = currentResult || {
                                            id: hotelName,
                                            name: hotelName,
                                            price: historyItems[historyItems.length - 1]?.price || 0,
                                            rating: historyItems[historyItems.length - 1]?.rating || 0.0,
                                            reviewCount: historyItems[historyItems.length - 1]?.reviewCount || 0,
                                            thumbnail: favorites[hotelName]?.thumbnail || '', 
                                            category: favorites[hotelName]?.category || '관리 업체',
                                            provider: 'yanolja'
                                        } as any;

                                        return (
                                            <HotelTrendCard 
                                                key={hotelName}
                                                name={hotelName}
                                                category={itemToRender.category}
                                                thumbnail={itemToRender.thumbnail}
                                                currentPrice={itemToRender.price}
                                                prices={itemToRender.prices || { yanolja: itemToRender.price }}
                                                rating={itemToRender.rating}
                                                reviewCount={itemToRender.reviewCount}
                                                originalUrl={itemToRender.originalUrl || '#'}
                                                history={historyItems}
                                                baselinePrice={baselinePrice}
                                                onToggleFavorite={() => { toggleFavorite(itemToRender); }}
                                            />
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}
                </TabsContent>
            </Tabs>
            {/* Blacklist Management Modal */}
            {showBlacklistModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <Card className="w-full max-w-lg border-none shadow-2xl rounded-[32px] overflow-hidden bg-white">
                        <CardHeader className="bg-slate-50 border-b border-slate-100 p-8">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="p-3 bg-rose-100 text-rose-600 rounded-2xl">
                                        <XCircle className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-xl font-black text-slate-900 tracking-tight">블랙리스트 관리</CardTitle>
                                        <CardDescription className="text-slate-500 font-bold text-xs mt-0.5">검색 결과에서 제외된 업체 목록입니다.</CardDescription>
                                    </div>
                                </div>
                                <Button variant="ghost" size="icon" onClick={() => setShowBlacklistModal(false)} className="rounded-xl hover:bg-slate-200">
                                    <XCircle className="w-5 h-5 text-slate-400" />
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="p-8">
                            {blacklist.size === 0 ? (
                                <div className="text-center py-12 space-y-4 opacity-40">
                                    <List className="w-12 h-12 mx-auto text-slate-300" />
                                    <p className="font-bold text-slate-500">차단된 업체가 없습니다.</p>
                                </div>
                            ) : (
                                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                    {Array.from(blacklist).map(name => (
                                        <div key={name} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 group hover:border-indigo-100 hover:bg-indigo-50/30 transition-all">
                                            <span className="font-bold text-slate-700 text-sm">{name}</span>
                                            <Button 
                                                variant="ghost" 
                                                size="sm" 
                                                onClick={() => toggleBlacklist(name)}
                                                className="h-8 px-3 rounded-xl font-black text-[10px] text-rose-500 hover:text-white hover:bg-rose-500 transition-all"
                                            >
                                                해제하기
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <div className="mt-8">
                                <Button 
                                    className="w-full h-12 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-black shadow-xl shadow-slate-200 transition-all active:scale-95"
                                    onClick={() => setShowBlacklistModal(false)}
                                >
                                    닫기
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
}
