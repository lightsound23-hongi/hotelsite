"use client";

import { useRef, useState } from "react";
import { Upload, X, CheckCircle2, AlertCircle, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parseGukbapExcel, GukbapSalesRow } from "@/lib/parser/GukbapExcelParser";
import { saveStoreDataBulk } from "@/lib/firebase/storeService";
import { Timestamp } from "firebase/firestore";

const fmt = (n: number) => `₩${n.toLocaleString()}`;

interface Props {
    onSuccess: () => void;
}

export default function GukbapUpload({ onSuccess }: Props) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [rows, setRows] = useState<GukbapSalesRow[]>([]);
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);

    const handleFile = async (file: File) => {
        setError(null);
        setDone(false);
        try {
            const parsed = await parseGukbapExcel(file);
            if (parsed.length === 0) {
                setError("파싱된 데이터가 없습니다. 파일 형식을 확인해주세요.");
                return;
            }
            setRows(parsed);
            setOpen(true);
        } catch {
            setError("파일 읽기 오류가 발생했습니다.");
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const bulk = rows.map((r) => ({
                date: Timestamp.fromDate(r.date) as any,
                sales: r.sales,
                details: r.details,
            }));
            await saveStoreDataBulk("gukbap", bulk);
            setDone(true);
            setTimeout(() => {
                setOpen(false);
                setRows([]);
                setDone(false);
                onSuccess();
            }, 1200);
        } catch {
            setError("저장 중 오류가 발생했습니다.");
        } finally {
            setSaving(false);
        }
    };

    const totalSales = rows.reduce((s, r) => s + r.sales, 0);
    const totalOrders = rows.reduce((s, r) => s + r.details.orderCount, 0);
    const totalDiscount = rows.reduce((s, r) => s + r.details.discountAmount, 0);
    const totalCancel = rows.reduce((s, r) => s + r.details.cancelAmount, 0);
    const dateRange = rows.length > 0 ? `${rows[0].dateStr} ~ ${rows[rows.length - 1].dateStr}` : "";

    return (
        <>
            <input
                ref={inputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />

            <Button
                onClick={() => inputRef.current?.click()}
                className="text-xs h-9 font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm rounded-lg"
            >
                <FileSpreadsheet className="w-3.5 h-3.5 mr-2" />
                기간별 매출 업로드
            </Button>

            {error && !open && (
                <p className="text-xs text-rose-500 font-bold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {error}
                </p>
            )}

            {/* Preview Modal */}
            {open && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl mx-4 max-h-[90vh] flex flex-col">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                            <div>
                                <h3 className="text-base font-black text-slate-900">매출 데이터 미리보기</h3>
                                <p className="text-xs text-slate-500 font-medium mt-0.5">{dateRange} · {rows.length}일치 데이터</p>
                            </div>
                            <button onClick={() => setOpen(false)} className="p-2 rounded-full hover:bg-slate-100 transition-colors">
                                <X className="w-4 h-4 text-slate-400" />
                            </button>
                        </div>

                        {/* Summary Cards */}
                        <div className="grid grid-cols-4 gap-3 px-6 py-4 border-b border-slate-100">
                            {[
                                { label: "기간 총 매출", value: fmt(totalSales), color: "text-indigo-600" },
                                { label: "총 주문 건수", value: `${totalOrders}건`, color: "text-emerald-600" },
                                { label: "총 할인액", value: fmt(totalDiscount), color: "text-amber-600" },
                                { label: "총 취소액", value: fmt(totalCancel), color: "text-rose-600" },
                            ].map((c) => (
                                <div key={c.label} className="bg-slate-50 rounded-xl p-3">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{c.label}</p>
                                    <p className={`text-base font-black ${c.color}`}>{c.value}</p>
                                </div>
                            ))}
                        </div>

                        {/* Table */}
                        <div className="flex-1 overflow-auto px-6 py-3">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="border-b border-slate-100">
                                        {["날짜", "건수", "실매출액", "판매금액", "할인", "부가세", "순매출액", "취소 건", "취소액", "채널수수료"].map((h) => (
                                            <th key={h} className="py-2 px-2 text-left font-black text-[10px] text-slate-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((r) => (
                                        <tr key={r.dateStr} className="border-b border-slate-50 hover:bg-indigo-50/30 transition-colors">
                                            <td className="py-2 px-2 font-bold text-slate-700 whitespace-nowrap">{r.dateStr}</td>
                                            <td className="py-2 px-2 text-slate-600">{r.details.orderCount}</td>
                                            <td className="py-2 px-2 font-bold text-slate-900 tabular-nums">{r.sales.toLocaleString()}</td>
                                            <td className="py-2 px-2 text-slate-600 tabular-nums">{r.details.grossSales.toLocaleString()}</td>
                                            <td className="py-2 px-2 text-amber-600 tabular-nums">
                                                {r.details.discountAmount > 0 ? `-${r.details.discountAmount.toLocaleString()}` : "-"}
                                            </td>
                                            <td className="py-2 px-2 text-slate-500 tabular-nums">{r.details.vat.toLocaleString()}</td>
                                            <td className="py-2 px-2 text-slate-600 tabular-nums">{r.details.netSales.toLocaleString()}</td>
                                            <td className="py-2 px-2 text-slate-500">{r.details.cancelCount || "-"}</td>
                                            <td className="py-2 px-2 text-rose-500 tabular-nums">
                                                {r.details.cancelAmount > 0 ? `-${r.details.cancelAmount.toLocaleString()}` : "-"}
                                            </td>
                                            <td className="py-2 px-2 text-slate-500 tabular-nums">
                                                {r.details.channelFee > 0 ? r.details.channelFee.toLocaleString() : "-"}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Footer */}
                        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100">
                            {error && (
                                <p className="text-xs text-rose-500 font-bold flex items-center gap-1">
                                    <AlertCircle className="w-3.5 h-3.5" /> {error}
                                </p>
                            )}
                            {done && (
                                <p className="text-xs text-emerald-600 font-black flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5" /> {rows.length}건 저장 완료!
                                </p>
                            )}
                            {!error && !done && <span />}
                            <div className="flex items-center gap-2 ml-auto">
                                <Button variant="outline" onClick={() => setOpen(false)} className="text-xs h-9 font-bold">
                                    취소
                                </Button>
                                <Button
                                    onClick={handleSave}
                                    disabled={saving || done}
                                    className="text-xs h-9 font-black bg-indigo-600 hover:bg-indigo-700 text-white"
                                >
                                    <Upload className="w-3.5 h-3.5 mr-2" />
                                    {saving ? "저장 중..." : `${rows.length}건 저장`}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
