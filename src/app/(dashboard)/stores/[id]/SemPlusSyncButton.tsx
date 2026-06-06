"use client";

// v1.18.5: 백필 제거 + 매장 진입 시 자동 동기화 + 로그인 필요 시 SemPlus 창 자동 오픈

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RefreshCw, AlertCircle, Download, ChevronDown } from "lucide-react";
import { useAlert } from "@/lib/contexts/AlertContext";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { subscribeSemplusSyncStatus, SemplusSyncStatus } from "@/lib/firebase/pmsService";

type ExtState = "checking" | "ready" | "not_installed";

const SYNC_STATE_COLOR: Record<string, string> = {
    success:        "text-emerald-500",
    syncing:        "text-indigo-500",
    error:          "text-rose-500",
    login_required: "text-amber-500",
};
const SYNC_STATE_LABEL: Record<string, string> = {
    success:        "동기화 완료",
    syncing:        "동기화 중",
    error:          "오류",
    login_required: "로그인 필요",
};

const SEMPLUS_URL = "https://semplus.kisvan.co.kr/";
// 자동 동기화 캐시: 마지막 동기화로부터 이 시간 이내면 skip
const AUTO_SYNC_CACHE_MS = 30 * 60 * 1000; // 30분

function getKstYesterday(): string {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}
function getKstToday(): string {
    return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}

interface SemPlusSyncButtonProps {
    storeId?: string;  // v1.18.13: loungeb1일 때 자체 POS도 함께 동기화
}

export default function SemPlusSyncButton({ storeId }: SemPlusSyncButtonProps = {}) {
    const [extState, setExtState] = useState<ExtState>("checking");
    const [syncing, setSyncing] = useState(false);
    const [syncStatus, setSyncStatus] = useState<SemplusSyncStatus | null>(null);
    const [statusExpanded, setStatusExpanded] = useState(false);
    const { showAlert } = useAlert();
    const pendingRef = useRef<Map<string, (res: any) => void>>(new Map());
    const autoSyncTriedRef = useRef(false);

    useEffect(() => {
        const handler = (event: MessageEvent) => {
            if (event.source !== window) return;
            const data = event.data;
            if (!data || typeof data !== "object") return;
            if (data.type === "PMS_EXTENSION_READY") {
                setExtState("ready");
                if (data.requestId && pendingRef.current.has(data.requestId)) {
                    pendingRef.current.get(data.requestId)!(data);
                    pendingRef.current.delete(data.requestId);
                }
            }
            if (data.type === "SEMPLUS_SYNC_RESPONSE" && data.requestId) {
                const resolver = pendingRef.current.get(data.requestId);
                if (resolver) {
                    resolver(data);
                    pendingRef.current.delete(data.requestId);
                }
            }
        };
        window.addEventListener("message", handler);
        const pingId = crypto.randomUUID();
        window.postMessage({ type: "PMS_PING", requestId: pingId }, window.location.origin);
        const timeout = setTimeout(() => {
            setExtState((s) => (s === "checking" ? "not_installed" : s));
        }, 1500);
        const unsub = subscribeSemplusSyncStatus(setSyncStatus);
        return () => {
            window.removeEventListener("message", handler);
            clearTimeout(timeout);
            unsub();
        };
    }, []);

    // v1.18.5: 매장 진입 시 자동 동기화 (확장 ready + sync_status 도착한 직후)
    useEffect(() => {
        if (autoSyncTriedRef.current) return;
        if (extState !== "ready") return;
        // 최근 동기화 캐시 확인
        if (syncStatus?.syncedAt) {
            const last = new Date(syncStatus.syncedAt).getTime();
            if (!isNaN(last) && Date.now() - last < AUTO_SYNC_CACHE_MS) return;
        }
        autoSyncTriedRef.current = true;
        runAutoSync();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [extState, syncStatus]);

    const sendSyncRequest = (
        startDate: string,
        endDate: string,
        timeoutMs: number,
        label: string,
        silentSuccess = false,
    ) => {
        setSyncing(true);
        const requestId = crypto.randomUUID();
        const timeout = setTimeout(() => {
            pendingRef.current.delete(requestId);
            setSyncing(false);
            showAlert({
                title:   "동기화 시간 초과",
                message: `${Math.round(timeoutMs / 1000)}초 내에 응답이 없습니다. SemPlus 로그인 상태를 확인하십시오.`,
                type:    "error",
            });
        }, timeoutMs);

        pendingRef.current.set(requestId, async (res: any) => {
            clearTimeout(timeout);
            // v1.18.13: loungeb1이면 SemPlus 성공 후 자체 POS도 함께 동기화
            if (res.success && storeId === "loungeb1") {
                try {
                    const { syncBunkerPosData } = await import("@/lib/firebase/storeService");
                    await syncBunkerPosData();
                } catch (e) {
                    console.error("[Bunker POS] 자체 POS 동기화 실패:", e);
                }
            }
            setSyncing(false);
            if (res.success) {
                if (silentSuccess) return;
                const r = res.result;
                showAlert({
                    title:   `${label} 완료`,
                    message: `거래 ${r?.totalTransactions ?? 0}건, 매장×일자 ${r?.summary?.length ?? 0}건 동기화됨.${storeId === "loungeb1" ? " (자체 POS 포함)" : ""}`,
                    type:    "success",
                });
            } else {
                const errMsg = res.error || "";
                if (/SEMPLUS_LOGIN_REQUIRED|로그인 필요|login_required/i.test(errMsg)) {
                    showAlert({
                        title:   "SemPlus 로그인 필요",
                        message: "SemPlus 로그인이 만료됐습니다. 새 탭이 열리니 로그인 후 다시 시도하십시오.",
                        type:    "error",
                    });
                    window.open(SEMPLUS_URL, "_blank");
                } else {
                    showAlert({
                        title:   `${label} 실패`,
                        message: errMsg || "알 수 없는 오류. 서비스워커 콘솔의 [SemPlus] 로그를 확인하십시오.",
                        type:    "error",
                    });
                }
            }
        });

        window.postMessage(
            { type: "SEMPLUS_SYNC_REQUEST", requestId, startDate, endDate },
            window.location.origin
        );
    };

    const runAutoSync = () => {
        sendSyncRequest(getKstYesterday(), getKstToday(), 60000, "자동 동기화", true);
    };

    const handleSync = () => {
        if (extState !== "ready") {
            showAlert({
                title:   "확장프로그램 미설치",
                message: "Harmony PMS Sync 확장프로그램이 활성화되어 있지 않습니다.",
                type:    "error",
            });
            return;
        }
        sendSyncRequest(getKstYesterday(), getKstToday(), 60000, "POS 동기화");
    };

    if (extState === "not_installed") {
        return (
            <Button
                variant="outline"
                onClick={() => window.open("/extension-guide", "_self")}
                className="text-xs h-9 font-bold text-amber-600 border-amber-200 bg-amber-50 hover:bg-amber-100 shadow-sm rounded-lg"
                title="확장프로그램이 감지되지 않습니다"
            >
                <AlertCircle className="w-3.5 h-3.5 mr-2" />
                확장프로그램 필요
            </Button>
        );
    }

    const stateColor = syncStatus ? SYNC_STATE_COLOR[syncStatus.state] : "text-slate-400";
    const stateLabel = syncStatus ? (SYNC_STATE_LABEL[syncStatus.state] ?? syncStatus.state) : "정보 없음";

    return (
        <div className="relative flex flex-col items-end gap-1.5">
            <Button
                onClick={handleSync}
                disabled={syncing || extState === "checking"}
                variant="outline"
                className={cn(
                    "text-xs h-9 font-bold shadow-sm rounded-lg transition-colors",
                    extState === "ready"
                        ? "text-emerald-600 border-emerald-200 bg-emerald-50 hover:bg-emerald-100"
                        : "text-slate-400 border-slate-200 bg-white",
                )}
            >
                {syncing ? (
                    <>
                        <RefreshCw className="w-3.5 h-3.5 mr-2 animate-spin" />
                        동기화 중...
                    </>
                ) : extState === "ready" ? (
                    <>
                        <Download className="w-3.5 h-3.5 mr-2" />
                        POS 수동 동기화
                    </>
                ) : (
                    <>
                        <RefreshCw className="w-3.5 h-3.5 mr-2 animate-spin" />
                        확장프로그램 확인 중...
                    </>
                )}
            </Button>

            <div className="w-full min-w-[200px]">
                <button
                    onClick={() => setStatusExpanded((v) => !v)}
                    className="w-full flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 transition-colors"
                >
                    <RefreshCw className={cn("w-3 h-3", stateColor)} />
                    <span className="text-[10px] font-black text-slate-600">POS 동기화 현황</span>
                    <span className={cn("ml-auto text-[10px] font-black", stateColor)}>{stateLabel}</span>
                    <ChevronDown className={cn("w-3 h-3 text-slate-400 transition-transform", statusExpanded && "rotate-180")} />
                </button>

                {statusExpanded && (
                    <div className="mt-1 px-3 py-2.5 bg-white border border-slate-200 rounded-lg shadow-sm space-y-1.5">
                        {syncStatus ? (
                            <>
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold text-slate-400">상태</span>
                                    <span className={cn("text-[10px] font-black", stateColor)}>{stateLabel}</span>
                                </div>
                                {syncStatus.syncedAt && (
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-slate-400">최근 동기화</span>
                                        <span className="text-[10px] font-bold text-slate-600 tabular-nums">
                                            {format(new Date(syncStatus.syncedAt), "M/d HH:mm", { locale: ko })}
                                        </span>
                                    </div>
                                )}
                                {(syncStatus.startDate || syncStatus.endDate) && (
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-slate-400">조회 범위</span>
                                        <span className="text-[10px] font-bold text-slate-600 tabular-nums">
                                            {syncStatus.startDate}{syncStatus.endDate && syncStatus.endDate !== syncStatus.startDate ? ` ~ ${syncStatus.endDate}` : ""}
                                        </span>
                                    </div>
                                )}
                                {syncStatus.summary && (
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-slate-400">집계</span>
                                        <span className="text-[10px] font-bold text-slate-600 tabular-nums">
                                            거래 {syncStatus.summary.transactions} / 저장 {syncStatus.summary.stores}
                                        </span>
                                    </div>
                                )}
                                {syncStatus.error && (
                                    <div className="text-[10px] font-bold text-rose-500 mt-1 break-all">
                                        {syncStatus.error}
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="flex items-center gap-1.5 py-1 text-slate-300">
                                <AlertCircle className="w-3.5 h-3.5" />
                                <p className="text-[10px] font-bold">동기화 정보 없음</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
