"use client";

// v1.18.4: 매장관리 페이지 헤더용 컴팩트 셈플러스 동기화 버튼
// 어제~오늘 데이터 한 번에 갱신. 확장프로그램 팝업 안 열고 hotelsite에서 바로 트리거

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw, AlertCircle, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAlert } from "@/lib/contexts/AlertContext";

type ExtState = "checking" | "ready" | "not_installed";

function getKstYesterday(): string {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}
function getKstToday(): string {
    return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}

export default function SemPlusQuickSync() {
    const [extState, setExtState] = useState<ExtState>("checking");
    const [syncing, setSyncing] = useState(false);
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
        return () => {
            window.removeEventListener("message", handler);
            clearTimeout(timeout);
        };
    }, []);

    const handleSync = () => {
        if (extState !== "ready") {
            showAlert({
                title: "확장프로그램 미설치",
                message: "Harmony PMS Sync 확장프로그램이 활성화되어 있지 않습니다.",
                type: "error",
            });
            return;
        }
        setSyncing(true);
        const requestId = crypto.randomUUID();
        const timeout = setTimeout(() => {
            pendingRef.current.delete(requestId);
            setSyncing(false);
            showAlert({
                title: "동기화 시간 초과",
                message: "60초 내 응답이 없습니다. SemPlus 로그인 상태를 확인하십시오.",
                type: "error",
            });
        }, 60000);
        pendingRef.current.set(requestId, (res: any) => {
            clearTimeout(timeout);
            setSyncing(false);
            if (res.success) {
                const r = res.result;
                showAlert({
                    title: "POS 동기화 완료",
                    message: `거래 ${r?.totalTransactions ?? 0}건, 매장×일자 ${r?.summary?.length ?? 0}건 갱신됨.`,
                    type: "success",
                });
            } else {
                const errMsg = res.error || "";
                if (/SEMPLUS_LOGIN_REQUIRED|로그인 필요|login_required/i.test(errMsg)) {
                    showAlert({
                        title: "SemPlus 로그인 필요",
                        message: "SemPlus 로그인이 만료됐습니다. 새 탭이 열리니 로그인 후 다시 시도하십시오.",
                        type: "error",
                    });
                    window.open("https://semplus.kisvan.co.kr/", "_blank");
                } else {
                    showAlert({
                        title: "POS 동기화 실패",
                        message: errMsg || "알 수 없는 오류. 확장 콘솔의 [SemPlus] 로그를 확인하십시오.",
                        type: "error",
                    });
                }
            }
        });
        window.postMessage(
            {
                type: "SEMPLUS_SYNC_REQUEST",
                requestId,
                startDate: getKstYesterday(),
                endDate: getKstToday(),
            },
            window.location.origin
        );
    };

    if (extState === "not_installed") {
        return (
            <Button
                variant="outline"
                disabled
                className="text-xs h-11 px-4 font-bold text-amber-600 border-amber-200 bg-amber-50 rounded-2xl"
                title="확장프로그램 미감지"
            >
                <AlertCircle className="w-3.5 h-3.5 mr-2" />
                확장 필요
            </Button>
        );
    }

    return (
        <Button
            onClick={handleSync}
            disabled={syncing || extState === "checking"}
            className={cn(
                "h-11 px-5 rounded-2xl font-black text-xs uppercase flex items-center gap-2 transition-all",
                extState === "ready"
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "bg-slate-200 text-slate-400"
            )}
            title="조식당 / 더 테라스 / 벙커라운지 어제~오늘 매출 한 번에 동기화"
        >
            {syncing ? (
                <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    동기화 중...
                </>
            ) : (
                <>
                    <Download className="w-4 h-4" />
                    POS 지금 동기화
                </>
            )}
        </Button>
    );
}
