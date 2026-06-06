"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import {
    subscribeSyncStatus,
    subscribeSemplusSyncStatus,
    SyncStatus,
    SemplusSyncStatus,
} from "@/lib/firebase/pmsService";

type Tone = "ok" | "stale" | "fail" | "loading";

function toneFromStatus(
    state: string | undefined,
    syncedAt: string | undefined,
): Tone {
    if (!syncedAt) return "fail";
    if (state === "error" || state === "login_required") return "fail";
    const ts = new Date(syncedAt).getTime();
    if (Number.isNaN(ts)) return "fail";
    const ageH = (Date.now() - ts) / (1000 * 60 * 60);
    if (ageH > 36) return "stale";
    if (state === "syncing") return "loading";
    return "ok";
}

function dotClass(tone: Tone) {
    switch (tone) {
        case "ok":      return "bg-emerald-500";
        case "stale":   return "bg-amber-500";
        case "fail":    return "bg-rose-500";
        case "loading": return "bg-indigo-500 animate-pulse";
    }
}

function badgeClass(tone: Tone) {
    switch (tone) {
        case "ok":      return "bg-emerald-50 border-emerald-100 text-emerald-700";
        case "stale":   return "bg-amber-50 border-amber-100 text-amber-700";
        case "fail":    return "bg-rose-50 border-rose-100 text-rose-700";
        case "loading": return "bg-indigo-50 border-indigo-100 text-indigo-700";
    }
}

function fmtSyncedAt(s: string | undefined): string {
    if (!s) return "--";
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return "--";
    return format(d, "M/d HH:mm");
}

interface OneBadgeProps {
    label: string;
    tone: Tone;
    syncedAt: string | undefined;
    title?: string;
}

function OneBadge({ label, tone, syncedAt, title }: OneBadgeProps) {
    return (
        <div
            title={title}
            className={cn(
                "flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-black tabular-nums",
                badgeClass(tone),
            )}
        >
            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", dotClass(tone))} />
            <span className="uppercase tracking-wider">{label}</span>
            <span className="font-bold">{fmtSyncedAt(syncedAt)}</span>
        </div>
    );
}

export default function SyncStatusBadge() {
    const [pms, setPms] = useState<SyncStatus | null>(null);
    const [pos, setPos] = useState<SemplusSyncStatus | null>(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        const u1 = subscribeSyncStatus(setPms);
        const u2 = subscribeSemplusSyncStatus(setPos);
        return () => { u1(); u2(); };
    }, []);

    if (!mounted) {
        return (
            <div className="hidden md:flex items-center gap-2">
                <div className="h-6 w-24 bg-slate-50 rounded-full animate-pulse" />
                <div className="h-6 w-24 bg-slate-50 rounded-full animate-pulse" />
            </div>
        );
    }

    const pmsTone = toneFromStatus(pms?.state, pms?.syncedAt);
    const posTone = toneFromStatus(pos?.state, pos?.syncedAt);

    return (
        <div className="hidden md:flex items-center gap-2">
            <OneBadge
                label="PMS"
                tone={pmsTone}
                syncedAt={pms?.syncedAt}
                title={`PMS sync · ${pms?.state ?? "unknown"}${pms?.error ? ` · ${pms.error}` : ""}`}
            />
            <OneBadge
                label="POS"
                tone={posTone}
                syncedAt={pos?.syncedAt}
                title={`SemPlus POS sync · ${pos?.state ?? "unknown"}${pos?.error ? ` · ${pos.error}` : ""}`}
            />
        </div>
    );
}
