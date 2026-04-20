"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Upload,
    FileCheck,
    AlertCircle,
    Loader2,
    XCircle,
    CheckCircle2,
    Eye,
    Save
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { StoreId } from "@/types";
import { parseStoreExcel } from "@/lib/parser/ExcelParser";
import { saveStoreData } from "@/lib/firebase/storeService";
import { cn } from "@/lib/utils";

interface UploadControlProps {
    storeId: StoreId;
    onSuccess?: () => void;
    variant?: 'default' | 'minimal';
}

export default function UploadControl({ storeId, onSuccess, variant = 'default' }: UploadControlProps) {
    const [file, setFile] = useState<File | null>(null);
    const [status, setStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
    const [errors, setErrors] = useState<{ row: number; col: string; message: string }[]>([]);
    const [previewData, setPreviewData] = useState<any[]>([]);
    const [showPreview, setShowPreview] = useState(false);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
            setStatus('idle');
            setErrors([]);
        }
    };

    const handleUpload = async () => {
        if (!file) return;
        setStatus('uploading');
        setErrors([]);

        try {
            const result = await parseStoreExcel(file, storeId);

            if (result.errors.length > 0) {
                setErrors(result.errors);
                setStatus('error');
                return;
            }

            setPreviewData(result.data);
            setShowPreview(true);
            setStatus('idle');
        } catch (e) {
            console.error(e);
            setStatus('error');
        }
    };

    const handleConfirm = async () => {
        setStatus('uploading');
        try {
            await saveStoreData(storeId, previewData);
            setStatus('success');
            setFile(null);
            setShowPreview(false);
            if (onSuccess) onSuccess();
        } catch (e) {
            console.error(e);
            setStatus('error');
        }
    };

    if (variant === 'minimal') {
        return (
            <div className="relative">
                <Input
                    type="file"
                    accept=".xlsx, .xls"
                    onChange={handleFileChange}
                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer z-10"
                />
                <Button variant="outline" className="text-xs h-9 font-bold bg-indigo-600 text-white border-none hover:bg-indigo-700 shadow-sm shadow-indigo-200">
                    {status === 'uploading' ? (
                        <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                    ) : (
                        <Upload className="w-3.5 h-3.5 mr-2" />
                    )}
                    Upload Data
                </Button>
                {status === 'success' && (
                    <div className="absolute top-10 right-0 bg-white border border-emerald-100 rounded-lg p-2 shadow-xl z-20 whitespace-nw">
                        <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Completed
                        </span>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <Input
                        type="file"
                        accept=".xlsx, .xls"
                        onChange={handleFileChange}
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer z-10"
                    />
                    <div className={cn(
                        "flex items-center gap-3 px-4 h-11 border-2 border-dashed rounded-lg text-sm bg-white transition-colors",
                        file ? "border-indigo-500 bg-indigo-50/50" : "border-slate-200 hover:border-slate-300"
                    )}>
                        <div className={cn(
                            "p-2 rounded-md",
                            file ? "bg-indigo-100 text-indigo-600" : "bg-slate-100 text-slate-400"
                        )}>
                            <Upload className="w-4 h-4" />
                        </div>
                        <span className={file ? "text-indigo-700 font-medium" : "text-slate-500"}>
                            {file ? file.name : "Select or drag and drop an Excel file."}
                        </span>
                    </div>
                </div>
                <Button
                    onClick={handleUpload}
                    disabled={!file || status === 'uploading'}
                    className="h-11 bg-slate-900 shadow-lg shadow-slate-200"
                >
                    {status === 'uploading' ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                        <FileCheck className="w-4 h-4 mr-2" />
                    )}
                    Upload & Process
                </Button>
            </div>

            {status === 'error' && errors.length > 0 && (
                <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 animate-in fade-in duration-300">
                    <div className="flex items-center gap-2 text-rose-700 font-bold mb-3 text-sm">
                        <XCircle className="w-4 h-4" />
                        Errors found during parsing. ({errors.length} cases)
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-2">
                        {errors.map((err, i) => (
                            <div key={i} className="text-xs flex gap-2 text-rose-600 bg-white/50 p-2 rounded-md border border-rose-50">
                                <span className="font-bold shrink-0 bg-rose-100 px-1.5 rounded">Row {err.row}, Col {err.col}</span>
                                <span>{err.message}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {status === 'success' && (
                <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 flex items-center gap-3 text-emerald-700 animate-in zoom-in duration-300">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="text-sm font-bold">Data updated successfully.</span>
                </div>
            )}

            <Dialog open={showPreview} onOpenChange={setShowPreview}>
                <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col p-0 overflow-hidden border-none shadow-premium rounded-3xl">
                    <DialogHeader className="p-6 bg-slate-900 text-white">
                        <DialogTitle className="text-lg font-black flex items-center gap-3">
                            <Eye className="w-5 h-5 text-indigo-400" />
                            Upload Data Preview
                        </DialogTitle>
                        <DialogDescription className="text-slate-400 text-xs font-bold uppercase tracking-widest mt-1">
                            Please review {previewData.length} records before saving.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex-1 overflow-auto p-6 bg-slate-50">
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 border-b border-slate-100">
                                    <tr>
                                        <th className="px-4 py-3 font-black text-slate-500">Date</th>
                                        <th className="px-4 py-3 font-black text-slate-500">Revenue (₩)</th>
                                        <th className="px-4 py-3 font-black text-slate-500">Memo</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {previewData.slice(0, 10).map((row, i) => (
                                        <tr key={i} className="border-b border-slate-50 last:border-none">
                                            <td className="px-4 py-3 font-bold text-slate-900">{row.date.toLocaleDateString()}</td>
                                            <td className="px-4 py-3 font-black text-indigo-600">₩{row.sales?.toLocaleString()}</td>
                                            <td className="px-4 py-3 text-slate-500">{row.details?.memo || '-'}</td>
                                        </tr>
                                    ))}
                                    {previewData.length > 10 && (
                                        <tr>
                                            <td colSpan={3} className="px-4 py-2 text-center text-[10px] text-slate-400 font-bold bg-slate-50/50 italic">
                                                And {previewData.length - 10} more records...
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <DialogFooter className="p-6 bg-white border-t border-slate-50 gap-3">
                        <Button variant="outline" onClick={() => setShowPreview(false)} className="rounded-xl font-bold h-11 px-6">
                            Cancel
                        </Button>
                        <Button onClick={handleConfirm} disabled={status === 'uploading'} className="bg-indigo-600 hover:bg-indigo-700 rounded-xl font-black h-11 px-8 shadow-lg shadow-indigo-100 transition-all">
                            {status === 'uploading' ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Save className="w-4 h-4 mr-2" />
                                    Apply these changes?
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
