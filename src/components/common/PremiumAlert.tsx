"use client";

import React from 'react';
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription,
    DialogFooter 
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAlert } from "@/lib/contexts/AlertContext";
import { 
    CheckCircle2, 
    AlertCircle, 
    Info, 
    XCircle,
    Bell
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function PremiumAlert() {
    const { isOpen, hideAlert, options } = useAlert();
    const [promptValue, setPromptValue] = React.useState('');

    React.useEffect(() => {
        if (isOpen && options.isPrompt) {
            setPromptValue(options.defaultValue || '');
        }
    }, [isOpen, options.isPrompt, options.defaultValue]);

    const icons = {
        info: <Info className="w-10 h-10 text-indigo-500" />,
        success: <CheckCircle2 className="w-10 h-10 text-emerald-500" />,
        warning: <AlertCircle className="w-10 h-10 text-amber-500" />,
        error: <XCircle className="w-10 h-10 text-rose-500" />
    };

    const colors = {
        info: "bg-indigo-50 border-indigo-100",
        success: "bg-emerald-50 border-emerald-100",
        warning: "bg-amber-50 border-amber-100",
        error: "bg-rose-50 border-rose-100"
    };

    const handleConfirm = () => {
        if (options.isPrompt && options.onPromptConfirm) {
            options.onPromptConfirm(promptValue);
        } else if (options.onConfirm) {
            options.onConfirm();
        }
        hideAlert();
    };

    const handleCancel = () => {
        if (options.onCancel) {
            options.onCancel();
        }
        hideAlert();
    };

    return (
        <Dialog open={isOpen} onOpenChange={hideAlert}>
            <DialogContent className="max-w-[340px] sm:max-w-[400px] p-0 overflow-hidden border-none shadow-2xl bg-white/95 backdrop-blur-2xl rounded-[32px] ring-1 ring-black/5 animate-in zoom-in-95 duration-200">
                <div className="relative p-8 flex flex-col items-center text-center gap-6">
                    {/* Background Decorative Element */}
                    <div className={cn(
                        "absolute -top-12 -left-12 w-48 h-48 rounded-full blur-[80px] opacity-20 pointer-events-none transition-colors duration-500",
                        options.type === 'success' ? "bg-emerald-500" : 
                        options.type === 'error' ? "bg-rose-500" : 
                        options.type === 'warning' ? "bg-amber-500" : "bg-indigo-500"
                    )} />

                    <div className={cn(
                        "p-5 rounded-3xl shadow-sm border-2 flex items-center justify-center transition-all duration-300",
                        colors[options.type || 'info']
                    )}>
                        {icons[options.type || 'info']}
                    </div>

                    <div className="space-y-3 relative px-2">
                        <DialogTitle className="text-2xl font-[900] text-slate-900 tracking-tighter">
                            {options.title}
                        </DialogTitle>
                        <DialogDescription className="text-[13px] font-bold text-slate-500 leading-relaxed whitespace-pre-wrap">
                            {options.message}
                        </DialogDescription>
                    </div>

                    {options.isPrompt && (
                        <div className="w-full px-2 mt-2">
                            <Input
                                value={promptValue}
                                onChange={(e) => setPromptValue(e.target.value)}
                                className="h-14 rounded-2xl bg-slate-50 border-slate-200 font-bold focus:ring-2 focus:ring-indigo-500/20 text-center text-lg"
                                autoFocus
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleConfirm();
                                }}
                            />
                        </div>
                    )}

                    <DialogFooter className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                        {options.showCancel && (
                            <Button 
                                variant="outline"
                                className="w-full h-14 rounded-2xl font-black text-sm border-slate-200 bg-slate-50/50 hover:bg-slate-100/80 text-slate-600 transition-all active:scale-95"
                                onClick={handleCancel}
                            >
                                {options.cancelText}
                            </Button>
                        )}
                        <Button 
                            className={cn(
                                "h-14 rounded-2xl font-black text-sm transition-all hover:scale-[1.02] active:scale-[0.98] shadow-xl text-white",
                                !options.showCancel && "sm:col-span-2",
                                options.type === 'success' ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200/50" : 
                                options.type === 'error' ? "bg-rose-600 hover:bg-rose-700 shadow-rose-200/50" : 
                                options.type === 'warning' ? "bg-amber-600 hover:bg-amber-700 shadow-amber-200/50" : 
                                "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200/50"
                            )}
                            onClick={handleConfirm}
                        >
                            {options.confirmText}
                        </Button>
                    </DialogFooter>
                </div>
            </DialogContent>
        </Dialog>
    );
}
