"use client";
import React, { useState } from 'react';
import { POSCategory, POSMenuItem } from '@/lib/firebase/posService';
import { db } from '@/lib/firebase/config';
import { doc, setDoc, updateDoc, deleteDoc, collection, addDoc } from 'firebase/firestore';
import { Plus, Edit3, Trash2, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAlert } from '@/lib/contexts/AlertContext';
import AdminModal from './AdminModal';

interface Props { categories: POSCategory[]; menuItems: POSMenuItem[]; }

export default function AdminMenu({ categories, menuItems }: Props) {
    const { showAlert } = useAlert();
    const [tab, setTab] = useState<'category' | 'menu'>('category');
    const [selectedMainCat, setSelectedMainCat] = useState<string | null>(null);
    const [selectedSubCat, setSelectedSubCat] = useState<string | null>(null);

    // Modal states
    const [catModal, setCatModal] = useState<{ open: boolean; isEdit: boolean; data?: POSCategory; parentId?: string }>({ open: false, isEdit: false });
    const [menuModal, setMenuModal] = useState<{ open: boolean; isEdit: boolean; data?: POSMenuItem }>({ open: false, isEdit: false });
    const [catName, setCatName] = useState('');
    const [menuName, setMenuName] = useState('');
    const [menuPrice, setMenuPrice] = useState('');
    const [menuCatId, setMenuCatId] = useState('');
    const [menuMainCat, setMenuMainCat] = useState('');

    const mainCategories = categories.filter(c => !c.parentId).sort((a, b) => (a.order || 0) - (b.order || 0));
    const subCategories = categories.filter(c => c.parentId === selectedMainCat);

    // Category CRUD
    const openAddCategory = (parentId?: string) => {
        setCatName('');
        setCatModal({ open: true, isEdit: false, parentId });
    };
    const openEditCategory = (cat: POSCategory) => {
        setCatName(cat.name);
        setCatModal({ open: true, isEdit: true, data: cat });
    };
    const saveCategory = async () => {
        if (!catName.trim()) return;
        if (catModal.isEdit && catModal.data) {
            await updateDoc(doc(db, "pos_bunker_categories", catModal.data.id), { name: catName.trim() });
        } else {
            const id = `cat-${Date.now()}`;
            const payload: any = { id, name: catName.trim(), order: categories.length };
            if (catModal.parentId) payload.parentId = catModal.parentId;
            await setDoc(doc(db, "pos_bunker_categories", id), payload);
        }
        setCatModal({ open: false, isEdit: false });
    };
    const deleteCategory = async (id: string) => {
        showAlert({
            title: "카테고리 삭제",
            message: "정말 삭제하시겠습니까? 삭제된 카테고리에 포함된 메뉴는 미분류로 이동할 수 있습니다.",
            type: "warning",
            showCancel: true,
            confirmText: "삭제",
            cancelText: "취소",
            onConfirm: async () => {
                await deleteDoc(doc(db, "pos_bunker_categories", id));
            }
        });
    };

    // Menu CRUD
    const openAddMenu = () => {
        setMenuName(''); setMenuPrice(''); setMenuMainCat(mainCategories[0]?.id || ''); setMenuCatId('');
        setMenuModal({ open: true, isEdit: false });
    };
    const openEditMenu = (item: POSMenuItem) => {
        setMenuName(item.name); setMenuPrice(item.price.toString()); setMenuCatId(item.categoryId);
        // Find the main cat for this item
        const cat = categories.find(c => c.id === item.categoryId);
        const mainId = cat?.parentId || item.categoryId;
        setMenuMainCat(mainId);
        setMenuModal({ open: true, isEdit: true, data: item });
    };
    const saveMenu = async () => {
        if (!menuName.trim() || !menuPrice || !menuMainCat) return;
        const catId = menuCatId || menuMainCat;
        if (menuModal.isEdit && menuModal.data) {
            await updateDoc(doc(db, "pos_bunker_menu", menuModal.data.id), { name: menuName.trim(), price: parseInt(menuPrice), categoryId: catId });
        } else {
            await addDoc(collection(db, "pos_bunker_menu"), { name: menuName.trim(), price: parseInt(menuPrice), categoryId: catId, active: true, isSoldOut: false });
        }
        setMenuModal({ open: false, isEdit: false });
    };
    const deleteMenu = async (id: string) => {
        showAlert({
            title: "메뉴 삭제",
            message: "정말 삭제하시겠습니까? 삭제된 메뉴는 복구할 수 없습니다.",
            type: "warning",
            showCancel: true,
            confirmText: "삭제",
            cancelText: "취소",
            onConfirm: async () => {
                await deleteDoc(doc(db, "pos_bunker_menu", id));
            }
        });
    };

    // Sub categories for selected main cat in menu modal
    const modalSubCats = categories.filter(c => c.parentId === menuMainCat);

    // Filtered menu items
    const filteredItems = selectedMainCat
        ? (selectedSubCat 
            ? menuItems.filter(item => item.categoryId === selectedSubCat)
            : menuItems.filter(item => item.categoryId === selectedMainCat || categories.find(c => c.id === item.categoryId)?.parentId === selectedMainCat)
          )
        : menuItems;

    return (
        <div className="space-y-6">
            {/* Tab switch */}
            <div className="flex gap-3">
                {[{ key: 'category' as const, label: '카테고리 관리' }, { key: 'menu' as const, label: '메뉴 관리' }].map(t => (
                    <button key={t.key} onClick={() => setTab(t.key)}
                        className={cn("px-6 py-3 rounded-2xl font-bold text-sm transition-all",
                            tab === t.key ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "bg-white text-slate-500 border border-slate-200 hover:border-indigo-300"
                        )}>{t.label}</button>
                ))}
            </div>

            {tab === 'category' ? (
                <div className="grid grid-cols-2 gap-6">
                    {/* 대분류 */}
                    <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-5">
                            <p className="text-sm font-black text-slate-900">대분류</p>
                            <button onClick={() => openAddCategory()} className="flex items-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors">
                                <Plus size={14} /> 추가
                            </button>
                        </div>
                        <div className="space-y-2">
                            {mainCategories.map(cat => (
                                <div key={cat.id} onClick={() => setSelectedMainCat(cat.id)}
                                    className={cn("p-4 rounded-2xl border flex items-center justify-between cursor-pointer transition-all group",
                                        selectedMainCat === cat.id ? "bg-indigo-50 border-indigo-200" : "bg-white border-slate-100 hover:border-slate-300"
                                    )}>
                                    <div className="flex items-center gap-3">
                                        <ChevronRight size={14} className={cn("transition-transform", selectedMainCat === cat.id && "rotate-90 text-indigo-600")} />
                                        <span className="font-extrabold text-slate-900">{cat.name}</span>
                                    </div>
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button onClick={e => { e.stopPropagation(); openEditCategory(cat); }} className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-indigo-50 flex items-center justify-center"><Edit3 size={13} className="text-slate-400" /></button>
                                        <button onClick={e => { e.stopPropagation(); deleteCategory(cat.id); }} className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-rose-50 flex items-center justify-center"><Trash2 size={13} className="text-slate-400" /></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    {/* 중분류 */}
                    <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-5">
                            <p className="text-sm font-black text-slate-900">중분류 {selectedMainCat && `· ${mainCategories.find(c=>c.id===selectedMainCat)?.name}`}</p>
                            {selectedMainCat && (
                                <button onClick={() => openAddCategory(selectedMainCat)} className="flex items-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors">
                                    <Plus size={14} /> 추가
                                </button>
                            )}
                        </div>
                        {!selectedMainCat ? (
                            <div className="py-12 text-center text-slate-300 text-sm font-bold">대분류를 선택하세요</div>
                        ) : subCategories.length === 0 ? (
                            <div className="py-12 text-center text-slate-300 text-sm font-bold">중분류가 없습니다</div>
                        ) : (
                            <div className="space-y-2">
                                {subCategories.map(cat => (
                                    <div key={cat.id} className="p-4 rounded-2xl border border-slate-100 flex items-center justify-between group hover:border-slate-300 transition-all">
                                        <span className="font-extrabold text-slate-900">{cat.name}</span>
                                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button onClick={() => openEditCategory(cat)} className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-indigo-50 flex items-center justify-center"><Edit3 size={13} className="text-slate-400" /></button>
                                            <button onClick={() => deleteCategory(cat.id)} className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-rose-50 flex items-center justify-center"><Trash2 size={13} className="text-slate-400" /></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                /* 메뉴 관리 */
                <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
                    <div className="mb-6">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-4">
                                <p className="text-sm font-black text-slate-900">대분류 필터</p>
                                <div className="flex gap-2">
                                    <button onClick={() => { setSelectedMainCat(null); setSelectedSubCat(null); }} className={cn("px-4 py-2 rounded-xl text-xs font-bold transition-all", !selectedMainCat ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" : "bg-slate-50 text-slate-500 hover:bg-slate-100")}>전체</button>
                                    {mainCategories.map(c => (
                                        <button key={c.id} onClick={() => { setSelectedMainCat(c.id); setSelectedSubCat(null); }} className={cn("px-4 py-2 rounded-xl text-xs font-bold transition-all", selectedMainCat === c.id ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" : "bg-slate-50 text-slate-500 hover:bg-slate-100")}>{c.name}</button>
                                    ))}
                                </div>
                            </div>
                            <button onClick={openAddMenu} className="flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors">
                                <Plus size={14} /> 상품 추가
                            </button>
                        </div>
                        
                        {selectedMainCat && (
                            <div className="flex items-center gap-4 pt-4 border-t border-slate-50 fade-in">
                                <p className="text-[11px] font-black text-slate-400 uppercase tracking-wider">중분류</p>
                                <div className="flex gap-2">
                                    <button onClick={() => setSelectedSubCat(null)} className={cn("px-3 py-1.5 rounded-lg text-xs font-bold transition-all", !selectedSubCat ? "bg-indigo-100 text-indigo-700" : "text-slate-400 hover:bg-slate-50")}>전체</button>
                                    {categories.filter(c => c.parentId === selectedMainCat).map(sc => (
                                        <button key={sc.id} onClick={() => setSelectedSubCat(sc.id)} className={cn("px-3 py-1.5 rounded-lg text-xs font-bold transition-all", selectedSubCat === sc.id ? "bg-indigo-100 text-indigo-700" : "text-slate-400 hover:bg-slate-50")}>{sc.name}</button>
                                    ))}
                                    {categories.filter(c => c.parentId === selectedMainCat).length === 0 && (
                                        <span className="text-xs font-bold text-slate-300">등록된 중분류가 없습니다</span>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="grid grid-cols-3 gap-4 max-h-[55vh] overflow-y-auto pr-2">
                        {filteredItems.map(item => (
                            <div key={item.id} className="p-5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between group hover:border-indigo-200 transition-all">
                                <div>
                                    <p className="font-bold text-slate-900 mb-1">{item.name}</p>
                                    <p className="text-sm font-bold text-indigo-600">₩{item.price.toLocaleString()}</p>
                                    <p className="text-[10px] font-bold text-slate-600 mt-1">{categories.find(c => c.id === item.categoryId)?.name || '미분류'}</p>
                                </div>
                                <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={() => openEditMenu(item)} className="w-8 h-8 rounded-lg bg-white hover:bg-indigo-50 flex items-center justify-center border border-slate-100"><Edit3 size={13} className="text-slate-400" /></button>
                                    <button onClick={() => deleteMenu(item.id)} className="w-8 h-8 rounded-lg bg-white hover:bg-rose-50 flex items-center justify-center border border-slate-100"><Trash2 size={13} className="text-slate-400" /></button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Category Modal */}
            <AdminModal isOpen={catModal.open} onClose={() => setCatModal({ open: false, isEdit: false })} title={catModal.isEdit ? '카테고리 수정' : (catModal.parentId ? '중분류 추가' : '대분류 추가')}>
                <div className="space-y-4">
                    <div>
                        <label className="text-xs font-black text-slate-700 mb-2 block">카테고리명</label>
                        <input value={catName} onChange={e => setCatName(e.target.value)} placeholder="예: 주류, 안주" className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:border-indigo-400" autoFocus />
                    </div>
                    <div className="flex gap-3 justify-end">
                        <button onClick={() => setCatModal({ open: false, isEdit: false })} className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-500 hover:bg-slate-50">취소</button>
                        <button onClick={saveCategory} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700">저장</button>
                    </div>
                </div>
            </AdminModal>

            {/* Menu Modal */}
            <AdminModal isOpen={menuModal.open} onClose={() => setMenuModal({ open: false, isEdit: false })} title={menuModal.isEdit ? '상품 수정' : '상품 추가'}>
                <div className="space-y-4">
                    <div>
                        <label className="text-xs font-black text-slate-700 mb-2 block">상품명</label>
                        <input value={menuName} onChange={e => setMenuName(e.target.value)} placeholder="예: 카스 생맥주" className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:border-indigo-400" autoFocus />
                    </div>
                    <div>
                        <label className="text-xs font-black text-slate-700 mb-2 block">가격 (원)</label>
                        <input type="number" value={menuPrice} onChange={e => setMenuPrice(e.target.value)} placeholder="5000" className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:border-indigo-400" />
                    </div>
                    <div>
                        <label className="text-xs font-black text-slate-700 mb-2 block">대분류</label>
                        <select value={menuMainCat} onChange={e => { setMenuMainCat(e.target.value); setMenuCatId(''); }} className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:border-indigo-400 bg-white">
                            <option value="">선택하세요</option>
                            {mainCategories.map(c => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </div>
                    {menuMainCat && modalSubCats.length > 0 && (
                        <div>
                            <label className="text-xs font-black text-slate-700 mb-2 block">중분류</label>
                            <select value={menuCatId} onChange={e => setMenuCatId(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:border-indigo-400 bg-white">
                                <option value="">전체 (대분류에 직접 등록)</option>
                                {modalSubCats.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                        </div>
                    )}
                    <div className="flex gap-3 justify-end">
                        <button onClick={() => setMenuModal({ open: false, isEdit: false })} className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-500 hover:bg-slate-50">취소</button>
                        <button onClick={saveMenu} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700">저장</button>
                    </div>
                </div>
            </AdminModal>
        </div>
    );
}
