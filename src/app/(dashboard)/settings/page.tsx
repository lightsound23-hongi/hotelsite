"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Database, Target, Calendar, AlertCircle, CheckCircle2, TrendingUp, BarChart, PieChart as PieIcon, ArrowUpRight } from "lucide-react";
import { generateYearlyDummyData, deleteAllTestData } from "@/lib/firebase/seed";
import { cn } from "@/lib/utils";
import { useAlert } from "@/lib/contexts/AlertContext";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from "recharts";

const STORE_CONFIGS = [
    { id: 'hotel', name: 'Hotel Rooms (HOTEL ROOM)', color: '#6366f1' },
    { id: 'gukbap', name: 'Gukbap Restaurant (GUKBAP)', color: '#10b981' },
    { id: 'lounge6', name: '6F Lounge (6F)', color: '#f59e0b' },
    { id: 'loungeb1', name: 'B1 Lounge (LOUNGE B1)', color: '#ec4899' },
];

export default function SettingsPage() {
    const { showAlert } = useAlert();
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: 'success' | 'error', msg: string } | null>(null);

    // Mock state for goals (would be synced with Firestore in real app)
    const [goals, setGoals] = useState<Record<string, number>>({
        hotel: 100000000,
        gukbap: 20000000,
        lounge6: 70000000,
        loungeb1: 10000000
    });

    const totalGoal = useMemo(() => Object.values(goals).reduce((acc, v) => acc + v, 0), [goals]);

    const chartData = useMemo(() => STORE_CONFIGS.map(s => ({
        name: s.name.split(' (')[0],
        value: goals[s.id],
        color: s.color
    })), [goals]);

    const handleGenerateYearly = async () => {
        showAlert({
            title: "데이터 재생성",
            message: "2026년 전체 데이터를 다시 생성하시겠습니까? 기존 데이터는 모두 삭제됩니다.",
            type: "warning",
            showCancel: true,
            confirmText: "재생성",
            cancelText: "취소",
            onConfirm: async () => {
                setLoading(true);
                setStatus(null);
                try {
                    await generateYearlyDummyData();
                    setStatus({ type: 'success', msg: 'Full dummy data for 2026 (80% goal attainment) has been generated.' });
                } catch (e) {
                    setStatus({ type: 'error', msg: 'An error occurred during data generation.' });
                }
                setLoading(false);
            }
        });
    };

    const handleDelete = async () => {
        showAlert({
            title: "데이터 초기화",
            message: "모든 테스트 데이터를 삭제하시겠습니까? 대시보드가 초기화됩니다.",
            type: "warning",
            showCancel: true,
            confirmText: "삭제",
            cancelText: "취소",
            onConfirm: async () => {
                setLoading(true);
                setStatus(null);
                try {
                    await deleteAllTestData();
                    setStatus({ type: 'success', msg: 'All test data has been deleted.' });
                } catch (e) {
                    setStatus({ type: 'error', msg: 'An error occurred during data deletion.' });
                }
                setLoading(false);
            }
        });
    };

    return (
        <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-black tracking-tight text-slate-900">SYSTEM SETTINGS</h2>
                    <p className="text-slate-500 font-medium">Administrator console for system and goal configuration.</p>
                </div>
                <div className="bg-white px-4 py-2 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="text-right">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Combined Goal Revenue (Monthly)</p>
                        <p className="text-xl font-black text-indigo-600 tracking-tighter">₩{totalGoal.toLocaleString()}</p>
                    </div>
                    <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                        <Target className="w-5 h-5" />
                    </div>
                </div>
            </div>

            <Tabs defaultValue="goals" className="w-full">
                <TabsList className="bg-slate-100 p-1 rounded-2xl mb-8 w-fit">
                    <TabsTrigger value="goals" className="rounded-xl px-8 py-2.5 text-xs font-bold data-[state=active]:bg-white data-[state=active]:shadow-premium transition-all">
                        <Target className="w-4 h-4 mr-2" /> Goals & peak Season
                    </TabsTrigger>
                    <TabsTrigger value="system" className="rounded-xl px-8 py-2.5 text-xs font-bold data-[state=active]:bg-white data-[state=active]:shadow-premium transition-all">
                        <Database className="w-4 h-4 mr-2" /> Data Management Center
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="goals" className="space-y-8 mt-0 focus-visible:ring-0">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* Summary & Charts */}
                        <Card className="lg:col-span-1 border-none shadow-premium bg-white overflow-hidden">
                            <CardHeader className="border-b border-slate-50">
                                <CardTitle className="text-sm font-black text-slate-800 flex items-center gap-2">
                                    <PieIcon className="w-4 h-4 text-indigo-500" />
                                    Target Revenue Distribution
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-6">
                                <div className="h-[250px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={chartData}
                                                innerRadius={60}
                                                outerRadius={80}
                                                paddingAngle={5}
                                                dataKey="value"
                                            >
                                                {chartData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <RechartsTooltip
                                                formatter={(val: any) => `₩${val.toLocaleString()}`}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                <div className="space-y-3 mt-4">
                                    {STORE_CONFIGS.map(s => (
                                        <div key={s.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100/50">
                                            <div className="flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }}></div>
                                                <span className="text-[11px] font-bold text-slate-600">{s.name.split(' (')[0]}</span>
                                            </div>
                                            <span className="text-[11px] font-black text-slate-900">{Math.round((goals[s.id] / totalGoal) * 100)}%</span>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Individual Settings */}
                        <div className="lg:col-span-2 space-y-8">
                            {/* High Season Picker */}
                            <Card className="border-none shadow-premium bg-slate-900 text-white overflow-hidden relative">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 blur-3xl -mr-16 -mt-16"></div>
                                <CardHeader>
                                    <CardTitle className="text-sm font-black flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-indigo-400" />
                                        HIGH SEASON PERIOD SETTINGS
                                    </CardTitle>
                                    <CardDescription className="text-indigo-200/50 text-[10px] font-bold">Weights are automatically applied to prediction models during peak seasons.</CardDescription>
                                </CardHeader>
                                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 pb-8">
                                    <div className="space-y-3">
                                        <Label className="text-[10px] font-black text-indigo-300 uppercase tracking-widest px-1">START DATE</Label>
                                        <Input type="date" defaultValue="2026-07-01" className="bg-white/10 border-none h-12 text-sm font-bold placeholder:text-white/20" />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[10px] font-black text-indigo-300 uppercase tracking-widest px-1">END DATE</Label>
                                        <Input type="date" defaultValue="2026-08-31" className="bg-white/10 border-none h-12 text-sm font-bold placeholder:text-white/20" />
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Store goals */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {STORE_CONFIGS.map((store) => (
                                    <Card key={store.id} className="border-none shadow-premium bg-white group hover:translate-y-[-2px] transition-all">
                                        <CardHeader className="pb-4 py-5 flex flex-row items-center justify-between border-b border-slate-50">
                                            <div className="flex items-center gap-2">
                                                <div className="w-1.5 h-4 rounded-full" style={{ backgroundColor: store.color }}></div>
                                                <CardTitle className="text-xs font-black text-slate-800">{store.name}</CardTitle>
                                            </div>
                                            <ArrowUpRight className="w-4 h-4 text-slate-200 group-hover:text-indigo-500 transition-colors" />
                                        </CardHeader>
                                        <CardContent className="space-y-6 pt-6">
                                            <div className="space-y-2.5">
                                                <div className="flex justify-between items-center px-1">
                                                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Monthly Target Revenue (₩)</Label>
                                                    <span className="text-[10px] font-bold text-indigo-500">Current Share {Math.round((goals[store.id] / totalGoal) * 100)}%</span>
                                                </div>
                                                <Input
                                                    type="number"
                                                    value={goals[store.id]}
                                                    onChange={(e) => setGoals({ ...goals, [store.id]: Number(e.target.value) })}
                                                    className="bg-slate-50 border-none h-12 font-black text-slate-900 focus:ring-2 ring-indigo-500/20"
                                                />
                                            </div>
                                            <div className="space-y-2.5 opacity-60">
                                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Peak Season Weight (Multiplier)</Label>
                                                <Input type="number" step="0.1" placeholder="1.2" className="bg-slate-50 border-none h-10 text-xs font-bold" />
                                            </div>
                                            <Button className="w-full bg-slate-900 border-none hover:bg-indigo-600 text-white font-black text-[10px] h-10 rounded-xl transition-all shadow-md active:scale-95">Save Settings</Button>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="system" className="space-y-8 mt-0 focus-visible:ring-0">
                    <Card className="border-none shadow-premium bg-white overflow-hidden max-w-2xl mx-auto">
                        <div className="bg-indigo-600 px-8 py-6 flex items-center justify-between overflow-hidden relative">
                            <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 blur-3xl -mr-20 -mt-20"></div>
                            <div className="flex items-center gap-4 z-10">
                                <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-white">
                                    <Database className="w-6 h-6" />
                                </div>
                                <div>
                                    <h3 className="text-white font-black text-lg">Data Management Station</h3>
                                    <p className="text-indigo-100/60 text-[10px] font-bold uppercase tracking-widest">System Core Data Controller</p>
                                </div>
                            </div>
                        </div>
                        <CardContent className="p-8 space-y-8">
                            <div className="bg-rose-50 border border-thin border-rose-100 p-5 rounded-2xl flex gap-4">
                                <div className="w-10 h-10 bg-rose-100 rounded-xl flex items-center justify-center text-rose-600 shrink-0">
                                    <AlertCircle className="w-5 h-5" />
                                </div>
                                <div className="text-sm text-slate-600 leading-relaxed">
                                    <p className="font-black text-rose-800 mb-1">Data Integrity Warning</p>
                                    <p className="font-medium text-[11px]">Massive dummy data for 2026 will be automatically generated for each store. ALL existing data will be deleted and recreated. Please operate with caution.</p>
                                </div>
                            </div>

                            <div className="flex flex-col gap-4">
                                <Button
                                    onClick={handleGenerateYearly}
                                    disabled={loading}
                                    className="h-20 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl flex items-center justify-between px-8 shadow-xl shadow-slate-100 group transition-all"
                                >
                                    <div className="flex items-center gap-4">
                                        <Database className={cn("w-5 h-5 text-indigo-400 group-hover:scale-110 transition-transform", loading && "animate-pulse")} />
                                        <div className="text-left">
                                            <p className="text-sm font-black text-indigo-400">Regenerate 2026 Full Data (80% Achievement)</p>
                                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">Goal Baseline: Hotel 100M / Gukbap 20M / 6F 70M / B1 10M</p>
                                        </div>
                                    </div>
                                    {loading ? <div className="w-2 h-2 bg-indigo-500 rounded-full animate-ping"></div> : <ArrowUpRight className="w-5 h-5 text-slate-600" />}
                                </Button>

                                <Button
                                    variant="outline"
                                    onClick={handleDelete}
                                    disabled={loading}
                                    className="h-12 text-xs font-black border-slate-100 text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-100 rounded-2xl transition-all"
                                >
                                    Reset All Test Data
                                </Button>
                            </div>

                            {status && (
                                <div className={cn(
                                    "flex items-center gap-3 p-4 rounded-2xl animate-in fade-in zoom-in duration-300",
                                    status.type === 'success' ? "bg-emerald-50 text-emerald-700 border border-emerald-100" : "bg-rose-50 text-rose-700 border border-rose-100"
                                )}>
                                    <div className={cn("p-1.5 rounded-lg", status.type === 'success' ? "bg-emerald-100" : "bg-rose-100")}>
                                        {status.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                                    </div>
                                    <span className="text-sm font-black">{status.msg}</span>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
