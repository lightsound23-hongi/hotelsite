"use client";

import React, { useState, useEffect } from 'react';
import { POSTable, POSOrder, POSCategory, POSMenuItem, createOrder, addOrderItem, removeOrderItem, completePayment, updateItemQuantity, updateOrderMemo, cancelOrder } from '@/lib/firebase/posService';
import { X, Plus, Minus, CreditCard, RotateCcw, Trash2, ChevronRight, Zap, Ban } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAlert } from '@/lib/contexts/AlertContext';

interface BunkerOrderModalProps {
    table: POSTable;
    order: POSOrder | null;
    categories: POSCategory[];
    menuItems: POSMenuItem[];
    onClose: () => void;
    theme: 'dark' | 'light';
}

export default function BunkerOrderModal({ table, order, categories, menuItems, onClose, theme }: BunkerOrderModalProps) {
    // Separate categories into main and sub
    const mainCategories = categories.filter(c => !c.parentId);
    
    const [selectedParentCategoryId, setSelectedParentCategoryId] = useState<string | undefined>(mainCategories[0]?.id);
    const [selectedSubCategoryId, setSelectedSubCategoryId] = useState<string>("all");
    const [isProcessing, setIsProcessing] = useState(false);
    const [discount, setDiscount] = useState<{ type: 'amount' | 'percent', value: number } | null>(null);
    const [showDiscountModal, setShowDiscountModal] = useState(false);
    const { showAlert } = useAlert();

    const subCategories = categories.filter(c => c.parentId === selectedParentCategoryId);
    
    // Optimistic UI state
    const [optimisticItems, setOptimisticItems] = useState<any[]>([]);
    const lastLocalUpdateRef = React.useRef<number>(0);

    useEffect(() => {
        // Only sync from order if it's been more than 1.5s since our last local update
        if (order && Date.now() - lastLocalUpdateRef.current > 1500) {
            setOptimisticItems(order.items);
        } else if (!order) {
            setOptimisticItems([]);
        }
    }, [order]);

    useEffect(() => {
        // Reset subcategory to "all" when parent category changes
        setSelectedSubCategoryId("all");
    }, [selectedParentCategoryId]);

    const filteredMenu = menuItems.filter(item => {
        if (!selectedParentCategoryId) return false;
        if (selectedSubCategoryId === "all") {
            const subCatIds = categories.filter(c => c.parentId === selectedParentCategoryId).map(c => c.id);
            return item.categoryId === selectedParentCategoryId || subCatIds.includes(item.categoryId);
        }
        return item.categoryId === selectedSubCategoryId;
    });

    const handleAddItem = async (item: POSMenuItem) => {
        lastLocalUpdateRef.current = Date.now();
        const newItem = {
            menuId: item.id,
            name: item.name,
            price: item.price,
            quantity: 1
        };

        setOptimisticItems(prev => {
            const existing = prev.find(i => i.menuId === item.id);
            if (existing) {
                return prev.map(i => i.menuId === item.id ? { ...i, quantity: i.quantity + 1 } : i);
            }
            return [...prev, newItem];
        });

        try {
            if (!order) {
                await createOrder(table, item);
            } else {
                await addOrderItem(order.id, item);
            }
        } catch (error) {
            if (order && Date.now() - lastLocalUpdateRef.current > 3000) {
                setOptimisticItems(order.items);
            }
        }
    };

    const handleUpdateQuantity = async (menuId: string, delta: number) => {
        if (!order) return;
        lastLocalUpdateRef.current = Date.now();
        setOptimisticItems(prev => prev.map(i => 
            i.menuId === menuId ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i
        ));

        try {
            await updateItemQuantity(order.id, menuId, delta);
        } catch (error) {
            if (Date.now() - lastLocalUpdateRef.current > 3000) {
                setOptimisticItems(order.items);
            }
        }
    };

    const handleRemoveItem = async (menuId: string) => {
        if (!order) return;
        lastLocalUpdateRef.current = Date.now();
        setOptimisticItems(prev => prev.filter(i => i.menuId !== menuId));

        try {
            await removeOrderItem(order.id, menuId);
        } catch (error) {
            if (Date.now() - lastLocalUpdateRef.current > 3000) {
                setOptimisticItems(order.items);
            }
        }
    };

    const [memo, setMemo] = useState("");
    const [paymentMethod, setPaymentMethod] = useState<'card' | 'cash'>('card');
    const [showDiscountInput, setShowDiscountInput] = useState(false);
    const [discountInputType, setDiscountInputType] = useState<'percent' | 'amount'>('percent');
    const [discountInputValue, setDiscountInputValue] = useState('');

    useEffect(() => {
        if (order?.memo && !memo) {
            setMemo(order.memo);
        }
    }, [order?.memo]);

    const handleUpdateMemo = async (val: string) => {
        setMemo(val);
        if (order) {
            await updateOrderMemo(order.id, val);
        }
    };

    const handleCancelOrder = () => {
        if (!order) return;
        showAlert({
            title: "주문 취소",
            message: "주문을 취소하고 테이블을 초기화하시겠습니까?",
            type: "warning",
            showCancel: true,
            confirmText: "주문 취소",
            cancelText: "돌아가기",
            onConfirm: async () => {
                setIsProcessing(true);
                try {
                    await cancelOrder(order.id, table.firestoreId!);
                    onClose();
                } catch (error) {
                    showAlert({ title: "오류", message: "주문 취소 중 오류가 발생했습니다.", type: "error" });
                } finally {
                    setIsProcessing(false);
                }
            }
        });
    };

    const handlePayment = async () => {
        if (!order) return;
        
        showAlert({
            title: "결제 확인",
            message: "정말로 결제를 완료하시겠습니까?",
            type: "info",
            showCancel: true,
            confirmText: "결제하기",
            cancelText: "취소",
            onConfirm: async () => {
                setIsProcessing(true);
                try {
                    await completePayment(order.id, table.firestoreId!, memo, paymentMethod, discount || undefined);
                    onClose();
                } catch (error) {
                    console.error(error);
                    showAlert({
                        title: "결제 오류",
                        message: "결제 처리 중 오류가 발생했습니다. 다시 시도해 주세요.",
                        type: "error"
                    });
                } finally {
                    setIsProcessing(false);
                }
            }
        });
    };

    const subtotalAmount = optimisticItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const discountAmount = discount 
        ? (discount.type === 'percent' ? Math.round(subtotalAmount * (discount.value / 100)) : discount.value)
        : 0;
    const totalAmount = Math.max(0, subtotalAmount - discountAmount);

    return (
        <div 
            className="fixed inset-0 z-[100] flex items-center justify-center p-8 backdrop-blur-xl bg-black/60"
            onClick={onClose}
        >
            <div 
                onClick={(e) => e.stopPropagation()}
                className={cn(
                    "w-full max-w-7xl h-[85vh] rounded-[3.5rem] shadow-[0_0_100px_-20px_rgba(0,0,0,0.5)] flex overflow-hidden border transition-all duration-500",
                    theme === 'dark' ? "bg-slate-900 border-white/20" : "bg-white border-slate-300"
                )}
            >
                
                {/* Left: Menu Area */}
                <div className="flex-1 flex flex-col p-12 overflow-hidden">
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex flex-col">
                            <div className="flex items-center gap-2 text-indigo-400 mb-1">
                                <Zap size={14} />
                                <span className={cn(
                                    "text-[12px] font-bold tracking-widest uppercase",
                                    theme === 'dark' ? "text-indigo-400/80" : "text-indigo-600/80"
                                )}>Table Service</span>
                            </div>
                            <h2 className={cn(
                                "text-4xl font-bold tracking-tighter",
                                theme === 'dark' ? "text-white" : "text-slate-900"
                            )}>
                                Table <span className="text-indigo-500">{table.id}</span> Order
                            </h2>
                        </div>
                        <button 
                            onClick={onClose}
                            className={cn(
                                "w-16 h-16 rounded-3xl flex items-center justify-center transition-all active:scale-95 border",
                                theme === 'dark' ? "bg-slate-800 text-slate-400 border-white/5 hover:bg-slate-700 hover:text-white" : "bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100 hover:text-slate-600"
                            )}
                        >
                            <X size={32} />
                        </button>
                    </div>

                    {/* Order Memo - Left Top for Touch Access */}
                    <div className="mb-6 shrink-0">
                        <label className={cn(
                            "text-[10px] font-black uppercase tracking-widest mb-2 block",
                            theme === 'dark' ? "text-white/40" : "text-slate-400"
                        )}>메모 입력</label>
                        <textarea 
                            value={memo}
                            onChange={(e) => handleUpdateMemo(e.target.value)}
                            placeholder="예: 얼음컵 많이, 소스 따로..."
                            rows={1}
                            className={cn(
                                "w-full px-6 py-4 rounded-[1.5rem] text-sm font-bold transition-all focus:outline-none placeholder:text-slate-500 resize-none border",
                                theme === 'dark' ? "bg-slate-800/50 text-white focus:bg-slate-800 border-white/10" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-indigo-200 shadow-sm"
                            )}
                        />
                    </div>

                    {/* Main Categories */}
                    <div className="flex gap-3 overflow-x-auto pb-4 scrollbar-hide no-scrollbar shrink-0">
                        {mainCategories.map(cat => (
                            <button
                                key={cat.id}
                                onClick={() => setSelectedParentCategoryId(cat.id)}
                                className={cn(
                                    "px-8 py-4 rounded-3xl font-bold text-sm tracking-tight transition-all border whitespace-nowrap active:scale-95",
                                    selectedParentCategoryId === cat.id 
                                        ? "bg-indigo-500 text-white border-indigo-400 shadow-xl shadow-indigo-500/20" 
                                        : (theme === 'dark' ? "bg-slate-800 text-slate-400 border-white/5 hover:bg-slate-700" : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100")
                                )}
                            >
                                {cat.name}
                            </button>
                        ))}
                    </div>

                    {/* Sub Categories (Only if available for the parent) */}
                    {subCategories.length > 0 && (
                        <div className="flex gap-2 overflow-x-auto py-4 border-t border-b border-zinc-100/10 mb-6 scrollbar-hide no-scrollbar shrink-0">
                            <button
                                onClick={() => setSelectedSubCategoryId("all")}
                                className={cn(
                                    "px-5 py-2.5 rounded-2xl font-bold text-xs transition-all border whitespace-nowrap active:scale-95",
                                    selectedSubCategoryId === "all"
                                        ? "bg-indigo-500/10 text-indigo-500 border-indigo-500/20"
                                        : (theme === 'dark' ? "text-slate-500 border-white/5 hover:text-slate-300" : "text-slate-400 border-slate-100 hover:text-slate-600")
                                )}
                            >
                                전체
                            </button>
                            {subCategories.map(cat => (
                                <button
                                    key={cat.id}
                                    onClick={() => setSelectedSubCategoryId(cat.id)}
                                    className={cn(
                                        "px-5 py-2.5 rounded-2xl font-bold text-xs transition-all border whitespace-nowrap active:scale-95",
                                        selectedSubCategoryId === cat.id
                                            ? "bg-indigo-500/10 text-indigo-500 border-indigo-500/20"
                                            : (theme === 'dark' ? "text-slate-500 border-white/5 hover:text-slate-300" : "text-slate-400 border-slate-100 hover:text-slate-600")
                                    )}
                                >
                                    {cat.name}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Menu Items */}
                    <div className="flex-1 overflow-y-auto pr-4 mt-4 scrollbar-pos">
                        <div className="grid grid-cols-3 lg:grid-cols-5 gap-4">
                            {filteredMenu.map(item => (
                                <button
                                    key={item.id}
                                    onClick={() => handleAddItem(item)}
                                    disabled={isProcessing}
                                    className={cn(
                                        "group flex flex-col h-36 lg:h-40 rounded-[2rem] border transition-all active:scale-95 text-left disabled:opacity-50 p-4 lg:p-5",
                                        theme === 'dark' 
                                            ? "bg-slate-800/10 border-white/5 hover:bg-indigo-600/10 hover:border-indigo-500/50" 
                                            : "bg-slate-50 border-slate-100 hover:bg-indigo-50 hover:border-indigo-200"
                                    )}
                                >
                                    <div className="flex-1 overflow-hidden">
                                        <h3 className={cn(
                                            "text-sm lg:text-base font-bold tracking-tight mb-1 transition-colors line-clamp-2 min-h-[2.5rem]",
                                            theme === 'dark' ? "text-white group-hover:text-indigo-100" : "text-slate-900 group-hover:text-indigo-700"
                                        )}>
                                            {item.name}
                                        </h3>
                                        <span className={cn(
                                            "text-lg lg:text-xl font-black tracking-tighter tabular-nums leading-none block",
                                            theme === 'dark' ? "text-indigo-400" : "text-indigo-600"
                                        )}>
                                            ₩{item.price.toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-slate-600 group-hover:text-indigo-400 transition-colors">
                                        <span className="text-[9px] font-bold uppercase tracking-widest">Add</span>
                                        <ChevronRight size={12} />
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Right: Cart Area */}
                <div className={cn(
                    "w-[450px] border-l flex flex-col px-10 py-12 transition-colors duration-500",
                    theme === 'dark' ? "bg-slate-950/50 border-white/5" : "bg-slate-50 border-slate-200"
                )}>

                    <div className="flex items-center gap-4 mb-8 shrink-0">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center">
                            <RotateCcw size={20} className="text-indigo-400" />
                        </div>
                        <span className={cn(
                            "text-sm font-bold tracking-widest uppercase opacity-60",
                            theme === 'dark' ? "text-white" : "text-slate-900"
                        )}>Order Summary</span>
                    </div>

                    <div className="flex-1 overflow-y-auto pr-2 scrollbar-pos space-y-4 mb-6">
                        {optimisticItems.length === 0 ? (
                            <div className={cn(
                                "h-full flex flex-col items-center justify-center gap-4 opacity-20",
                                theme === 'dark' ? "text-white" : "text-slate-900"
                            )}>
                                <div className="w-24 h-24 rounded-full border-4 border-dashed border-current flex items-center justify-center">
                                    <Plus size={40} />
                                </div>
                                <span className="font-bold text-sm tracking-widest uppercase">Cart is Empty</span>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {optimisticItems.map((item, idx) => (
                                    <div key={idx} className={cn(
                                        "rounded-3xl p-5 border flex items-center justify-between group transition-all",
                                        theme === 'dark' ? "bg-slate-950/40 border-white/5" : "bg-white border-slate-200 shadow-sm"
                                    )}>
                                        <div 
                                            className="flex flex-col gap-0.5 cursor-pointer hover:opacity-70 transition-opacity flex-1"
                                            onClick={() => {
                                                showAlert({
                                                    title: "수량 변경",
                                                    message: `${item.name}의 수량을 입력하세요:`,
                                                    isPrompt: true,
                                                    defaultValue: item.quantity.toString(),
                                                    onPromptConfirm: (val) => {
                                                        if (val) {
                                                            const num = parseInt(val);
                                                            if (!isNaN(num) && num > 0) {
                                                                const delta = num - item.quantity;
                                                                handleUpdateQuantity(item.menuId, delta);
                                                            }
                                                        }
                                                    }
                                                });
                                            }}
                                        >
                                            <span className={cn(
                                                "font-black tracking-tight leading-tight",
                                                theme === 'dark' ? "text-white" : "text-slate-900"
                                            )}>{item.name}</span>
                                            <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                                                ₩{item.price.toLocaleString()}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <div className={cn(
                                                "flex items-center rounded-xl p-1 gap-1",
                                                theme === 'dark' ? "bg-slate-800" : "bg-slate-100"
                                            )}>
                                                <button 
                                                    onClick={() => handleUpdateQuantity(item.menuId, -1)}
                                                    className={cn(
                                                        "w-7 h-7 rounded-lg flex items-center justify-center transition-all active:scale-90",
                                                        theme === 'dark' ? "hover:bg-slate-700 text-slate-400" : "hover:bg-white text-slate-500 shadow-sm"
                                                    )}
                                                >
                                                    <Minus size={12} />
                                                </button>
                                                <span className={cn(
                                                    "w-7 text-center text-sm font-bold tabular-nums",
                                                    theme === 'dark' ? "text-white" : "text-slate-900"
                                                )}>{item.quantity}</span>
                                                <button 
                                                    onClick={() => handleUpdateQuantity(item.menuId, 1)}
                                                    className={cn(
                                                        "w-7 h-7 rounded-lg flex items-center justify-center transition-all active:scale-90",
                                                        theme === 'dark' ? "hover:bg-slate-700 text-slate-400" : "hover:bg-white text-slate-500 shadow-sm"
                                                    )}
                                                >
                                                    <Plus size={12} />
                                                </button>
                                            </div>
                                            <button 
                                                onClick={() => handleRemoveItem(item.menuId)}
                                                className={cn(
                                                    "w-9 h-9 rounded-xl transition-all flex items-center justify-center active:scale-95 ml-1",
                                                    theme === 'dark' ? "bg-slate-800/50 text-slate-600 hover:bg-rose-500/20 hover:text-rose-500" : "bg-slate-100 text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                                                )}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className={cn(
                        "pt-6 border-t space-y-5 shrink-0",
                        theme === 'dark' ? "border-white/20" : "border-slate-300"
                    )}>
                        {/* Discount row in summary */}
                        {discount && (
                            <div className="flex items-center justify-between px-2 py-2 bg-rose-500/10 rounded-xl border border-rose-500/20">
                                <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest flex items-center gap-2">
                                    <Minus size={12} />
                                    Discount ({discount.type === 'percent' ? `${discount.value}%` : `₩${discount.value.toLocaleString()}`})
                                </span>
                                <button 
                                    onClick={() => setDiscount(null)}
                                    className="text-rose-500 hover:text-rose-600 p-1"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        )}

                        <div className={cn(
                            "flex items-center justify-between gap-3 p-2 rounded-2xl border",
                            theme === 'dark' ? "bg-white/5 border-white/10" : "bg-slate-100 border-slate-200"
                        )}>
                            <button
                                onClick={() => setPaymentMethod('card')}
                                className={cn(
                                    "flex-1 py-3 rounded-xl text-xs font-black tracking-tight transition-all uppercase",
                                    paymentMethod === 'card'
                                        ? "bg-indigo-600 text-white shadow-xl shadow-indigo-500/20"
                                        : (theme === 'dark' ? "text-slate-500 hover:bg-white/5" : "text-slate-400 hover:bg-white")
                                )}
                            >Card</button>
                            <button
                                onClick={() => setPaymentMethod('cash')}
                                className={cn(
                                    "flex-1 py-3 rounded-xl text-xs font-black tracking-tight transition-all uppercase",
                                    paymentMethod === 'cash'
                                        ? "bg-indigo-600 text-white shadow-xl shadow-indigo-500/20"
                                        : (theme === 'dark' ? "text-slate-500 hover:bg-white/5" : "text-slate-400 hover:bg-white")
                                )}
                            >Cash</button>
                            <button
                                onClick={() => {
                                    setDiscountInputValue('');
                                    setDiscountInputType('percent');
                                    setShowDiscountInput(true);
                                }}
                                className={cn(
                                    "flex-1 py-3 rounded-xl text-xs font-black tracking-tight transition-all uppercase border",
                                    discount
                                        ? "bg-rose-500 text-white border-rose-400 shadow-xl shadow-rose-500/20"
                                        : (theme === 'dark' ? "text-slate-500 border-white/10 hover:bg-white/5" : "text-slate-400 border-white hover:bg-slate-200")
                                )}
                            >할인</button>
                        </div>

                        {/* Inline discount input */}
                        {showDiscountInput && (
                            <div className={cn(
                                "rounded-2xl border p-4 space-y-3",
                                theme === 'dark' ? "bg-slate-800 border-white/10" : "bg-white border-slate-200 shadow-md"
                            )}>
                                <p className={cn("text-[11px] font-black uppercase tracking-widest", theme === 'dark' ? "text-white/60" : "text-slate-500")}>할인 설정</p>
                                <div className="flex gap-2">
                                    <button onClick={() => setDiscountInputType('percent')} className={cn("flex-1 py-2 rounded-xl text-xs font-black transition-all", discountInputType === 'percent' ? "bg-rose-500 text-white" : (theme === 'dark' ? "bg-slate-700 text-slate-400" : "bg-slate-100 text-slate-500"))}>% 할인</button>
                                    <button onClick={() => setDiscountInputType('amount')} className={cn("flex-1 py-2 rounded-xl text-xs font-black transition-all", discountInputType === 'amount' ? "bg-rose-500 text-white" : (theme === 'dark' ? "bg-slate-700 text-slate-400" : "bg-slate-100 text-slate-500"))}>금액 할인</button>
                                </div>
                                <div className="relative">
                                    <span className={cn("absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold", theme === 'dark' ? "text-slate-400" : "text-slate-400")}>
                                        {discountInputType === 'percent' ? '%' : '₩'}
                                    </span>
                                    <input
                                        type="number"
                                        value={discountInputValue}
                                        onChange={e => setDiscountInputValue(e.target.value)}
                                        placeholder={discountInputType === 'percent' ? '10' : '5000'}
                                        autoFocus
                                        className={cn("w-full pl-9 pr-4 py-3 rounded-xl text-sm font-bold focus:outline-none border", theme === 'dark' ? "bg-slate-700 border-white/10 text-white" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-rose-300")}
                                    />
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => setShowDiscountInput(false)} className={cn("flex-1 py-2.5 rounded-xl text-xs font-bold", theme === 'dark' ? "bg-slate-700 text-slate-400" : "bg-slate-100 text-slate-500")}>취소</button>
                                    <button
                                        onClick={() => {
                                            const num = parseInt(discountInputValue);
                                            if (!isNaN(num) && num > 0) {
                                                if (discount) {
                                                    // 이미 할인된 금액에서 추가 할인 → 누적 amount로 합산
                                                    const prevDiscAmt = discount.type === 'percent'
                                                        ? Math.round(subtotalAmount * (discount.value / 100))
                                                        : discount.value;
                                                    const afterPrev = subtotalAmount - prevDiscAmt;
                                                    const addAmt = discountInputType === 'percent'
                                                        ? Math.round(afterPrev * (num / 100))
                                                        : num;
                                                    setDiscount({ type: 'amount', value: prevDiscAmt + addAmt });
                                                } else {
                                                    setDiscount({ type: discountInputType, value: num });
                                                }
                                            }
                                            setShowDiscountInput(false);
                                        }}
                                        className="flex-1 py-2.5 rounded-xl text-xs font-black bg-rose-500 text-white hover:bg-rose-400 transition-all"
                                    >적용</button>
                                </div>
                            </div>
                        )}

                        <div className="flex items-center justify-between px-2">
                            <span className="text-[11px] font-bold text-slate-500 tracking-widest uppercase">Total</span>
                            <span className={cn(
                                "font-black tracking-tighter tabular-nums transition-all leading-none",
                                theme === 'dark' ? "text-white" : "text-slate-900",
                                totalAmount >= 10000000 ? "text-2xl" : "text-3xl"
                            )}>
                                ₩{totalAmount.toLocaleString()}
                            </span>
                        </div>

                        <div className="flex gap-3">
                            {order && (
                                <button
                                    onClick={handleCancelOrder}
                                    disabled={isProcessing}
                                    className={cn(
                                        "h-20 px-6 rounded-[2rem] font-bold text-sm tracking-tight flex items-center justify-center gap-3 transition-all active:scale-[0.98] disabled:opacity-50 border",
                                        theme === 'dark' ? "bg-slate-800 text-rose-400 border-rose-500/30 hover:bg-rose-500/10" : "bg-rose-50 text-rose-500 border-rose-200 hover:bg-rose-100"
                                    )}
                                >
                                    <Ban size={20} />
                                    <span>주문취소</span>
                                </button>
                            )}
                            <button
                                onClick={handlePayment}
                                disabled={optimisticItems.length === 0 || isProcessing}
                                className="flex-1 h-20 rounded-[2rem] bg-indigo-500 text-white font-bold text-lg tracking-tight flex items-center justify-center gap-4 shadow-2xl shadow-indigo-500/20 hover:bg-indigo-400 transition-all active:scale-[0.98] disabled:opacity-50 disabled:grayscale disabled:scale-100"
                            >
                                <CreditCard size={24} />
                                <span>결제완료</span>
                            </button>
                        </div>
                    </div>
                </div>

                <style jsx global>{`
                    .scrollbar-hide::-webkit-scrollbar { display: none; }
                    .scrollbar-pos::-webkit-scrollbar { width: 4px; }
                    .scrollbar-pos::-webkit-scrollbar-track { background: transparent; }
                    .scrollbar-pos::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.2); border-radius: 10px; }
                    .scrollbar-pos::-webkit-scrollbar-thumb:hover { background: rgba(99, 102, 241, 0.4); }
                `}</style>
            </div>
        </div>
    );
}
