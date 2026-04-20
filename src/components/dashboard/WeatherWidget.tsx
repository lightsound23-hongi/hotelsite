"use client";

import { useState, useEffect } from "react";
import { Cloud, Sun, CloudRain, CloudSnow, Wind, Droplets, Loader2, Umbrella } from "lucide-react";

interface DayForecast {
    date: Date;
    dayLabel: string;
    maxTemp: number;
    minTemp: number;
    code: number;
    precipProb: number;
    isToday: boolean;
    isWeekend: boolean;
}

interface CurrentWeather {
    temp: number;
    feelsLike: number;
    humidity: number;
    wind: number;
    code: number;
}

// WMO weather code → label + icon key
function codeInfo(code: number): { label: string; key: "sun" | "cloud" | "rain" | "snow" | "thunder" | "fog" } {
    if (code === 0) return { label: "맑음", key: "sun" };
    if (code <= 3) return { label: code === 1 ? "대체로 맑음" : code === 2 ? "구름 조금" : "흐림", key: "cloud" };
    if (code <= 48) return { label: "안개", key: "fog" };
    if (code <= 67) return { label: code <= 55 ? "이슬비" : "비", key: "rain" };
    if (code <= 77) return { label: "눈", key: "snow" };
    if (code <= 82) return { label: "소나기", key: "rain" };
    if (code <= 86) return { label: "눈 소나기", key: "snow" };
    return { label: "뇌우", key: "thunder" };
}

function WeatherIcon({ code, size = 18, className = "" }: { code: number; size?: number; className?: string }) {
    const { key } = codeInfo(code);
    if (key === "snow") return <CloudSnow size={size} className={className || "text-blue-200"} />;
    if (key === "rain" || key === "thunder") return <CloudRain size={size} className={className || "text-blue-300"} />;
    if (key === "cloud" || key === "fog") return <Cloud size={size} className={className || "text-white/70"} />;
    return <Sun size={size} className={className || "text-yellow-300"} />;
}

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

export default function WeatherWidget() {
    const [current, setCurrent] = useState<CurrentWeather | null>(null);
    const [forecast, setForecast] = useState<DayForecast[]>([]);
    const [error, setError] = useState(false);

    useEffect(() => {
        const controller = new AbortController();

        // Open-Meteo: free, no API key, 7-day forecast for Jeonju (35.8242, 127.1480)
        const url =
            "https://api.open-meteo.com/v1/forecast" +
            "?latitude=35.8242&longitude=127.1480" +
            "&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code" +
            "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
            "&timezone=Asia%2FSeoul&forecast_days=7";

        fetch(url, { signal: controller.signal })
            .then((r) => r.json())
            .then((d) => {
                const c = d.current;
                setCurrent({
                    temp: Math.round(c.temperature_2m),
                    feelsLike: Math.round(c.apparent_temperature),
                    humidity: Math.round(c.relative_humidity_2m),
                    wind: Math.round(c.wind_speed_10m),
                    code: c.weather_code,
                });

                const today = new Date();
                today.setHours(0, 0, 0, 0);

                const days: DayForecast[] = d.daily.time.map((dateStr: string, i: number) => {
                    const date = new Date(dateStr);
                    const dow = date.getDay();
                    return {
                        date,
                        dayLabel: i === 0 ? "오늘" : i === 1 ? "내일" : DOW[dow],
                        maxTemp: Math.round(d.daily.temperature_2m_max[i]),
                        minTemp: Math.round(d.daily.temperature_2m_min[i]),
                        code: d.daily.weather_code[i],
                        precipProb: Math.round(d.daily.precipitation_probability_max[i] ?? 0),
                        isToday: i === 0,
                        isWeekend: dow === 0 || dow === 6,
                    };
                });
                setForecast(days);
            })
            .catch(() => setError(true));

        return () => controller.abort();
    }, []);

    if (error) {
        return (
            <div className="h-full bg-gradient-to-br from-indigo-700 to-sky-600 text-white rounded-2xl p-5 shadow-lg flex flex-col justify-center">
                <p className="text-[10px] font-black text-sky-100 uppercase tracking-widest mb-1">전주 날씨</p>
                <p className="text-xs text-sky-200">날씨 정보를 불러올 수 없습니다</p>
            </div>
        );
    }

    if (!current || forecast.length === 0) {
        return (
            <div className="h-full bg-gradient-to-br from-indigo-700 to-sky-500 rounded-2xl flex items-center justify-center shadow-lg">
                <Loader2 size={28} className="animate-spin text-white/80" />
            </div>
        );
    }

    const { label } = codeInfo(current.code);

    return (
        <div className="h-full bg-gradient-to-br from-indigo-700 via-sky-600 to-sky-500 text-white rounded-2xl p-5 shadow-lg flex flex-col" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.25)' }}>
            {/* Header */}
            <p className="text-[9px] font-black uppercase tracking-widest text-sky-100 mb-3">📍 전주 날씨 예보</p>

            {/* Current */}
            <div className="flex items-start justify-between mb-3">
                <div>
                    <div className="flex items-end gap-1 leading-none">
                        <span className="text-5xl font-black text-white">{current.temp}</span>
                        <span className="text-xl text-sky-100 mb-1">°C</span>
                    </div>
                    <p className="text-sm font-bold text-white mt-1">{label}</p>
                </div>
                <WeatherIcon code={current.code} size={52} />
            </div>

            <div className="flex gap-4 text-[10px] font-bold text-sky-100 mb-4">
                <span>체감 {current.feelsLike}°</span>
                <span className="flex items-center gap-1"><Droplets size={9} /> {current.humidity}%</span>
                <span className="flex items-center gap-1"><Wind size={9} /> {current.wind}km/h</span>
            </div>

            {/* Divider */}
            <div className="border-t border-white/30 mb-3" />

            {/* 7-day forecast */}
            <p className="text-[8px] font-black uppercase tracking-widest text-sky-200 mb-2">주간 예보 (7일)</p>
            <div className="flex-1 flex flex-col justify-between gap-1">
                {forecast.map((day, i) => {
                    const { label: dl } = codeInfo(day.code);
                    return (
                        <div
                            key={i}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl transition-all ${
                                day.isToday
                                    ? "bg-white/25 border border-white/40"
                                    : day.isWeekend
                                    ? "bg-white/15 border border-white/20"
                                    : "hover:bg-white/15"
                            }`}
                        >
                            <span className={`text-[10px] font-black w-9 shrink-0 ${
                                day.isToday ? "text-white" : day.isWeekend ? "text-yellow-200" : "text-sky-100"
                            }`}>
                                {day.dayLabel}
                            </span>
                            <WeatherIcon code={day.code} size={13} />
                            <span className="text-[9px] text-sky-100 flex-1 truncate">{dl}</span>
                            {day.precipProb > 20 && (
                                <span className="flex items-center gap-0.5 text-[8px] text-yellow-200 font-bold shrink-0">
                                    <Umbrella size={8} /> {day.precipProb}%
                                </span>
                            )}
                            <span className="text-[10px] font-black text-white ml-1 shrink-0">
                                {day.maxTemp}°<span className="text-sky-200 font-normal"> / {day.minTemp}°</span>
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
