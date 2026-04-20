"use client";

import { useState } from "react";
import { StoreId } from "@/types";
import { saveStoreDataBulk } from "@/lib/firebase/storeService";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, CheckCircle2, Loader2, Upload } from "lucide-react";

interface BulkUploadModalProps {
    isOpen: boolean;
    onClose: () => void;
    storeId: StoreId;
    onSuccess: () => void;
}

export default function BulkUploadModal({ isOpen, onClose, storeId, onSuccess }: BulkUploadModalProps) {
    const [rawText, setRawText] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [previewCount, setPreviewCount] = useState(0);

    const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const text = e.target.value;
        setRawText(text);

        // Simple preview count
        const lines = text.split('\n').filter(line => line.trim().length > 0);
        setPreviewCount(lines.length);
    };

    const handleUpload = async () => {
        if (!rawText.trim()) return;

        setLoading(true);
        setError(null);

        try {
            const lines = rawText.split('\n').filter(line => line.trim().length > 0);
            const dataToUpload = lines.map(line => {
                // Format: Date(YYYY-MM-DD), Sales(Number)
                const [dateStr, salesStr] = line.split(/[,\t]/).map(s => s.trim());

                const date = new Date(dateStr);
                const sales = parseInt(salesStr.replace(/[^0-9]/g, ''));

                if (isNaN(date.getTime()) || isNaN(sales)) {
                    throw new Error(`Contains invalid data format: ${line}`);
                }

                return { date, sales, details: "Bulk Upload" };
            });

            await saveStoreDataBulk(storeId, dataToUpload);
            onSuccess();
            setRawText("");
            onClose();
        } catch (err: any) {
            setError(err.message || "An error occurred during data upload.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-xl bg-white border-none shadow-2xl rounded-[2rem] p-8">
                <DialogHeader className="mb-6">
                    <DialogTitle className="text-2xl font-black text-slate-900 flex items-center gap-3">
                        <Upload className="w-6 h-6 text-indigo-600" />
                        Bulk Data Upload
                    </DialogTitle>
                </DialogHeader>

                <div className="space-y-6">
                    <div className="bg-indigo-50/50 p-5 rounded-2xl border border-indigo-100">
                        <h4 className="text-xs font-black text-indigo-700 uppercase tracking-widest mb-2">Upload Guide</h4>
                        <p className="text-xs font-bold text-slate-600 leading-relaxed">
                            Copy Date (YYYY-MM-DD) and Sales columns from Excel and paste them below.<br />
                            Format must be comma (,) or tab-separated.
                        </p>
                        <div className="mt-3 bg-white p-2 rounded-lg border border-indigo-50 font-mono text-[10px] text-slate-400">
                            Ex: 2026-03-20, 1500000
                        </div>
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Data Input</label>
                            {previewCount > 0 && (
                                <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                                    {previewCount} records detected
                                </span>
                            )}
                        </div>
                        <Textarea
                            placeholder="Paste your data here..."
                            className="min-h-[200px] border-slate-200 focus:ring-indigo-500 rounded-2xl text-sm font-medium p-4 resize-none"
                            value={rawText}
                            onChange={handleTextChange}
                        />
                    </div>

                    {error && (
                        <div className="flex items-center gap-2 p-4 bg-rose-50 border border-rose-100 rounded-xl text-xs font-bold text-rose-600">
                            <AlertCircle className="w-4 h-4" />
                            {error}
                        </div>
                    )}
                </div>

                <DialogFooter className="mt-8 gap-3 sm:flex-row flex-col">
                    <Button
                        variant="ghost"
                        onClick={onClose}
                        className="flex-1 h-12 rounded-xl font-black text-slate-400 hover:text-slate-600 hover:bg-slate-50"
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleUpload}
                        disabled={loading || !rawText.trim()}
                        className="flex-3 h-12 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow-lg shadow-indigo-100"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Processing...
                            </>
                        ) : (
                            "Execute Data Upload"
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
