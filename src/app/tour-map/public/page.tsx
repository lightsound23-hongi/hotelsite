"use client";

import { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { INITIAL_MAP_DATA, MapMarker } from "@/lib/firebase/mapData";
import { getMapMarkers } from "@/lib/firebase/mapService";
import { Landmark, Store, Phone, MapPin, Ticket, Search, Globe, X, ChevronRight, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

// Dynamically import map
const JeonjuMap = dynamic(() => import("@/components/map/JeonjuMap"), {
    ssr: false,
    loading: () => <div className="w-full h-full bg-slate-100 flex items-center justify-center">Loading Map...</div>
});

export default function PublicTourMap() {
    const [markers, setMarkers] = useState<MapMarker[]>(INITIAL_MAP_DATA);
    const [loading, setLoading] = useState(true);

    // Initial Load from Firestore
    useEffect(() => {
        const loadMarkers = async () => {
            try {
                const data = await getMapMarkers();
                if (data && data.length > 0) {
                    setMarkers(data);
                }
            } catch (error) {
                console.error("Failed to load map markers:", error);
            } finally {
                setLoading(false);
            }
        };
        loadMarkers();
    }, []);

    if (loading) {
        return (
            <div className="fixed inset-0 flex flex-col items-center justify-center bg-white z-[2000]">
                <div className="w-16 h-16 border-4 border-slate-100 border-t-blue-600 rounded-full animate-spin mb-4" />
                <span className="text-[10px] font-black bg-indigo-600 text-white px-2 py-0.5 rounded tracking-normal uppercase ml-3">시스템 V1.10.6</span>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 flex flex-col bg-white overflow-hidden">
            {/* Minimal Header for Branding */}
            <div className="h-14 bg-slate-900 flex items-center justify-between px-6 shrink-0 z-[1002]">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-black italic">H</div>
                    <h1 className="font-black text-white tracking-tighter italic uppercase">전주관광호텔 Map | HARMONY</h1>
                </div>
                <div className="flex items-center gap-4 text-[10px] font-black uppercase tracking-widest text-slate-500">
                    <span className="text-blue-500">Public Access</span>
                    <span className="w-1 h-1 bg-slate-700 rounded-full" />
                    <span>v1.10.6</span>
                </div>
            </div>

            <div className="flex-1 relative">
                <JeonjuMap
                    markers={markers}
                    center={[35.817398, 127.144295]}
                    zoom={16}
                    editable={false}
                    onMarkerUpdate={() => { }}
                />
            </div>
        </div>
    );
}
