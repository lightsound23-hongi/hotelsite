"use client";
import React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AdminModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
    width?: string;
}

export default function AdminModal({ isOpen, onClose, title, children, width = "max-w-lg" }: AdminModalProps) {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 backdrop-blur-md bg-black/50" onClick={onClose}>
            <div className={cn("bg-white rounded-3xl shadow-2xl w-full overflow-hidden", width)} onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between px-8 py-5 border-b border-slate-100">
                    <h3 className="text-lg font-black text-slate-900">{title}</h3>
                    <button onClick={onClose} className="w-10 h-10 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center transition-colors">
                        <X size={18} className="text-slate-400" />
                    </button>
                </div>
                <div className="p-8">{children}</div>
            </div>
        </div>
    );
}
