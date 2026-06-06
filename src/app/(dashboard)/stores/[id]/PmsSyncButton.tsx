"use client";

import { useEffect, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RefreshCw, AlertCircle, Download, ChevronDown } from "lucide-react";
import { useAlert } from "@/lib/contexts/AlertContext";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { subscribeSyncStatus, SyncStatus } from "@/lib/firebase/pmsService";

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

export default function PmsSyncButton() {
    const [extState, setExtState] = useState<ExtState>("checking");
    const [syncing, setSyncing] = useState(false);
    const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
    const [statusExpanded, setStatusExpanded] = useState(false);
    const { showAlert } = useAlert();
    const pendingRef = useRef<Map<string, (res: any) => void>>(new Map());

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

            if (data.type === "PMS_SYNC_RESPONSE" && data.requestId) {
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

        const unsub = subscribeSyncStatus(setSyncStatus);

        return () => {
            window.removeEventListener("message", handler);
            clearTimeout(timeout);
            unsub();
        };
    }, []);

    const handleSync = () => {
        if (extState !== "ready") {
            showAlert({
                title:   "확장프로그램 미설치",
                message: "Harmony PMS Sync 확장프로그램이 설치/활성화되어 있지 않습니다. 크롬에 확장프로그램을 로드한 후 다시 시도하십시오.",
                type:    "error",
            });
            return;
        }

        setSyncing(true);
        const requestId = crypto.randomUUID();

        const timeout = setTimeout(() => {
            pendingRef.current.delete(requestId);
            setSyncing(false);
            showAlert({
                title:   "동기화 시간 초과",
                message: "30초 내에 응답이 없습니다. PMS 사이트 로그인 상태를 확인하십시오.",
                type:    "error",
            });
        }, 30000);

        pendingRef.current.set(requestId, (res: any) => {
            clearTimeout(timeout);
            setSyncing(false);
            if (res.success) {
                const r = res.result;
                showAlert({
                    title:   "동기화 완료",
                    message: `${r?.date || "오늘"} 데이터 ${r?.recordCount ?? 0}건 동기화됨. 새로고침하면 반영됩니다.`,
                    type:    "success",
                });
            } else {
                showAlert({
                    title:   "동기화 실패",
                    message: res.error || "알 수 없는 오류가 발생했습니다.",
                    type:    "error",
                });
            }
        });

        window.postMessage({ type: "PMS_SYNC_REQUEST", requestId }, window.location.origin);
    };

    // ── 미설치 상태 ──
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

    // ── 정상 상태: 버튼 + 동기화 현황(접힘) ──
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
                        ? "text-indigo-600 border-indigo-200 bg-indigo-50 hover:bg-indigo-100"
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
                        PMS 수동 동기화
                    </>
                ) : (
                    <>
                        <RefreshCw className="w-3.5 h-3.5 mr-2 animate-spin" />
                        확장프로그램 확인 중...
                    </>
                )}
            </Button>

            {/* PMS 동기화 현황 (접힘) */}
            <div className="w-full min-w-[200px]">
                <button
                    onClick={() => setStatusExpanded((v) => !v)}
                    className="w-full flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 transition-colors"
                >
                    <RefreshCw className={cn("w-3 h-3", stateColor)} />
                    <span className="text-[10px] font-black text-slate-600">동기화 현황</span>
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
                                {syncStatus.lastDate && (
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-slate-400">마지막 동기화 날짜</span>
                                        <span className="text-[10px] font-bold text-slate-600 tabular-nums">{syncStatus.lastDate}</span>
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
