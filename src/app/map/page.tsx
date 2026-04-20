"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { INITIAL_MAP_DATA, MapMarker } from "@/lib/firebase/mapData";
import { getMapMarkers } from "@/lib/firebase/mapService";
import { MapPin, UtensilsCrossed, Landmark, Phone, Navigation, X, ChevronDown, Building2 } from "lucide-react";

const JeonjuMap = dynamic(() => import("@/components/map/JeonjuMap"), {
    ssr: false,
    loading: () => (
        <div className="w-full h-full bg-slate-100 flex items-center justify-center">
            <div className="w-10 h-10 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin" />
        </div>
    )
});

type FilterType = "전체" | "관광지" | "음식점" | "파트너";

const FILTER_TABS: { label: FilterType; icon: React.ReactNode; color: string }[] = [
    { label: "전체", icon: <MapPin className="w-3.5 h-3.5" />, color: "bg-slate-900 text-white" },
    { label: "관광지", icon: <Landmark className="w-3.5 h-3.5" />, color: "bg-emerald-500 text-white" },
    { label: "음식점", icon: <UtensilsCrossed className="w-3.5 h-3.5" />, color: "bg-orange-500 text-white" },
    { label: "파트너", icon: <Building2 className="w-3.5 h-3.5" />, color: "bg-rose-500 text-white" },
];

export default function PublicTourMap() {
    const [markers, setMarkers] = useState<MapMarker[]>(INITIAL_MAP_DATA);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<FilterType>("전체");
    const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null);

    useEffect(() => {
        getMapMarkers()
            .then((data) => { if (data && data.length > 0) setMarkers(data); })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    const filteredMarkers = markers.filter((m) => {
        if (filter === "전체") return true;
        if (filter === "관광지") return m.type === "spot" && m.category === "Attraction";
        if (filter === "음식점") return m.category === "Restaurant";
        if (filter === "파트너") return m.type === "store";
        return true;
    });

    const counts = {
        전체: markers.length,
        관광지: markers.filter(m => m.type === "spot" && m.category === "Attraction").length,
        음식점: markers.filter(m => m.category === "Restaurant").length,
        파트너: markers.filter(m => m.type === "store").length,
    };

    if (loading) {
        return (
            <div className="fixed inset-0 flex flex-col items-center justify-center bg-white z-[2000]">
                <div className="w-14 h-14 border-4 border-slate-100 border-t-indigo-600 rounded-full animate-spin mb-6" />
                <p className="text-sm font-black text-slate-400 uppercase tracking-widest animate-pulse">
                    지도를 불러오는 중...
                </p>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 flex flex-col bg-white overflow-hidden">

            {/* ── Header ── */}
            <header className="shrink-0 z-[1002] bg-white border-b border-slate-100 shadow-sm">
                {/* Top row: branding + hotel info */}
                <div className="flex items-center justify-between px-4 h-14">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-200">
                            <span className="text-white font-black text-sm italic">H</span>
                        </div>
                        <div>
                            <p className="text-xs font-black text-slate-900 leading-none tracking-tight">전주관광호텔</p>
                            <p className="text-[10px] text-slate-400 font-bold leading-none mt-0.5">HARMONY · 전주 관광 안내 지도</p>
                        </div>
                    </div>

                    <div className="hidden sm:flex items-center gap-4 text-[11px] font-bold text-slate-500">
                        <span className="flex items-center gap-1.5">
                            <MapPin className="w-3 h-3 text-indigo-500" />
                            전북 전주시 완산구 전주객사5길 44-5
                        </span>
                        <span className="flex items-center gap-1.5">
                            <Phone className="w-3 h-3 text-indigo-500" />
                            063-000-0000
                        </span>
                    </div>
                </div>

                {/* Filter tabs */}
                <div className="flex items-center gap-1.5 px-4 pb-3">
                    {FILTER_TABS.map(({ label, icon, color }) => (
                        <button
                            key={label}
                            onClick={() => { setFilter(label); setSelectedMarker(null); }}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-black transition-all ${
                                filter === label
                                    ? color + " shadow-md"
                                    : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                            }`}
                        >
                            {icon}
                            {label}
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                                filter === label ? "bg-white/20" : "bg-slate-200 text-slate-400"
                            }`}>
                                {counts[label]}
                            </span>
                        </button>
                    ))}
                </div>
            </header>

            {/* ── Map ── */}
            <div className="flex-1 relative overflow-hidden">
                <JeonjuMap
                    markers={filteredMarkers}
                    center={[35.817398, 127.144295]}
                    zoom={15}
                    editable={false}
                    onMarkerUpdate={() => {}}
                    onMarkerSelect={setSelectedMarker}
                />

                {/* Legend overlay (bottom-left) */}
                <div className="absolute bottom-4 left-4 z-[1000] bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-100 px-4 py-3 flex flex-col gap-1.5">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">범례</p>
                    {[
                        { color: "bg-blue-500", label: "전주관광호텔" },
                        { color: "bg-emerald-500", label: "관광지" },
                        { color: "bg-orange-500", label: "음식점" },
                        { color: "bg-rose-500", label: "파트너 가게" },
                    ].map(({ color, label }) => (
                        <div key={label} className="flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full ${color} shrink-0`} />
                            <span className="text-[11px] font-bold text-slate-600">{label}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* ── Selected Marker Info Panel (slide up) ── */}
            <div className={`shrink-0 z-[1002] bg-white border-t border-slate-100 shadow-2xl transition-all duration-300 ease-in-out ${
                selectedMarker ? "max-h-64" : "max-h-0 overflow-hidden"
            }`}>
                {selectedMarker && (
                    <div className="p-4">
                        <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                    selectedMarker.id === "hotel-center"
                                        ? "bg-indigo-100"
                                        : selectedMarker.type === "store"
                                        ? "bg-rose-100"
                                        : selectedMarker.category === "Restaurant"
                                        ? "bg-orange-100"
                                        : "bg-emerald-100"
                                }`}>
                                    {selectedMarker.id === "hotel-center"
                                        ? <Building2 className="w-5 h-5 text-indigo-600" />
                                        : selectedMarker.category === "Restaurant"
                                        ? <UtensilsCrossed className="w-5 h-5 text-orange-500" />
                                        : <Landmark className="w-5 h-5 text-emerald-600" />
                                    }
                                </div>
                                <div>
                                    <h2 className="font-black text-slate-900 text-base leading-tight">{selectedMarker.name}</h2>
                                    <p className="text-[11px] text-slate-400 font-bold mt-0.5">
                                        {selectedMarker.id === "hotel-center"
                                            ? "전주관광호텔"
                                            : selectedMarker.type === "store"
                                            ? "파트너 가게"
                                            : selectedMarker.category === "Restaurant"
                                            ? "음식점"
                                            : "관광지"}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setSelectedMarker(null)}
                                className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 transition-colors"
                            >
                                <X className="w-4 h-4 text-slate-500" />
                            </button>
                        </div>

                        <div className="space-y-2">
                            {selectedMarker.address && (
                                <div className="flex items-start gap-2">
                                    <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                                    <p className="text-xs text-slate-600 font-medium leading-relaxed">{selectedMarker.address}</p>
                                </div>
                            )}
                            {selectedMarker.phone && (
                                <div className="flex items-center gap-2">
                                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <p className="text-xs text-slate-600 font-bold">{selectedMarker.phone}</p>
                                </div>
                            )}
                            {selectedMarker.description && (
                                <p className="text-xs text-slate-500 leading-relaxed pl-5">{selectedMarker.description}</p>
                            )}
                        </div>

                        {selectedMarker.id !== "hotel-center" && (
                            <button
                                onClick={() => window.open(
                                    `https://map.kakao.com/link/search/${encodeURIComponent(selectedMarker.name)}`,
                                    "_blank"
                                )}
                                className="mt-3 w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl h-10 transition-all active:scale-95"
                            >
                                <Navigation className="w-3.5 h-3.5" />
                                카카오맵에서 길찾기
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
