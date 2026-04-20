"use client";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Calendar,
    Loader2,
    Search,
    Filter
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PeriodSelectProps {
    value: string;
    onValueChange: (value: string | null) => void;
}

export function PeriodSelect({ value, onValueChange }: PeriodSelectProps) {
    return (
        <Select value={value} onValueChange={onValueChange}>
            <SelectTrigger className="w-[160px] bg-white border-slate-100 rounded-xl font-black text-xs h-10 shadow-sm focus:ring-indigo-500/20 px-3 flex items-center gap-2 overflow-hidden">
                <Calendar className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <div className="flex-1 min-w-0 text-left truncate">
                    <SelectValue />
                </div>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-slate-100 shadow-premium">
                <SelectItem value="today" className="text-xs font-black">Today</SelectItem>
                <SelectItem value="month" className="text-xs font-black">This Month</SelectItem>
                <SelectItem value="year" className="text-xs font-black">Full Year</SelectItem>
            </SelectContent>
        </Select>
    );
}
