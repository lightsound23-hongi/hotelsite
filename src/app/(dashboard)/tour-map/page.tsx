"use client";

import { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import { Plus, MapPin, Search, Store, Landmark, Ticket, Save, Trash2, Edit2, ExternalLink, Globe, Layers, RefreshCw } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { INITIAL_MAP_DATA, MapMarker } from "@/lib/firebase/mapData";
import { geocodeAddress } from "@/lib/utils/geocoding";
import { getMapMarkers, saveMapMarkers, deleteMarker as deleteFromDb } from "@/lib/firebase/mapService";
import { useEffect } from "react";
import { useAlert } from "@/lib/contexts/AlertContext";

// Dynamically import map to avoid SSR issues
const JeonjuMap = dynamic(() => import("@/components/map/JeonjuMap"), {
    ssr: false,
    loading: () => <div className="w-full h-[400px] bg-slate-100 animate-pulse flex items-center justify-center rounded-xl">지도를 불러오는 중...</div>
});

export default function TourMapAdmin() {
    const [markers, setMarkers] = useState<MapMarker[]>(INITIAL_MAP_DATA);
    const [activeTab, setActiveTab] = useState("map");
    const [mapStyle, setMapStyle] = useState<"simple" | "realistic">("simple");
    const [searchQuery, setSearchQuery] = useState("");
    const [editingMarker, setEditingMarker] = useState<Partial<MapMarker> | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [loading, setLoading] = useState(false);
    const [lastUpdated, setLastUpdated] = useState<string | null>(null);
    const [mapCenter, setMapCenter] = useState<[number, number]>([35.8175, 127.1436]);
    const [mapZoom, setMapZoom] = useState(15);
    const [isEditMode, setIsEditMode] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [activeCategory, setActiveCategory] = useState<"ALL" | "RESTAURANT" | "LANDMARK">("ALL");
    const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null);
    const { showAlert } = useAlert();

    // Initial Load from Firestore
    useEffect(() => {
        const loadMarkers = async () => {
            setLoading(true);
            const data = await getMapMarkers();
            if (data && data.length > 0) {
                setMarkers(data);
            }
            setLoading(false);
        };
        loadMarkers();
    }, []);

    const handleMarkerUpdate = (id: string, position: [number, number]) => {
        setMarkers(prev => {
            const exists = prev.find(m => m.id === id);
            if (exists) {
                return prev.map(m => m.id === id ? { ...m, position } : m);
            } else if (id === 'hotel-center') {
                return [...prev, { id, name: "전주관광호텔", position, type: 'spot', category: 'Attraction', address: "전북 전주시 완산구 고사동 394-4" }];
            }
            return prev;
        });
        setLastUpdated(new Date().toLocaleTimeString());
    };

    const handleSavePositions = async () => {
        setIsSaving(true);
        try {
            await saveMapMarkers(markers);
            setIsEditMode(false);
            setLastUpdated(`Saved at ${new Date().toLocaleTimeString()}`);
        } catch (error) {
            showAlert({
                title: "오류",
                message: "저장 중 오류가 발생했습니다.",
                type: "error"
            });
        } finally {
            setIsSaving(false);
        }
    };

    const handleResetToDefaults = async () => {
        showAlert({
            title: "데이터 초기화",
            message: "모든 데이터를 초기 설정으로 리셋하시겠습니까? 기존의 모든 커스텀 수정 사항이 삭제됩니다.",
            type: "warning",
            showCancel: true,
            confirmText: "리셋 실행",
            cancelText: "취소",
            onConfirm: async () => {
                setIsSaving(true);
                try {
                    await saveMapMarkers(INITIAL_MAP_DATA);
                    setMarkers(INITIAL_MAP_DATA);
                    setLastUpdated(`Reset completed at ${new Date().toLocaleTimeString()}`);
                    window.location.reload(); // Refresh to ensure everything syncs
                } catch (error) {
                    showAlert({
                        title: "오류",
                        message: "리셋 중 오류가 발생했습니다.",
                        type: "error"
                    });
                } finally {
                    setIsSaving(false);
                }
            }
        });
    };

    const focusOnMarker = (marker: MapMarker) => {
        setMapCenter(marker.position);
        setMapZoom(17);
    };

    // Stats
    const stats = useMemo(() => ({
        total: markers.length,
        spots: markers.filter(m => m.type === 'spot').length,
        stores: markers.filter(m => m.type === 'store').length,
        coupons: markers.filter(m => m.coupon).length
    }), [markers]);

    const filteredMarkers = useMemo(() => {
        return markers.filter(m => {
            const matchesSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                m.address?.toLowerCase().includes(searchQuery.toLowerCase());
            
            const matchesCategory = activeCategory === "ALL" || 
                                  (activeCategory === "RESTAURANT" && (m.category === 'Restaurant' || m.type === 'store')) ||
                                  (activeCategory === "LANDMARK" && (m.category === 'Attraction' || m.type === 'spot'));
            
            return matchesSearch && matchesCategory;
        });
    }, [markers, searchQuery, activeCategory]);

    const handleAdd = async () => {
        if (!editingMarker?.name || !editingMarker?.address) {
            showAlert({
                title: "알림",
                message: "이름과 주소를 입력해주세요.",
                type: "warning"
            });
            return;
        }

        setLoading(true);
        const coords = await geocodeAddress(editingMarker.address);
        setLoading(false);

        if (!coords) {
            showAlert({
                title: "좌표 변환 실패",
                message: "주소를 좌표로 변환할 수 없습니다. 주소를 다시 확인해주세요.",
                type: "error"
            });
            return;
        }

        if (editingMarker?.id) {
            // Edit existing
            setMarkers(markers.map(m => m.id === editingMarker.id ? { ...editingMarker, position: coords } as MapMarker : m));
        } else {
            // Add new
            const newMarker: MapMarker = {
                id: Math.random().toString(36).substr(2, 9),
                name: editingMarker.name || "",
                address: editingMarker.address || "",
                type: editingMarker.type as "spot" | "store" || "store",
                category: editingMarker.category as any || "Other",
                description: editingMarker.description || "",
                coupon: editingMarker.coupon || "",
                position: coords
            };
            setMarkers([...markers, newMarker]);
        }

        setEditingMarker(null);
        setIsAdding(false);
    };

    const handleDelete = (id: string) => {
        showAlert({
            title: "장소 삭제",
            message: "정말로 이 장소를 삭제하시겠습니까?",
            type: "error",
            showCancel: true,
            confirmText: "삭제",
            cancelText: "취소",
            onConfirm: () => {
                setMarkers(markers.filter(m => m.id !== id));
            }
        });
    };

    return (
        <div className="flex flex-col gap-6 p-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 mt-2">
                <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase flex items-center gap-3">
                        <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200">
                            <MapPin className="w-6 h-6 text-white" />
                        </div>
                        전주관광호텔 디지털 관광 지도 관리
                    </h1>
                    <p className="text-sm text-slate-500 font-bold mt-2 ml-15">전주 지역 주요 관광 명소 및 맛집 마커 통합 제어 시스템</p>
                </div>
                <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl shadow-premium-lg border border-white/20">
                    <Link 
                        href="/map" 
                        target="_blank"
                        className={cn(
                            buttonVariants({ variant: "outline" }),
                            "h-10 bg-white text-indigo-600 hover:bg-indigo-50 border-indigo-100 text-[10px] font-black px-6 rounded-xl shadow-sm uppercase tracking-widest gap-2"
                        )}
                    >
                        <Globe size={14} /> View Customer Map
                    </Link>
                    <div className="w-[1px] h-6 bg-slate-200 mx-1" />
                    <Tabs value={activeCategory} onValueChange={(v) => setActiveCategory(v as any)} className="w-full">
                        <TabsList className="bg-transparent h-10 gap-1">
                            <TabsTrigger value="ALL" className="rounded-[10px] px-6 h-8 font-black text-[10px] uppercase tracking-widest data-[state=active]:bg-slate-900 data-[state=active]:text-white transition-all">전체</TabsTrigger>
                            <TabsTrigger value="RESTAURANT" className="rounded-[10px] px-6 h-8 font-black text-[10px] uppercase tracking-widest data-[state=active]:bg-indigo-600 data-[state=active]:text-white transition-all">맛집·카페</TabsTrigger>
                            <TabsTrigger value="LANDMARK" className="rounded-[10px] px-6 h-8 font-black text-[10px] uppercase tracking-widest data-[state=active]:bg-emerald-600 data-[state=active]:text-white transition-all">명소·관광</TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: "전체 등록 장소", value: stats.total, icon: MapPin, color: "slate" },
                    { label: "주요 명소", value: stats.spots, icon: Landmark, color: "indigo" }, // emerald-ish but consistent with theme
                    { label: "제휴 업체", value: stats.stores, icon: Store, color: "blue" },
                    { label: "활성 쿠폰", value: stats.coupons, icon: Ticket, color: "amber" }
                ].map((stat, i) => (
                    <Card key={i} className="bg-white/40 backdrop-blur-xl border border-white/40 shadow-premium-sm hover:shadow-premium-md transition-all duration-300 rounded-3xl overflow-hidden group">
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stat.label}</p>
                                    <h3 className="text-3xl font-black mt-1 text-slate-900 tracking-tight">{stat.value}</h3>
                                </div>
                                <div className={`p-3 bg-${stat.color === 'slate' ? 'slate' : stat.color + '-500/10'} rounded-2xl text-${stat.color === 'slate' ? 'slate-500' : stat.color + '-600'} group-hover:scale-110 transition-transform`}>
                                    <stat.icon size={24} strokeWidth={2.5} />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="bg-white/40 backdrop-blur-md p-1 mb-6 rounded-2xl border border-white/20 shadow-premium-sm">
                    <TabsTrigger value="map" className="gap-2 px-8 py-2 rounded-xl font-bold text-xs data-[state=active]:bg-indigo-600 data-[state=active]:text-white transition-all">
                        <MapPin size={14} /> 통합 지도 관리
                    </TabsTrigger>
                    <TabsTrigger value="stores" className="gap-2 px-8 py-2 rounded-xl font-bold text-xs data-[state=active]:bg-indigo-600 data-[state=active]:text-white transition-all">
                        <Store size={14} /> 제휴 업체 목록
                    </TabsTrigger>
                    <TabsTrigger value="spots" className="gap-2 px-8 py-2 rounded-xl font-bold text-xs data-[state=active]:bg-indigo-600 data-[state=active]:text-white transition-all">
                        <Landmark size={14} /> 관광 명소 목록
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="map" className="mt-0">
                    <Card className="h-[750px] overflow-hidden flex flex-col border-none shadow-2xl bg-white relative rounded-3xl">
                        <CardHeader className="bg-white/90 backdrop-blur border-b py-4 px-8 absolute top-0 left-0 right-0 z-[1000] flex flex-row items-center justify-between">
                            <div className="flex items-center gap-4">
                                <CardTitle className="text-lg flex items-center gap-2"><MapPin className="text-blue-600" /> 통합 디지털 지도</CardTitle>
                                {lastUpdated && (
                                    <span className="text-[11px] bg-amber-100 text-amber-700 px-3 py-1 rounded-full font-bold border border-amber-200">
                                        최근 저장: {lastUpdated}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-4">
                                {isEditMode ? (
                                    <Button
                                        size="sm"
                                        className="h-10 bg-green-600 hover:bg-green-700 text-xs font-black px-6 shadow-xl border-2 border-green-500 animate-pulse rounded-full"
                                        onClick={handleSavePositions}
                                        disabled={isSaving}
                                    >
                                        {isSaving ? "저장 중..." : "✅ 위치 수정 완료 및 저장"}
                                    </Button>
                                ) : (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-10 bg-white text-amber-700 hover:bg-amber-50 border-amber-200 text-xs font-black px-6 rounded-full shadow-sm"
                                        onClick={() => setIsEditMode(true)}
                                    >
                                        📍 드래그 모드 활성화
                                    </Button>
                                )}
                                <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 rounded-full text-[11px] font-black text-blue-600 border border-blue-100 shadow-inner">
                                    <Globe size={14} /> {isEditMode ? '드래그 가능' : '편집 잠금'}
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="p-0 flex-1 relative min-h-0 pt-20">
                            <JeonjuMap
                                markers={markers}
                                center={mapCenter}
                                zoom={mapZoom}
                                editable={isEditMode}
                                onMarkerUpdate={handleMarkerUpdate}
                            />

                            <div className="absolute bottom-8 right-8 z-[1000] flex flex-col gap-3">
                                <div className="bg-white/90 backdrop-blur shadow-2xl rounded-2xl p-4 border border-white/50 space-y-3 min-w-[200px]">
                                    <div className="flex justify-between items-center text-xs font-bold text-slate-500">
                                        <span>등록 위치 현황</span>
                                        <span className="text-slate-900">{stats.total}</span>
                                    </div>
                                    <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                                        <div className="h-full bg-blue-500" style={{ width: `${(stats.spots / stats.total) * 100}%` }} />
                                    </div>
                                    <div className="flex gap-4">
                                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600">
                                            <div className="w-2 h-2 rounded-full bg-blue-600" /> 주요 명소 {stats.spots}
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-600">
                                            <div className="w-2 h-2 rounded-full bg-amber-600" /> 맛집·카페 {stats.stores}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="stores" className="mt-0 outline-none">
                    <div className="space-y-6">
                        <div className="flex items-center justify-between px-2">
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 tracking-tight">제휴 업체 관리</h2>
                                <p className="text-sm text-slate-500 font-medium">지도에 표시되는 음식점 및 맛집 정보를 현대적인 카드로 관리합니다.</p>
                            </div>
                            <Button onClick={() => { setIsAdding(true); setEditingMarker({ type: 'store', category: 'Restaurant' }); }} className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl px-6 h-12 font-black text-xs shadow-lg shadow-indigo-100 uppercase tracking-wider transition-all hover:scale-[1.02]">
                                <Plus size={18} className="mr-2" /> 새 맛집 등록
                            </Button>
                        </div>

                        {isAdding && editingMarker?.category === 'Restaurant' && (
                            <Card className="bg-indigo-50/50 backdrop-blur-xl border border-indigo-100 rounded-3xl overflow-hidden animate-in fade-in slide-in-from-top-4 duration-300">
                                <CardContent className="p-8">
                                    <h3 className="text-lg font-black text-indigo-900 mb-6 flex items-center gap-2">
                                        <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                                            <Plus className="text-indigo-600 w-4 h-4" />
                                        </div>
                                        신규 업체 정보 입력
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase ml-1">상호명</label>
                                            <Input className="h-12 bg-white rounded-xl border-slate-200 focus:ring-2 focus:ring-indigo-500" placeholder="예: 전주 비빔밥 본점" value={editingMarker?.name || ""} onChange={(e) => setEditingMarker({ ...editingMarker, name: e.target.value })} />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase ml-1">상세 주소</label>
                                            <Input className="h-12 bg-white rounded-xl border-slate-200 focus:ring-2 focus:ring-indigo-500" placeholder="전주시 완산구..." value={editingMarker?.address || ""} onChange={(e) => setEditingMarker({ ...editingMarker, address: e.target.value })} />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase ml-1">특징/메모</label>
                                            <Input className="h-12 bg-white rounded-xl border-slate-200 focus:ring-2 focus:ring-indigo-500" placeholder="대표 메뉴 등" value={editingMarker?.description || ""} onChange={(e) => setEditingMarker({ ...editingMarker, description: e.target.value })} />
                                        </div>
                                        <div className="flex items-end gap-2 pb-0.5">
                                            <Button onClick={handleAdd} className="flex-1 h-12 bg-indigo-600 hover:bg-indigo-700 rounded-xl font-bold">등록하기</Button>
                                            <Button variant="outline" onClick={() => setIsAdding(false)} className="h-12 rounded-xl border-slate-200 text-slate-500">취소</Button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {markers.filter(m => m.category === 'Restaurant').map(m => (
                                <Card key={m.id} className="bg-white/60 backdrop-blur-xl border border-white/40 shadow-premium-sm hover:shadow-premium-lg transition-all duration-300 rounded-3xl overflow-hidden group border-b-4 border-b-slate-100">
                                    <CardContent className="p-0">
                                        <div className="p-6">
                                            <div className="flex justify-between items-start mb-4">
                                                <div className={`w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 group-hover:scale-110 transition-transform duration-500`}>
                                                    <Store size={22} strokeWidth={2.5} />
                                                </div>
                                                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50" onClick={() => { setEditingMarker(m); setIsAdding(true); }}>
                                                        <Edit2 size={14} />
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50" onClick={() => handleDelete(m.id)}>
                                                        <Trash2 size={14} />
                                                    </Button>
                                                </div>
                                            </div>
                                            
                                            <h4 className="text-xl font-black text-slate-900 mb-1">{m.name}</h4>
                                            <p className="text-sm text-slate-500 font-medium flex items-center gap-1.5 mb-4">
                                                <MapPin size={14} className="text-slate-400" />
                                                {m.address}
                                            </p>

                                            <div className="flex flex-wrap gap-2 mb-6">
                                                {m.coupon ? (
                                                    <Badge className="bg-amber-100 text-amber-700 border-amber-200 px-3 py-1 rounded-xl font-black text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                                                        <Ticket size={10} /> {m.coupon}
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="outline" className="text-slate-400 border-slate-200 px-3 py-1 rounded-xl font-bold text-[10px]">쿠폰 미발행</Badge>
                                                )}
                                                <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200 px-3 py-1 rounded-xl font-black text-[10px] uppercase tracking-wider">제휴 업체</Badge>
                                            </div>

                                            <div className="pt-5 border-t border-slate-50 flex items-center justify-between">
                                                <Button 
                                                    variant="outline" 
                                                    className="w-full h-11 rounded-2xl border-slate-100 bg-white/50 text-slate-700 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all font-black text-[11px] uppercase tracking-widest gap-2 shadow-sm"
                                                    onClick={() => {
                                                        showAlert({
                                                            title: "쿠폰 발급/관리",
                                                            message: "쿠폰 내용을 입력하세요 (예: 10% 할인, 무료 음료)",
                                                            isPrompt: true,
                                                            defaultValue: m.coupon || "",
                                                            onPromptConfirm: (coupon) => {
                                                                const updatedMarkers = markers.map(marker => marker.id === m.id ? { ...marker, coupon } : marker);
                                                                setMarkers(updatedMarkers);
                                                                saveMapMarkers(updatedMarkers);
                                                                setLastUpdated(`Coupon Issued: ${new Date().toLocaleTimeString()}`);
                                                            }
                                                        });
                                                    }}
                                                >
                                                    <Ticket size={14} /> 쿠폰 발급/관리
                                                </Button>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="spots" className="mt-0 outline-none">
                    <div className="space-y-6">
                        <div className="flex items-center justify-between px-2">
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 tracking-tight">관광 명소 관리</h2>
                                <p className="text-sm text-slate-500 font-medium">전주 지역의 주요 관광지를 카드로 직관적으로 관리합니다.</p>
                            </div>
                            <Button onClick={() => { setIsAdding(true); setEditingMarker({ type: 'spot', category: 'Attraction' }); }} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl px-6 h-12 font-black text-xs shadow-lg shadow-emerald-100 uppercase tracking-wider transition-all hover:scale-[1.02]">
                                <Plus size={18} className="mr-2" /> 새 명소 등록
                            </Button>
                        </div>

                        {isAdding && editingMarker?.category === 'Attraction' && (
                            <Card className="bg-emerald-50/50 backdrop-blur-xl border border-emerald-100 rounded-3xl overflow-hidden animate-in fade-in slide-in-from-top-4 duration-300">
                                <CardContent className="p-8">
                                    <h3 className="text-lg font-black text-emerald-900 mb-6 flex items-center gap-2">
                                        <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                                            <Plus className="text-emerald-600 w-4 h-4" />
                                        </div>
                                        명소 정보 입력
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase ml-1">명소 명칭</label>
                                            <Input className="h-12 bg-white rounded-xl border-slate-200 focus:ring-2 focus:ring-emerald-500" placeholder="예: 경기전" value={editingMarker?.name || ""} onChange={(e) => setEditingMarker({ ...editingMarker, name: e.target.value })} />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase ml-1">상세 주소</label>
                                            <Input className="h-12 bg-white rounded-xl border-slate-200 focus:ring-2 focus:ring-emerald-500" placeholder="전주시 완산구..." value={editingMarker?.address || ""} onChange={(e) => setEditingMarker({ ...editingMarker, address: e.target.value })} />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase ml-1">간략 설명</label>
                                            <Input className="h-12 bg-white rounded-xl border-slate-200 focus:ring-2 focus:ring-emerald-500" placeholder="관광 포인트 등" value={editingMarker?.description || ""} onChange={(e) => setEditingMarker({ ...editingMarker, description: e.target.value })} />
                                        </div>
                                        <div className="flex items-end gap-2 pb-0.5">
                                            <Button onClick={handleAdd} className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-700 rounded-xl font-bold">등록하기</Button>
                                            <Button variant="outline" onClick={() => setIsAdding(false)} className="h-12 rounded-xl border-slate-200 text-slate-500">취소</Button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {markers.filter(m => m.category === 'Attraction').map(m => (
                                <Card key={m.id} className="bg-white/60 backdrop-blur-xl border border-white/40 shadow-premium-sm hover:shadow-premium-lg transition-all duration-300 rounded-3xl overflow-hidden group border-b-4 border-b-slate-100">
                                    <CardContent className="p-0">
                                        <div className="p-6">
                                            <div className="flex justify-between items-start mb-4">
                                                <div className={`w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform duration-500`}>
                                                    <Landmark size={22} strokeWidth={2.5} />
                                                </div>
                                                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50" onClick={() => { setEditingMarker(m); setIsAdding(true); }}>
                                                        <Edit2 size={14} />
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50" onClick={() => handleDelete(m.id)}>
                                                        <Trash2 size={14} />
                                                    </Button>
                                                </div>
                                            </div>
                                            
                                            <h4 className="text-xl font-black text-slate-900 mb-1">{m.name}</h4>
                                            <p className="text-sm text-slate-500 font-medium flex items-center gap-1.5 mb-4">
                                                <MapPin size={14} className="text-slate-400" />
                                                {m.address}
                                            </p>

                                            <div className="p-4 bg-slate-50 rounded-2xl mb-6 min-h-[80px]">
                                                <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                                                    {m.description || "등록된 설명이 없습니다. 상세 내용을 추가하여 고객에게 안내하세요."}
                                                </p>
                                            </div>

                                            <div className="pt-1 flex items-center gap-2">
                                                <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 px-3 py-1 rounded-xl font-black text-[10px] uppercase tracking-wider">주요 관광지</Badge>
                                                <Badge variant="outline" className="text-slate-400 border-slate-200 px-3 py-1 rounded-xl font-bold text-[10px]">인기 명소</Badge>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
