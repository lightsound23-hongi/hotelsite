"use client";
import React, { useState, useEffect } from 'react';
import { db } from '@/lib/firebase/config';
import { collection, getDocs, orderBy, query, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { ChevronLeft, ChevronRight, Edit3, Trash2, ChevronDown, ChevronUp, Clock, CreditCard, Banknote, LayoutGrid, PlusCircle } from 'lucide-react';
import { getBusinessDateString } from '@/lib/utils/businessDay';
import { addManualSale } from '@/lib/firebase/posService';
import { cn } from '@/lib/utils';
import { useAlert } from '@/lib/contexts/AlertContext';
import AdminModal from './AdminModal';

interface SaleRecord { 
    totalAmount: number; 
    paidAt: any; 
    items: any[]; 
    tableId: string; 
    orderId: string; 
    paymentMethod?: 'card' | 'cash'; 
    memo?: string; 
    discount?: { type: 'amount' | 'percent', value: number };
}

export default function AdminSales() {
    const { showAlert } = useAlert();
    const [sales, setSales] = useState<SaleRecord[]>([]);
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState<string | null>(null);
    const [selectedTable, setSelectedTable] = useState<string | null>(null);
    const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
    const [showTodayQuickView, setShowTodayQuickView] = useState(false);

    // Edit modal
    const [editModal, setEditModal] = useState<{ open: boolean; sale?: SaleRecord }>({ open: false });
    const [editAmount, setEditAmount] = useState('');
    const [editItems, setEditItems] = useState<any[]>([]);
    const [editMemo, setEditMemo] = useState('');

    // Manual sale modal
    const [showManualModal, setShowManualModal] = useState(false);
    const [manualAmount, setManualAmount] = useState('');
    const [manualTableId, setManualTableId] = useState('');
    const [manualMethod, setManualMethod] = useState<'card' | 'cash'>('card');
    const [manualMemo, setManualMemo] = useState('');
    const [manualDate, setManualDate] = useState(getBusinessDateString);
    const [manualSaving, setManualSaving] = useState(false);

    const fetchSales = async () => {
        const snap = await getDocs(query(collection(db, "pos_bunker_sales"), orderBy("paidAt", "desc")));
        setSales(snap.docs.map(d => ({ ...d.data(), orderId: d.id } as SaleRecord)));
    };
    useEffect(() => { fetchSales(); }, []);

    const toggleExpand = (id: string) => {
        const newSet = new Set(expandedIds);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setExpandedIds(newSet);
    };

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const tableIds = [...new Set(sales.map(s => s.tableId))].sort((a, b) => (parseInt(a) || 0) - (parseInt(b) || 0));
    const filteredSales = selectedTable ? sales.filter(s => s.tableId === selectedTable) : sales;

    const dailyTotals: Record<string, number> = {};
    const dailyCardTotals: Record<string, number> = {};
    const dailyCashTotals: Record<string, number> = {};

    filteredSales.forEach((s: any) => {
        let key: string | null = null;
        if (s.businessDate) {
            key = s.businessDate;
        } else if (s.paidAt) {
            const d = s.paidAt.toDate();
            const h = d.getHours();
            const base = new Date(d);
            if (h < 3) base.setDate(base.getDate() - 1);
            key = `${base.getFullYear()}-${String(base.getMonth()+1).padStart(2,'0')}-${String(base.getDate()).padStart(2,'0')}`;
        }
        if (key) {
            const amt = s.finalAmount ?? s.totalAmount ?? 0;
            dailyTotals[key] = (dailyTotals[key] || 0) + amt;
            if (s.paymentMethod === 'cash') {
                dailyCashTotals[key] = (dailyCashTotals[key] || 0) + amt;
            } else {
                dailyCardTotals[key] = (dailyCardTotals[key] || 0) + amt;
            }
        }
    });

    const selectedSales = selectedDate ? filteredSales.filter((s: any) => {
        if (s.businessDate) return s.businessDate === selectedDate;
        if (!s.paidAt) return false;
        const d = s.paidAt.toDate();
        const h = d.getHours();
        const base = new Date(d);
        if (h < 3) base.setDate(base.getDate() - 1);
        const key = `${base.getFullYear()}-${String(base.getMonth()+1).padStart(2,'0')}-${String(base.getDate()).padStart(2,'0')}`;
        return key === selectedDate;
    }) : [];

    const monthTotal = Object.entries(dailyTotals)
        .filter(([k]) => k.startsWith(`${year}-${String(month+1).padStart(2,'0')}`))
        .reduce((sum, [,v]) => sum + v, 0);

    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);

    const openEdit = (sale: SaleRecord) => {
        setEditAmount(sale.totalAmount.toString());
        setEditItems([...(sale.items || [])]);
        setEditMemo(sale.memo || '');
        setEditModal({ open: true, sale });
    };

    const handleDeleteItem = (index: number) => {
        const updated = [...editItems];
        updated.splice(index, 1);
        setEditItems(updated);
        const newTotal = updated.reduce((sum, item) => sum + ((item.price || 0) * (item.quantity || 1)), 0);
        setEditAmount(newTotal.toString());
    };

    const saveEdit = async () => {
        if (!editModal.sale) return;
        await updateDoc(doc(db, "pos_bunker_sales", editModal.sale.orderId), { 
            totalAmount: parseInt(editAmount),
            items: editItems,
            memo: editMemo
        });
        setEditModal({ open: false });
        await fetchSales();
    };

    const handleDelete = async (id: string) => {
        showAlert({
            title: "매출 내역 삭제",
            message: "이 매출 내역을 삭제하시겠습니까? 삭제된 데이터는 복구할 수 없습니다.",
            type: "warning",
            showCancel: true,
            confirmText: "삭제",
            cancelText: "취소",
            onConfirm: async () => {
                try {
                    await deleteDoc(doc(db, "pos_bunker_sales", id));
                    fetchSales();
                } catch (error) {
                    console.error("Error deleting sale:", error);
                    showAlert({
                        title: "삭제 실패",
                        message: "매출 내역 삭제 중 오류가 발생했습니다.",
                        type: "error"
                    });
                }
            }
        });
    };

    return (
        <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                        <Clock size={20} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Quick View</p>
                        <p className="text-sm font-black text-slate-900">오늘 매출 내역</p>
                    </div>
                </div>
                <button 
                    onClick={() => {
                        const next = !showTodayQuickView;
                        setShowTodayQuickView(next);
                        if (next) setSelectedDate(getBusinessDateString());
                    }} 
                    className={cn(
                        "px-4 py-2 rounded-xl text-xs font-bold transition-all",
                        showTodayQuickView ? "bg-slate-900 text-white shadow-lg" : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-md shadow-indigo-100"
                    )}
                >
                    {showTodayQuickView ? '달력 보기' : '오늘 내역 조회'}
                </button>
            </div>

            <div className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                        <PlusCircle size={20} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">강제 등록</p>
                        <p className="text-sm font-black text-slate-900">수동 매출 추가</p>
                    </div>
                </div>
                <button
                    onClick={() => { setManualDate(getBusinessDateString()); setShowManualModal(true); }}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-100 transition-all"
                >
                    추가하기
                </button>
            </div>

            <div className="flex items-center gap-2 bg-white p-3 rounded-2xl border border-slate-100 shadow-sm overflow-x-auto no-scrollbar">
                <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest pl-2 border-r border-slate-100 mr-2 pr-4 shrink-0">TABLES</span>
                <button onClick={() => setSelectedTable(null)} className={cn("px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all whitespace-nowrap", !selectedTable ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" : "text-slate-400 hover:bg-slate-50")}>전체</button>
                {tableIds.map(tid => (
                    <button key={tid} onClick={() => setSelectedTable(tid)} className={cn("px-4 py-1.5 rounded-xl text-[11px] font-bold transition-all whitespace-nowrap", selectedTable === tid ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" : "text-slate-400 hover:bg-slate-50")}>
                        T{tid}
                    </button>
                ))}
            </div>
        </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-[32px] border border-slate-100 p-8 shadow-sm flex flex-col min-h-[600px]">
                    {showTodayQuickView ? (
                        <div className="flex flex-col h-full">
                            <div className="flex items-center justify-between mb-8">
                                <div>
                                    <p className="text-2xl font-black text-slate-900 tracking-tight">오늘 시간대별 매출 내역</p>
                                    <p className="text-xs font-bold text-slate-400 mt-1">실시간 주문 및 결제 완료 리스트</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.2em] mb-1">Today Revenue</p>
                                    <p className="text-2xl font-black text-slate-900 tracking-tighter">₩{selectedSales.reduce((s,r)=>s+r.totalAmount,0).toLocaleString()}</p>
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto pr-2 no-scrollbar space-y-4">
                                {selectedSales.length === 0 ? (
                                    <div className="h-full flex flex-col items-center justify-center text-slate-300 gap-3">
                                        <div className="w-16 h-16 rounded-full border-4 border-dashed border-slate-100" />
                                        <p className="text-sm font-bold">오늘 결제된 내역이 없습니다</p>
                                    </div>
                                ) : (
                                    selectedSales.map((sale) => (
                                        <div key={sale.orderId} className="bg-slate-50/50 rounded-2xl border border-slate-100 p-5 hover:bg-white hover:shadow-xl hover:shadow-slate-200/50 transition-all border-l-4 border-l-indigo-500">
                                            <div className="flex items-start justify-between">
                                                <div className="space-y-3 flex-1">
                                                    <div className="flex items-center gap-3">
                                                        <span className="px-2.5 py-1 bg-indigo-600 text-white text-[10px] font-black rounded-lg">TABLE {sale.tableId}</span>
                                                        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                                                            <Clock size={12} className="text-slate-400" />
                                                            {sale.paidAt?.toDate().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
                                                        </span>
                                                        {sale.paymentMethod === 'cash' ? (
                                                            <span className="flex items-center gap-1 text-[10px] font-black text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100 uppercase">Cash</span>
                                                        ) : (
                                                            <span className="flex items-center gap-1 text-[10px] font-black text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100 uppercase">Card</span>
                                                        )}
                                                    </div>
                                                    
                                                    <div className="bg-white rounded-xl border border-slate-100 p-3 space-y-1.5 shadow-sm">
                                                        {sale.items?.map((it, idx) => (
                                                            <div key={idx} className="flex justify-between items-center text-[11px]">
                                                                <span className="text-slate-900 font-bold">{it.name} <span className="text-slate-400 font-medium ml-1">×{it.quantity}</span></span>
                                                                <span className="text-slate-600 tabular-nums">₩{((it.price || 0) * (it.quantity || 1)).toLocaleString()}</span>
                                                            </div>
                                                        ))}
                                                        {sale.discount && (
                                                            <div className="flex justify-between items-center text-[11px] pt-1.5 border-t border-slate-50 mt-1.5 text-rose-500 font-bold">
                                                                <span>할인 ({sale.discount.type === 'percent' ? `${sale.discount.value}%` : `₩${sale.discount.value.toLocaleString()}`})</span>
                                                                <span className="tabular-nums">-₩{(sale.discount.type === 'percent' ? Math.round(sale.items.reduce((s:number,i:any)=>(s+(i.price*i.quantity)),0)*(sale.discount.value/100)) : sale.discount.value).toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {sale.memo && (
                                                        <div className="flex items-start gap-2 text-[11px] text-slate-500 bg-white/50 p-2 rounded-lg border border-slate-100">
                                                            <Edit3 size={10} className="mt-0.5 text-slate-400" />
                                                            <span>{sale.memo}</span>
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="text-right pl-6">
                                                    <p className="text-xl font-black text-slate-900">₩{sale.totalAmount.toLocaleString()}</p>
                                                    <button onClick={() => openEdit(sale)} className="mt-2 text-[10px] font-bold text-indigo-600 hover:underline">상세 수정</button>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center justify-between mb-8">
                                <div>
                                    <p className="text-2xl font-black text-slate-900 tracking-tight">{year}년 {month+1}월</p>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="text-xs font-bold text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded-md">
                                            {selectedTable ? `T${selectedTable}` : '전체 테이블'}
                                        </span>
                                        <span className="text-xs font-bold text-slate-600">월 매출 ₩{monthTotal.toLocaleString()}</span>
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => setCurrentDate(new Date(year, month-1, 1))} className="w-10 h-10 rounded-2xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center transition-colors"><ChevronLeft size={18} className="text-slate-600"/></button>
                                    <button onClick={() => setCurrentDate(new Date())} className="px-5 h-10 rounded-2xl bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-600 transition-colors">오늘</button>
                                    <button onClick={() => setCurrentDate(new Date(year, month+1, 1))} className="w-10 h-10 rounded-2xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center transition-colors"><ChevronRight size={18} className="text-slate-600"/></button>
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-7 gap-2 mb-2">
                                {['SUN','MON','TUE','WED','THU','FRI','SAT'].map(d => (
                                    <div key={d} className="text-center text-[10px] font-black text-slate-300 py-2">{d}</div>
                                ))}
                            </div>
                            <div className="grid grid-cols-7 gap-2">
                                {cells.map((day, i) => {
                                    if (day === null) return <div key={i} className="aspect-square" />;
                                    const key = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
                                    const amount = dailyTotals[key] || 0;
                                    const isToday = new Date().toLocaleDateString() === new Date(year, month, day).toLocaleDateString();
                                    const isSelected = selectedDate === key;
                                    return (
                                        <button key={i} onClick={() => setSelectedDate(isSelected ? null : key)}
                                            className={cn(
                                                "aspect-square rounded-[20px] flex flex-col items-center justify-center gap-1 transition-all p-1 group relative",
                                                isSelected ? "bg-slate-900 border-slate-900 text-white shadow-xl" :
                                                isToday ? "bg-indigo-600 border-indigo-600 shadow-lg shadow-indigo-100" :
                                                amount > 0 ? "bg-white border-slate-100 hover:bg-slate-50 hover:border-slate-200" : "bg-white border-transparent hover:bg-slate-50"
                                            )}
                                        >
                                            <span className={cn("text-[13px] font-bold", isSelected || isToday ? "text-white" : "text-slate-700")}>{day}</span>
                                            {amount > 0 && (
                                                <span className={cn("text-[9px] font-bold tracking-tighter opacity-80", isSelected || isToday ? "text-white/80" : "text-indigo-500")}>
                                                    ₩{(amount/1000).toFixed(0)}k
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>

                <div className="bg-slate-50/50 rounded-[32px] border border-slate-100 p-6 shadow-inner overflow-hidden flex flex-col h-[600px]">
                    <div className="flex items-center justify-between mb-6 shrink-0">
                        <p className="text-[11px] font-black text-slate-600 uppercase tracking-[0.2em]">
                            {selectedDate ? `${selectedDate} DETAILS` : 'SELECT DATE'}
                        </p>
                        {selectedSales.length > 0 && (
                            <span className="text-[10px] font-bold bg-white border border-slate-100 px-2 py-1 rounded-full text-slate-500">
                                {selectedSales.length} 건
                            </span>
                        )}
                    </div>

                    {!selectedDate ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-slate-300 space-y-2">
                            <div className="w-12 h-12 rounded-full border-2 border-dashed border-slate-200" />
                            <p className="text-xs font-bold">날짜를 선택해 주세요</p>
                        </div>
                    ) : selectedSales.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center text-slate-300">
                            <p className="text-xs font-bold">데이터가 없습니다</p>
                        </div>
                    ) : (
                        <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pb-4">
                            <div className="p-5 bg-white rounded-3xl border border-slate-100 shadow-sm mb-4 space-y-4">
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase mb-1 tracking-widest">Selected Day Revenue</p>
                                    <p className="text-3xl font-black text-slate-900 tracking-tighter">₩{selectedSales.reduce((s,r)=>s+r.totalAmount,0).toLocaleString()}</p>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100/50">
                                        <div className="flex items-center gap-1.5 mb-1 text-indigo-500">
                                            <CreditCard size={10} />
                                            <span className="text-[9px] font-black uppercase tracking-wider">Card</span>
                                        </div>
                                        <p className="text-sm font-black text-indigo-900">₩{selectedSales.filter(s => s.paymentMethod !== 'cash').reduce((s,r)=>s+r.totalAmount,0).toLocaleString()}</p>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100/50">
                                        <div className="flex items-center gap-1.5 mb-1 text-emerald-500">
                                            <Banknote size={10} />
                                            <span className="text-[9px] font-black uppercase tracking-wider">Cash</span>
                                        </div>
                                        <p className="text-sm font-black text-emerald-900">₩{selectedSales.filter(s => s.paymentMethod === 'cash').reduce((s,r)=>s+r.totalAmount,0).toLocaleString()}</p>
                                    </div>
                                </div>
                            </div>
                            
                            {selectedSales.map((sale) => {
                                const isExpanded = expandedIds.has(sale.orderId);
                                return (
                                    <div key={sale.orderId} className={cn(
                                        "bg-white rounded-2xl border border-slate-100 transition-all duration-200 overflow-hidden",
                                        isExpanded ? "ring-2 ring-indigo-50 border-indigo-100 shadow-lg" : "hover:border-slate-200"
                                    )}>
                                        <div onClick={() => toggleExpand(sale.orderId)} className="p-4 cursor-pointer">
                                            <div className="flex justify-between items-start mb-2">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs font-black text-slate-900">Table {sale.tableId}</span>
                                                        <div className="flex items-center gap-1 px-1.5 py-0.5 bg-slate-100 rounded text-[9px] font-bold text-slate-500">
                                                            <Clock size={10} />
                                                            {sale.paidAt?.toDate().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1.5">
                                                        {sale.paymentMethod === 'cash' ? (
                                                            <div className="flex items-center gap-1 text-emerald-500">
                                                                <Banknote size={10} />
                                                                <span className="text-[9px] font-black uppercase tracking-tight">Cash</span>
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-center gap-1 text-indigo-500">
                                                                <CreditCard size={10} />
                                                                <span className="text-[9px] font-black uppercase tracking-tight">Card</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex flex-col items-end">
                                                    <p className="text-sm font-black text-slate-900">₩{sale.totalAmount.toLocaleString()}</p>
                                                    <p className="text-[9px] font-bold text-indigo-500 mt-0.5">{sale.items?.length || 0} Items</p>
                                                </div>
                                            </div>
                                            
                                            <div className="flex items-center justify-between pt-2 border-t border-slate-50 mt-2">
                                                <div className="flex items-center gap-1">
                                                    <button onClick={e => { e.stopPropagation(); openEdit(sale); }} className="p-1.5 rounded-lg hover:bg-slate-50 text-slate-400 transition-colors">
                                                        <Edit3 size={12} />
                                                    </button>
                                                    <button onClick={e => { e.stopPropagation(); handleDelete(sale.orderId); }} className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-500 transition-colors">
                                                        <Trash2 size={12} />
                                                    </button>
                                                </div>
                                                <div className="text-slate-300">
                                                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                                </div>
                                            </div>
                                        </div>

                                        {isExpanded && (
                                            <div className="px-4 pb-4 pt-1 bg-slate-50/50">
                                                <div className="space-y-2 pt-3 border-t border-slate-100">
                                                    {sale.items?.map((it:any, j:number) => (
                                                        <div key={j} className="flex justify-between items-center text-[11px]">
                                                            <div className="flex items-center gap-2">
                                                                 <span className="text-slate-900 font-bold">{it.name}</span>
                                                                 <span className="text-slate-400">×{it.quantity}</span>
                                                            </div>
                                                            <span className="text-slate-600 font-medium tabular-nums">₩{((it.price||0)*(it.quantity||1)).toLocaleString()}</span>
                                                        </div>
                                                    ))}
                                                    
                                                    {sale.discount && (
                                                        <div className="flex justify-between items-center text-[11px] pt-2 border-t border-slate-100/50 mt-2 text-rose-500 font-bold">
                                                            <span>Discount ({sale.discount.type === 'percent' ? `${sale.discount.value}%` : `₩${sale.discount.value.toLocaleString()}`})</span>
                                                            <span className="tabular-nums">-₩{(sale.discount.type === 'percent' ? Math.round(sale.items.reduce((s:number,i:any)=>(s+(i.price*i.quantity)),0)*(sale.discount.value/100)) : sale.discount.value).toLocaleString()}</span>
                                                        </div>
                                                    )}

                                                    {sale.memo && (
                                                        <div className="mt-4 p-3 bg-indigo-50/50 rounded-xl border border-indigo-100/50">
                                                            <p className="text-[9px] font-black text-indigo-400 uppercase tracking-wider mb-1">MEMO</p>
                                                            <p className="text-[11px] font-medium text-slate-700 leading-relaxed">{sale.memo}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            <AdminModal isOpen={showManualModal} onClose={() => setShowManualModal(false)} title="수동 매출 추가">
                <div className="space-y-5 p-2">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-[11px] font-black text-slate-700 mb-2 block uppercase tracking-wider">영업일</label>
                            <input type="date" value={manualDate} onChange={e => setManualDate(e.target.value)}
                                className="w-full px-4 py-3 rounded-2xl border-2 border-slate-100 text-sm font-bold focus:outline-none focus:border-indigo-400 bg-white" />
                        </div>
                        <div>
                            <label className="text-[11px] font-black text-slate-700 mb-2 block uppercase tracking-wider">테이블 ID</label>
                            <input type="text" value={manualTableId} onChange={e => setManualTableId(e.target.value)} placeholder="예: 1, 바"
                                className="w-full px-4 py-3 rounded-2xl border-2 border-slate-100 text-sm font-bold focus:outline-none focus:border-indigo-400 bg-white" />
                        </div>
                    </div>
                    <div>
                        <label className="text-[11px] font-black text-slate-700 mb-2 block uppercase tracking-wider">금액 (KRW)</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">₩</span>
                            <input type="number" value={manualAmount} onChange={e => setManualAmount(e.target.value)} placeholder="0"
                                className="w-full pl-9 pr-4 py-4 rounded-2xl border-2 border-slate-100 text-lg font-black focus:outline-none focus:border-indigo-400 bg-white shadow-inner" />
                        </div>
                    </div>
                    <div>
                        <label className="text-[11px] font-black text-slate-700 mb-2 block uppercase tracking-wider">결제 수단</label>
                        <div className="flex gap-3">
                            <button onClick={() => setManualMethod('card')} className={cn("flex-1 py-3 rounded-xl text-xs font-black uppercase transition-all", manualMethod === 'card' ? "bg-indigo-600 text-white shadow-lg" : "bg-slate-100 text-slate-400 hover:bg-slate-200")}>Card</button>
                            <button onClick={() => setManualMethod('cash')} className={cn("flex-1 py-3 rounded-xl text-xs font-black uppercase transition-all", manualMethod === 'cash' ? "bg-indigo-600 text-white shadow-lg" : "bg-slate-100 text-slate-400 hover:bg-slate-200")}>Cash</button>
                        </div>
                    </div>
                    <div>
                        <label className="text-[11px] font-black text-slate-700 mb-2 block uppercase tracking-wider">메모</label>
                        <textarea value={manualMemo} onChange={e => setManualMemo(e.target.value)} rows={2} placeholder="사유 또는 내용..."
                            className="w-full px-4 py-3 rounded-2xl border-2 border-slate-100 text-sm font-bold focus:outline-none focus:border-indigo-400 bg-white resize-none" />
                    </div>
                    <div className="flex gap-3 pt-2">
                        <button onClick={() => setShowManualModal(false)} className="flex-1 py-4 rounded-2xl text-sm font-bold text-slate-400 hover:bg-slate-50">취소</button>
                        <button
                            disabled={!manualAmount || !manualTableId || manualSaving}
                            onClick={async () => {
                                const amt = parseInt(manualAmount);
                                if (isNaN(amt) || amt <= 0 || !manualTableId) return;
                                setManualSaving(true);
                                try {
                                    await addManualSale({ tableId: manualTableId, amount: amt, paymentMethod: manualMethod, memo: manualMemo, businessDate: manualDate });
                                    setShowManualModal(false);
                                    setManualAmount(''); setManualTableId(''); setManualMemo('');
                                    await fetchSales();
                                } catch (e) {
                                    showAlert({ title: "오류", message: "매출 추가 중 오류가 발생했습니다.", type: "error" });
                                } finally {
                                    setManualSaving(false);
                                }
                            }}
                            className="flex-1 py-4 rounded-2xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 disabled:opacity-50"
                        >
                            {manualSaving ? '저장 중...' : '매출 등록'}
                        </button>
                    </div>
                </div>
            </AdminModal>

            <AdminModal isOpen={editModal.open} onClose={() => setEditModal({ open: false })} title="매출 정보 수정">
                <div className="space-y-5 p-2 max-h-[80vh] overflow-y-auto no-scrollbar">
                    <div className="p-4 bg-slate-50 rounded-2xl flex items-center justify-between">
                        <div className="space-y-1">
                            <p className="text-[10px] font-bold text-slate-600 uppercase">Selected Sale</p>
                            <p className="text-sm font-black text-slate-900">Table {editModal.sale?.tableId} · {editModal.sale?.paidAt?.toDate().toLocaleTimeString()}</p>
                        </div>
                        <CreditCard className="text-slate-200" size={24} />
                    </div>

                    <div className="space-y-3">
                        <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider block">Order Items</label>
                        <div className="space-y-2">
                            {editItems.map((it, idx) => (
                                <div key={idx} className="flex items-center justify-between bg-white border border-slate-100 p-3 rounded-xl shadow-sm">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-[10px] font-bold text-slate-400">
                                            {it.quantity}
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-slate-900">{it.name}</p>
                                            <p className="text-[10px] text-slate-600">₩{(it.price || 0).toLocaleString()}</p>
                                        </div>
                                    </div>
                                    <button onClick={() => handleDeleteItem(idx)} className="p-2 rounded-lg hover:bg-rose-50 text-slate-300 hover:text-rose-500 transition-colors">
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            ))}
                            {editItems.length === 0 && (
                                <p className="text-center py-4 text-xs font-bold text-slate-300 border-2 border-dashed border-slate-50 rounded-2xl">남은 항목이 없습니다</p>
                            )}
                        </div>
                    </div>
                    
                    <div>
                        <label className="text-[11px] font-black text-slate-700 mb-2 block uppercase tracking-wider">Total Amount (KRW)</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">₩</span>
                            <input type="number" value={editAmount} onChange={e => setEditAmount(e.target.value)} className="w-full pl-9 pr-4 py-4 rounded-2xl border-2 border-slate-100 text-lg font-black focus:outline-none focus:border-indigo-400 bg-white transition-all shadow-inner" />
                        </div>
                    </div>

                    <div>
                        <label className="text-[11px] font-black text-slate-700 mb-2 block uppercase tracking-wider">Memo</label>
                        <textarea 
                            value={editMemo} 
                            onChange={e => setEditMemo(e.target.value)} 
                            rows={3}
                            className="w-full px-4 py-4 rounded-2xl border-2 border-slate-100 text-sm font-bold focus:outline-none focus:border-indigo-400 bg-white transition-all shadow-inner placeholder:text-slate-300"
                            placeholder="메모를 입력하세요..."
                        />
                    </div>

                    <div className="flex gap-3 pt-4 sticky bottom-0 bg-white pb-2 flex-wrap sm:flex-nowrap">
                        <button onClick={() => setEditModal({ open: false })} className="flex-1 py-4 rounded-2xl text-sm font-bold text-slate-400 hover:bg-slate-50 transition-colors">취소</button>
                        <button onClick={saveEdit} className="flex-1 py-4 rounded-2xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-all shadow-lg shadow-slate-200 min-w-[140px]">데이터 업데이트</button>
                    </div>
                </div>
            </AdminModal>
        </div>
    );
}
