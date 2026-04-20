'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapMarker } from '@/lib/firebase/mapData';
import { Phone } from 'lucide-react';

const getCustomIcon = (type: string, isHotel: boolean, name: string) => {
    const color = isHotel ? '#3b82f6' : type === 'store' ? '#ef4444' : '#10b981';

    return L.divIcon({
        className: 'custom-div-icon',
        html: `
            <div class="flex flex-col items-center">
                <div class="marker-label-leaflet">${name}</div>
                <div class="w-8 h-8 rounded-full border-4 border-white shadow-lg flex items-center justify-center" style="background-color: ${color}">
                    <div class="w-2 h-2 rounded-full bg-white opacity-40"></div>
                </div>
            </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 48],
        popupAnchor: [0, -48]
    });
};

interface JeonjuMapProps {
    markers: MapMarker[];
    center: [number, number];
    zoom: number;
    editable: boolean;
    onMarkerUpdate: (id: string, position: [number, number]) => void;
    onMarkerSelect?: (marker: MapMarker | null) => void;
}

function MapUpdater({ center, zoom }: { center: [number, number], zoom: number }) {
    const map = useMap();
    useEffect(() => {
        map.setView(center, zoom);
    }, [center, zoom, map]);
    return null;
}

function DraggableMarker({ marker, editable, onMarkerUpdate, onMarkerSelect }: {
    marker: MapMarker;
    editable: boolean;
    onMarkerUpdate: (id: string, position: [number, number]) => void;
    onMarkerSelect?: (marker: MapMarker | null) => void;
}) {
    const markerRef = useRef<L.Marker>(null);
    const eventHandlers = useMemo(() => ({
        dragend() {
            const m = markerRef.current;
            if (m) {
                const latLng = m.getLatLng();
                onMarkerUpdate(marker.id, [latLng.lat, latLng.lng]);
            }
        },
        click() {
            onMarkerSelect?.(marker);
        },
    }), [marker, onMarkerUpdate, onMarkerSelect]);

    const icon = useMemo(() =>
        getCustomIcon(marker.type, marker.id === 'hotel-center', marker.name),
        [marker.type, marker.id, marker.name]
    );

    return (
        <Marker
            draggable={editable}
            eventHandlers={eventHandlers}
            position={marker.position as [number, number]}
            icon={icon}
            ref={markerRef}
        >
            {editable && (
                <Popup>
                    <div className="p-2 min-w-[160px]">
                        <h3 className="font-bold text-slate-900 border-b pb-1 mb-2">{marker.name}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed mb-1">{marker.address || '주소 정보 없음'}</p>
                        {marker.phone && (
                            <p className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Phone className="w-3 h-3" /> {marker.phone}
                            </p>
                        )}
                        <div className="mt-2 text-[10px] text-amber-600 font-medium italic">
                            * 드래그하여 위치 수정
                        </div>
                    </div>
                </Popup>
            )}
        </Marker>
    );
}

const JeonjuMap = ({ markers, center, zoom, editable, onMarkerUpdate, onMarkerSelect }: JeonjuMapProps) => {
    return (
        <div className="relative w-full h-full flex flex-col">
            <MapContainer
                center={center}
                zoom={zoom}
                scrollWheelZoom={true}
                className="w-full h-full z-0"
                zoomControl={true}
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                    url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                />

                <MapUpdater center={center} zoom={zoom} />

                {markers.map((marker) => (
                    <DraggableMarker
                        key={marker.id}
                        marker={marker}
                        editable={editable}
                        onMarkerUpdate={onMarkerUpdate}
                        onMarkerSelect={onMarkerSelect}
                    />
                ))}
            </MapContainer>

            <style jsx global>{`
                .marker-label-leaflet {
                    background-color: white;
                    padding: 4px 10px;
                    border-radius: 9999px;
                    border: 1px solid #e2e8f0;
                    box-shadow: 0 4px 6px -1px rgb(0 0 0 / 10%);
                    font-size: 11px;
                    font-weight: 800;
                    color: #1e293b;
                    white-space: nowrap;
                    margin-bottom: 6px;
                    text-align: center;
                }
                .leaflet-container {
                    background: #f8fafc;
                }
                .custom-div-icon {
                    background: transparent;
                    border: none;
                }
            `}</style>
        </div>
    );
};

export default JeonjuMap;
