"use client";

import * as React from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import { DateRange } from "react-day-picker";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { enUS } from "date-fns/locale";

interface DateRangePickerProps {
    className?: string;
    date: DateRange | undefined;
    setDate: (date: DateRange | undefined) => void;
}

export function DateRangePicker({
    className,
    date,
    setDate,
}: DateRangePickerProps) {
    const [open, setOpen] = React.useState(false);
    const [tempDate, setTempDate] = React.useState<DateRange | undefined>(date);

    // Sync tempDate with date when popover opens
    React.useEffect(() => {
        if (open) {
            setTempDate(date);
        }
    }, [open, date]);

    const handleApply = () => {
        setDate(tempDate);
        setOpen(false);
    };

    return (
        <div className={cn("grid gap-2", className)}>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger>
                    <button
                        id="date"
                        className={cn(
                            "w-[260px] h-10 flex items-center justify-start px-3 text-left font-black text-xs bg-white border border-slate-100 rounded-xl shadow-sm hover:bg-slate-50 transition-all outline-none focus:ring-2 focus:ring-indigo-500/20",
                            !date && "text-muted-foreground"
                        )}
                    >
                        <CalendarIcon className="mr-2 h-4 w-4 text-indigo-600 shrink-0" />
                        <div className="flex-1 truncate">
                            {date?.from ? (
                                date.to ? (
                                    <>
                                        {format(date.from, "yyyy-MM-dd", { locale: enUS })} ~{" "}
                                        {format(date.to, "yyyy-MM-dd", { locale: enUS })}
                                    </>
                                ) : (
                                    format(date.from, "yyyy-MM-dd", { locale: enUS })
                                )
                            ) : (
                                <span>Select date range</span>
                            )}
                        </div>
                        <ChevronDown className="ml-2 h-3 w-3 text-slate-400 shrink-0" />
                    </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 rounded-2xl shadow-premium border-slate-100 bg-white" align="end">
                    <div className="p-1">
                        <Calendar
                            initialFocus
                            mode="range"
                            defaultMonth={date?.from}
                            selected={tempDate}
                            onSelect={setTempDate}
                            numberOfMonths={2}
                            locale={enUS}
                            className="rounded-2xl"
                        />
                        <div className="p-3 border-t border-slate-50 flex justify-end gap-2 bg-slate-50/50 rounded-b-2xl">
                            <Button
                                variant="ghost"
                                size="sm"
                                className="text-[11px] font-bold h-8 px-4 rounded-lg"
                                onClick={() => setOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                size="sm"
                                className="text-[11px] font-bold h-8 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-sm"
                                onClick={handleApply}
                            >
                                Apply
                            </Button>
                        </div>
                    </div>
                </PopoverContent>
            </Popover>
        </div>
    );
}
