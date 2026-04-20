"use client";
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { POSTable } from '@/lib/firebase/posService';
import { db } from '@/lib/firebase/config';
import { doc, updateDoc, addDoc, deleteDoc, collection, setDoc, onSnapshot } from 'firebase/firestore';
import { Plus, Trash2, Edit3, LayoutGrid, Minus, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import AdminModal from './AdminModal';
import { useAlert } from '@/lib/contexts/AlertContext';

interface Props { tables: POSTable[]; }

export default function AdminLayout({ tables }: Props) {
    const [localTables, setLocalTables] = useState<POSTable[]>([]);
    const [cardSize, setCardSize] = useState(80);
    const [isLoaded, setIsLoaded] = useState(false);
    const [applied, setApplied] = useState(false);
    const { showAlert } = useAlert();

    // Modals
    const [renameModal, setRenameModal] = useState<{ open: boolean; table?: POSTable }>({ open: false });
    const [addModal, setAddModal] = useState(false);
    const [newTableName, setNewTableName] = useState('');
    const [editName, setEditName] = useState('');

    // Sort tables by numeric ID
    const sortedTables = [...tables]
        .sort((a, b) => {
            const idA = parseInt(a.id.replace(/[^0-9]/g, '')) || 0;
            const idB = parseInt(b.id.replace(/[^0-9]/g, '')) || 0;
            return idA - idB;
        });

    // Auto reflow - fits 1200x800 logical coordinate space with 40px grid snapping
    const reflowTables = useCallback((tbls: POSTable[], size: number) => {
        const spaceW = 1200;
        const spaceH = 800;
        const gridStep = 40; 
        const gap = 40; 
        
        // Define exact card dimensions based on grid steps
        const cardW = Math.ceil((size + 64) / gridStep) * gridStep;
        const cardH = Math.ceil((size + 104) / gridStep) * gridStep;
        
        // FORCE 5 columns for Bunker layout consistency if table count allows
        const cols = tbls.length <= 15 ? 5 : Math.max(1, Math.floor((spaceW - 120) / (cardW + gap)));
        const rows = Math.ceil(tbls.length / cols);
        
        // Calculate total grid size to center it
        const gridW = Math.min(tbls.length, cols) * cardW + (Math.min(tbls.length, cols) - 1) * gap;
        const gridH = rows * cardH + (rows - 1) * gap;
        
        // Precise centering snapped to gridStep
        const startX = Math.floor((spaceW - gridW) / 2 / gridStep) * gridStep;
        const startY = Math.floor((spaceH - gridH) / 2 / gridStep) * gridStep;

        return tbls.map((t, i) => ({
            ...t,
            x: startX + (i % cols) * (cardW + gap),
            y: startY + Math.floor(i / cols) * (cardH + gap),
        }));
    }, []);

    // Initial load and sync on tables/cardSize changes
    useEffect(() => {
        const unsub = onSnapshot(doc(db, "pos_bunker_config", "layout"), snap => {
            if (snap.exists()) {
                const data = snap.data();
                if (data.cardSize) setCardSize(data.cardSize);
            }
            setIsLoaded(true);
        });
        return () => unsub();
    }, []);

    useEffect(() => {
        setLocalTables(reflowTables(sortedTables, cardSize));
    }, [tables, cardSize, reflowTables]);

    // Card size change with boundary check (strictly enforce 1200x800 limits)
    const handleCardSizeChange = (delta: number) => {
        const nextSize = cardSize + delta;
        if (nextSize < 50 || nextSize > 300) return;

        const spaceW = 1200;
        const spaceH = 800;
        const gap = 20;
        const cardW = nextSize + 60;
        const cardH = nextSize + 100;

        if (delta > 0) {
            const cols = Math.max(1, Math.floor((spaceW - 40) / (cardW + gap)));
            const rows = Math.ceil(sortedTables.length / cols);
            const gridH = rows * cardH + (rows - 1) * gap;

            // Block if the grid overflows either dimension
            if (cardW > spaceW - 40 || gridH > spaceH - 40) {
                return;
            }
        }

        setCardSize(nextSize);
    };

    // Table CRUD
    const handleAddTable = async () => {
        if (!newTableName.trim()) return;

        // Find the highest numeric ID
        const maxId = sortedTables.reduce((max, t) => {
            const num = parseInt(t.id.replace(/[^0-9]/g, '')) || 0;
            return Math.max(max, num);
        }, 0);
        const nextId = (maxId + 1).toString();

        try {
            // First add the document
            const docRef = await addDoc(collection(db, "pos_bunker_tables"), {
                id: nextId, 
                name: newTableName.trim(),
                x: 0, 
                y: 0, 
                width: 1, 
                height: 1,
                orderId: null
            });

            // The useEffect will catch the new table and reflow localTables.
            // But we want to persist the reflowed coordinates to Firestore immediately.
            // We'll wait a brief moment for the prop to sync or just calculate here.
            
            const nextTables = [...sortedTables, { id: nextId, name: newTableName.trim(), x: 0, y: 0, firestoreId: docRef.id } as POSTable];
            const reflowed = reflowTables(nextTables, cardSize);
            
            for (const t of reflowed) {
                if (t.firestoreId) {
                    await updateDoc(doc(db, "pos_bunker_tables", t.firestoreId), { x: t.x, y: t.y });
                }
            }

            setAddModal(false); 
            setNewTableName('');
        } catch (error) {
            console.error(error);
            showAlert({
                title: "오류",
                message: "테이블 추가 중 오류가 발생했습니다.",
                type: "error"
            });
        }
    };

    const handleResetLayout = async () => {
        showAlert({
            title: "레이아웃 초기화",
            message: "모든 테이블을 그리드에 맞춰 강제로 재정렬하시겠습니까? 현재 수동으로 조정한 위치가 초기화됩니다.",
            type: "warning",
            showCancel: true,
            confirmText: "재정렬 실행",
            cancelText: "취소",
            onConfirm: async () => {
                const reflowed = reflowTables(sortedTables, cardSize);
                try {
                    for (const t of reflowed) {
                        if (t.firestoreId) {
                            await updateDoc(doc(db, "pos_bunker_tables", t.firestoreId), { x: t.x, y: t.y });
                        }
                    }
                    showAlert({
                        title: "정렬 완료",
                        message: "자동 정렬이 성공적으로 적용되었습니다.",
                        type: "success"
                    });
                } catch (error) {
                    console.error(error);
                    showAlert({
                        title: "오류",
                        message: "정렬 적용 중 오류가 발생했습니다.",
                        type: "error"
                    });
                }
            }
        });
    };
    const handleRename = async () => {
        if (!editName.trim() || !renameModal.table?.firestoreId) return;
        await updateDoc(doc(db, "pos_bunker_tables", renameModal.table.firestoreId), { name: editName.trim() });
        setRenameModal({ open: false });
    };
    const handleDelete = async (t: POSTable) => {
        showAlert({
            title: "테이블 삭제",
            message: `"${t.name}" 테이블을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.`,
            type: "error",
            showCancel: true,
            confirmText: "삭제",
            cancelText: "취소",
            onConfirm: async () => {
                if (!t.firestoreId) return;
                try {
                    await deleteDoc(doc(db, "pos_bunker_tables", t.firestoreId));
                    
                    // After deletion, reflow remaining tables
                    const remainingTables = sortedTables.filter(table => table.firestoreId !== t.firestoreId);
                    const reflowed = reflowTables(remainingTables, cardSize);
                    
                    for (const rt of reflowed) {
                        if (rt.firestoreId) {
                            await updateDoc(doc(db, "pos_bunker_tables", rt.firestoreId), { x: rt.x, y: rt.y });
                        }
                    }
                } catch (error) {
                    console.error(error);
                    showAlert({
                        title: "오류",
                        message: "테이블 삭제 중 오류가 발생했습니다.",
                        type: "error"
                    });
                }
            }
        });
    };

    // Apply to POS with confirmation
    const handleApply = async () => {
        showAlert({
            title: "배치 적용",
            message: "현재 테이블 배치를 POS 화면에 적용하시겠습니까?",
            type: "info",
            showCancel: true,
            confirmText: "적용하기",
            cancelText: "취소",
            onConfirm: async () => {
                try {
                    for (const t of localTables) {
                        if (t.firestoreId) await updateDoc(doc(db, "pos_bunker_tables", t.firestoreId), { x: t.x, y: t.y });
                    }
                    await setDoc(doc(db, "pos_bunker_config", "layout"), { cardSize: 80, updatedAt: new Date() }, { merge: true });
                    setApplied(true); setTimeout(() => setApplied(false), 2000);
                } catch (error) {
                    console.error(error);
                    showAlert({
                        title: "오류",
                        message: "적용 중 오류가 발생했습니다.",
                        type: "error"
                    });
                }
            }
        });
    };

    return (
        <div className="space-y-4">
            {/* Simple Toolbar */}
            <div className="flex items-center justify-between bg-white px-6 py-4 rounded-[2rem] border border-slate-100 shadow-sm">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-indigo-50 flex items-center justify-center">
                            <LayoutGrid size={16} className="text-indigo-600" />
                        </div>
                        <span className="text-sm font-black text-slate-900 tracking-tight">자동 배치 모드</span>
                    </div>
                    <button onClick={() => setAddModal(true)} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-black transition-colors flex items-center gap-2">
                        <Plus size={14} /> 테이블 추가
                    </button>
                    <button onClick={handleResetLayout} className="px-4 py-2 rounded-xl bg-indigo-50 text-indigo-600 text-xs font-bold hover:bg-indigo-100 transition-colors flex items-center gap-2 border border-indigo-100">
                        <LayoutGrid size={14} /> 자동 정렬 적용
                    </button>
                </div>
                
                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-3">
                        <span className="text-xs font-black text-slate-400 uppercase tracking-widest">Table Size</span>
                        <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                            <button onClick={() => handleCardSizeChange(-10)} className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 flex items-center justify-center shadow-sm transition-transform active:scale-95">
                                <Minus size={14} className="text-slate-600" />
                            </button>
                            <span className="w-10 text-center text-xs font-black text-slate-900">{cardSize}</span>
                            <button onClick={() => handleCardSizeChange(10)} className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 flex items-center justify-center shadow-sm transition-transform active:scale-95">
                                <Plus size={14} className="text-slate-600" />
                            </button>
                        </div>
                    </div>
                    
                    <button onClick={handleApply} className={cn(
                        "px-6 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shadow-lg",
                        applied ? "bg-emerald-500 text-white shadow-emerald-200" : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-100"
                    )}>
                        {applied ? <><Check size={14} /> 배치 완료!</> : <>현재 배치 적용하기</>}
                    </button>
                </div>
            </div>

            {/* Canvas — Premium White Grid Theme */}
            <div className="bg-slate-50 rounded-[3rem] relative overflow-hidden border border-slate-200 shadow-inner flex items-center justify-center min-h-[600px] h-[70vh]">
                {/* Visual accents */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(99,102,241,0.03)_0%,_transparent_75%)]" />
                <div className="absolute inset-0" style={{ 
                    backgroundImage: 'linear-gradient(rgba(0,0,0,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.05) 1px, transparent 1px)', 
                    backgroundSize: '40px 40px' 
                }} />
                
                <div 
                    className="relative transition-transform duration-700 ease-in-out shrink-0"
                    style={{
                        width: '1200px',
                        height: '800px',
                        // Unified scale with BunkerTableMap
                        transform: localTables.length > 15 ? 'scale(0.75)' : localTables.length > 10 ? 'scale(0.9)' : 'scale(1)',
                        transformOrigin: 'center center'
                    }}
                >
                    {localTables.map(t => {
                        const gridStep = 40;
                        const cardW = Math.ceil((cardSize + 64) / gridStep) * gridStep;
                        const cardH = Math.ceil((cardSize + 104) / gridStep) * gridStep;

                        return (
                            <div key={t.firestoreId || t.id}
                                style={{ 
                                    position: 'absolute', 
                                    left: t.x, 
                                    top: t.y, 
                                    width: cardW, 
                                    height: cardH,
                                    transition: isLoaded ? 'all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)' : 'none',
                                    opacity: isLoaded ? 1 : 0
                                }}
                                className="rounded-[2.5rem] border border-slate-200 bg-white group select-none flex flex-col items-center justify-between p-6 shadow-xl hover:border-indigo-200 transition-colors"
                            >
                                <div className="w-full flex justify-between items-start">
                                    <span className="text-[14px] font-black text-indigo-600 tracking-tighter">T{t.id}</span>
                                    <div className="flex gap-2 translate-x-1 -translate-y-1 opacity-0 group-hover:opacity-100 transition-all">
                                        <button onClick={() => { setEditName(t.name); setRenameModal({ open: true, table: t }); }} className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-slate-900 transition-colors">
                                            <Edit3 size={12} />
                                        </button>
                                        <button onClick={() => handleDelete(t)} className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-slate-400 hover:text-rose-600 transition-colors">
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                </div>
                                
                                <div className="flex flex-col items-center gap-4">
                                    <div className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-300 group-hover:text-indigo-600 transition-colors shadow-inner border border-slate-100">
                                        <LayoutGrid size={28} />
                                    </div>
                                    <span className="text-base font-black text-slate-900 text-center tracking-tight">{t.name}</span>
                                </div>

                                <div className="w-full flex justify-center">
                                    <div className="w-10 h-1.5 rounded-full bg-slate-800 group-hover:bg-indigo-500/40 transition-colors" />
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Modals */}
            <AdminModal isOpen={addModal} onClose={() => setAddModal(false)} title="새 테이블 추가">
                <div className="space-y-4 pt-2">
                    <input value={newTableName} onChange={e => setNewTableName(e.target.value)} placeholder="테이블 이름을 입력하세요 (예: 1번)" className="w-full px-5 py-4 rounded-2xl border border-slate-200 text-sm font-bold focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50" autoFocus />
                    <div className="flex gap-3 justify-end">
                        <button onClick={() => setAddModal(false)} className="px-6 py-3 rounded-2xl text-sm font-bold text-slate-400 hover:bg-slate-50 transition-colors">취소</button>
                        <button onClick={handleAddTable} className="px-8 py-3 rounded-2xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100">테이블 추가</button>
                    </div>
                </div>
            </AdminModal>

            <AdminModal isOpen={renameModal.open} onClose={() => setRenameModal({ open: false })} title="이름 수정">
                <div className="space-y-4 pt-2">
                    <input value={editName} onChange={e => setEditName(e.target.value)} className="w-full px-5 py-4 rounded-2xl border border-slate-200 text-sm font-bold focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50" autoFocus />
                    <div className="flex gap-3 justify-end">
                        <button onClick={() => setRenameModal({ open: false })} className="px-6 py-3 rounded-2xl text-sm font-bold text-slate-400 hover:bg-slate-50 transition-colors">취소</button>
                        <button onClick={handleRename} className="px-8 py-3 rounded-2xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100">변경 완료</button>
                    </div>
                </div>
            </AdminModal>
        </div>
    );
}
