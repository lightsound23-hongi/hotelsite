"use client";

import { useState, useEffect } from "react";
import { useAlert } from "@/lib/contexts/AlertContext";
import {
    Search,
    Plus,
    User,
    Phone,
    Building2,
    Calendar,
    FileText,
    Wrench,
    Package,
    Crown,
    Trash2,
    Edit2,
    Save,
    Loader2
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { db } from "@/lib/firebase/config";
import {
    collection,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    onSnapshot,
    query,
    orderBy,
    serverTimestamp,
    getDocs
} from "firebase/firestore";

type Category = 'CONTRACT' | 'FACILITIES' | 'SUPPLIES' | 'VIPS';

interface Contact {
    id: string;
    category: Category;
    title: string;
    content: string;
    name: string;
    phone: string;
    email: string;
    company: string;
    lastUpdated: string;
    notes: string;
}

const SEED_CONTACTS: Omit<Contact, 'id'>[] = [
    {
        category: "CONTRACT",
        title: "건물 임대차 계약 갱신",
        content: "연간 임대료 협상 및 공용 관리비 정산을 위한 연락처입니다.",
        name: "김철수 팀장",
        phone: "010-1234-5678",
        email: "chulsoo@realty.com",
        company: "그랜드 부동산 중개 (주)",
        lastUpdated: "2024-03-20",
        notes: "10월 갱신 예정. 물가 상승률 연동 조항 확인 필요."
    },
    {
        category: "FACILITIES",
        title: "엘리베이터 정기 점검 및 수리",
        content: "엘리베이터 유지보수 및 긴급 출동 서비스 업체입니다.",
        name: "이영희 과장",
        phone: "010-2233-4455",
        email: "yh.lee@elevate.com",
        company: "세이프리프트 코리아",
        lastUpdated: "2024-03-18",
        notes: "비상시 2시간 이내 출동. 출입 시 신분증 지참 필수."
    },
    {
        category: "SUPPLIES",
        title: "린넨 및 타올 공급사",
        content: "최고급 객실 린넨 공급 및 정기 세탁 서비스 파트너입니다.",
        name: "박미선 대표",
        phone: "010-9988-7766",
        email: "ms.park@linen.com",
        company: "전주린넨서비스",
        lastUpdated: "2024-03-15",
        notes: "매주 화요일 대량 발주. 품질 일관성 모니터링 필요."
    },
    {
        category: "VIPS",
        title: "시청 관광과 담당자",
        content: "관광 홍보 및 행정 업무 협력을 위한 주요 채널입니다.",
        name: "이지훈 사무관",
        phone: "010-5555-4444",
        email: "jh.lee@gov.kr",
        company: "지역 관광국",
        lastUpdated: "2024-03-10",
        notes: "관광 이벤트 및 정부 인증 관련 직접 연락."
    },
    {
        category: "FACILITIES",
        title: "공조 시스템(HVAC) 유지보수",
        content: "중앙 냉난방 및 환기 시스템 점검 업체입니다.",
        name: "최민수 엔지니어",
        phone: "010-4455-6677",
        email: "ms.choi@hvac.com",
        company: "쿨텍 솔루션",
        lastUpdated: "2024-03-22",
        notes: "다음 주 월요일 분기별 필터 교체 예정."
    }
];

const CONTACTS_COLLECTION = "contacts";

export default function ContactsPage() {
    const { showAlert } = useAlert();
    const [contacts, setContacts] = useState<Contact[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [activeTab, setActiveTab] = useState<string>("ALL");

    const [isDetailOpen, setIsDetailOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
    const [editingContact, setEditingContact] = useState<Partial<Contact>>({});

    // Firestore 실시간 구독 + 최초 1회 seed
    useEffect(() => {
        const seedIfEmpty = async () => {
            const snapshot = await getDocs(collection(db, CONTACTS_COLLECTION));
            if (snapshot.empty) {
                for (const contact of SEED_CONTACTS) {
                    await addDoc(collection(db, CONTACTS_COLLECTION), {
                        ...contact,
                        createdAt: serverTimestamp()
                    });
                }
            }
        };

        seedIfEmpty();

        const q = query(collection(db, CONTACTS_COLLECTION), orderBy("createdAt", "desc"));
        const unsub = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(d => ({
                id: d.id,
                ...d.data()
            } as Contact));
            setContacts(data);
            setLoading(false);
        });

        return () => unsub();
    }, []);

    const filteredContacts = contacts.filter(contact => {
        const matchesSearch =
            contact.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            contact.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            contact.company?.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesTab = activeTab === "ALL" || contact.category === activeTab;
        return matchesSearch && matchesTab;
    });

    const categoryLabels: Record<Category, string> = {
        CONTRACT: "계약관리",
        FACILITIES: "시설보수",
        SUPPLIES: "비품공급",
        VIPS: "VIP/대외"
    };

    const categoryIcons = {
        CONTRACT: <FileText className="w-5 h-5 text-blue-600" />,
        FACILITIES: <Wrench className="w-5 h-5 text-orange-600" />,
        SUPPLIES: <Package className="w-5 h-5 text-green-600" />,
        VIPS: <Crown className="w-5 h-5 text-purple-600" />
    };

    const categoryColors = {
        CONTRACT: "bg-blue-100 text-blue-700 border-blue-200",
        FACILITIES: "bg-orange-100 text-orange-700 border-orange-200",
        SUPPLIES: "bg-green-100 text-green-700 border-green-200",
        VIPS: "bg-purple-100 text-purple-700 border-purple-200"
    };

    const handleSave = async () => {
        if (!editingContact.title || !editingContact.name) {
            showAlert({
                message: "제목과 담당자 이름은 필수 입력 사항입니다.",
                type: "warning"
            });
            return;
        }

        setSaving(true);
        const now = new Date().toISOString().split('T')[0];

        try {
            if (editingContact.id) {
                const { id, ...rest } = editingContact;
                await updateDoc(doc(db, CONTACTS_COLLECTION, id), {
                    ...rest,
                    lastUpdated: now
                });
            } else {
                await addDoc(collection(db, CONTACTS_COLLECTION), {
                    ...editingContact,
                    category: editingContact.category || 'CONTRACT',
                    lastUpdated: now,
                    createdAt: serverTimestamp()
                });
            }
            setIsEditOpen(false);
            setEditingContact({});
        } catch {
            showAlert({ message: "저장 중 오류가 발생했습니다.", type: "error" });
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = (id: string) => {
        showAlert({
            title: "연락처 삭제",
            message: "정말로 이 연락처를 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.",
            type: "error",
            showCancel: true,
            confirmText: "삭제하기",
            cancelText: "취소",
            onConfirm: async () => {
                try {
                    await deleteDoc(doc(db, CONTACTS_COLLECTION, id));
                    setIsDetailOpen(false);
                } catch {
                    showAlert({ message: "삭제 중 오류가 발생했습니다.", type: "error" });
                }
            }
        });
    };

    const openEdit = (contact?: Contact) => {
        setEditingContact(contact ? { ...contact } : { category: 'CONTRACT' });
        setIsEditOpen(true);
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase flex items-center gap-3">
                        <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200">
                            <User className="w-6 h-6 text-white" />
                        </div>
                        운영 연락처 디렉토리
                    </h1>
                    <p className="text-sm text-slate-500 font-bold mt-2 ml-15">호텔 운영 핵심 파트너사 및 비상 연락망 통합 관리 시스템</p>
                </div>
                <Button
                    onClick={() => openEdit()}
                    className="bg-slate-900 hover:bg-slate-800 text-white gap-2 h-12 px-6 rounded-2xl shadow-xl transition-all active:scale-95 font-black text-sm"
                >
                    <Plus className="w-5 h-5" /> 신규 연락처 등록
                </Button>
            </div>

            {/* Filter & Search Bar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <Card className="lg:col-span-8 border-none shadow-premium-sm bg-white/60 backdrop-blur-md rounded-[32px] overflow-hidden">
                    <CardContent className="p-2">
                        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                            <TabsList className="bg-transparent h-14 w-full justify-start gap-1 px-2">
                                <TabsTrigger value="ALL" className="rounded-2xl px-6 h-10 font-black text-[11px] uppercase tracking-widest data-[state=active]:bg-white data-[state=active]:shadow-sm">전체</TabsTrigger>
                                {Object.entries(categoryLabels).map(([key, label]) => (
                                    <TabsTrigger key={key} value={key} className="rounded-2xl px-6 h-10 font-black text-[11px] uppercase tracking-widest gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm">
                                        <div className={cn("w-1.5 h-1.5 rounded-full",
                                            key === 'CONTRACT' ? "bg-blue-500" :
                                            key === 'FACILITIES' ? "bg-orange-500" :
                                            key === 'SUPPLIES' ? "bg-green-500" : "bg-purple-500"
                                        )} />
                                        {label}
                                    </TabsTrigger>
                                ))}
                            </TabsList>
                        </Tabs>
                    </CardContent>
                </Card>
                <Card className="lg:col-span-4 border-none shadow-premium-sm bg-white/60 backdrop-blur-md rounded-[32px] overflow-hidden">
                    <CardContent className="p-2 flex items-center h-full">
                        <div className="relative w-full">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
                            <Input
                                placeholder="검색어를 입력하세요..."
                                className="pl-12 h-11 bg-white/50 border-none shadow-none focus:ring-0 rounded-2xl transition-all text-sm font-bold placeholder:text-slate-300"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Contact List */}
            <Card className="border-none shadow-premium-lg overflow-hidden rounded-[32px] bg-white/80 backdrop-blur-md">
                <Table>
                    <TableHeader className="bg-slate-900">
                        <TableRow className="hover:bg-transparent border-none h-14">
                            <TableHead className="w-[120px] font-black text-[10px] uppercase tracking-[0.2em] text-slate-400 pl-8">카테고리</TableHead>
                            <TableHead className="font-black text-[10px] uppercase tracking-[0.2em] text-slate-400">항목 / 상세 내용</TableHead>
                            <TableHead className="font-black text-[10px] uppercase tracking-[0.2em] text-slate-400">업체 및 솔루션</TableHead>
                            <TableHead className="font-black text-[10px] uppercase tracking-[0.2em] text-slate-400">책임자</TableHead>
                            <TableHead className="font-black text-[10px] uppercase tracking-[0.2em] text-slate-400">다이렉트 라인</TableHead>
                            <TableHead className="w-[150px] font-black text-[10px] uppercase tracking-[0.2em] text-slate-400 text-right pr-8">업데이트</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredContacts.map((contact) => (
                            <TableRow
                                key={contact.id}
                                onClick={() => { setSelectedContact(contact); setIsDetailOpen(true); }}
                                className="group cursor-pointer hover:bg-slate-50/80 border-slate-50/50 transition-all h-20"
                            >
                                <TableCell className="pl-8">
                                    <div className={cn("px-3 py-1.5 rounded-full font-black text-[10px] uppercase tracking-tighter text-center w-fit", categoryColors[contact.category])}>
                                        {categoryLabels[contact.category]}
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="font-black text-slate-900 tracking-tight text-base group-hover:text-indigo-600 transition-colors">
                                        {contact.title}
                                    </div>
                                    <div className="text-[11px] text-slate-400 font-bold truncate max-w-[250px] mt-0.5">
                                        {contact.content}
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center border border-slate-200 grow-0 shrink-0">
                                            <Building2 className="w-4 h-4 text-slate-400" />
                                        </div>
                                        <span className="text-sm font-black text-slate-700 truncate max-w-[150px]">
                                            {contact.company}
                                        </span>
                                    </div>
                                </TableCell>
                                <TableCell className="text-sm font-bold text-slate-600">
                                    {contact.name}
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-2 font-black text-indigo-600 tabular-nums text-sm">
                                        <Phone className="w-3.5 h-3.5 text-indigo-300" />
                                        {contact.phone}
                                    </div>
                                </TableCell>
                                <TableCell className="text-right pr-8">
                                    <div className="text-[11px] font-black text-slate-300 tabular-nums">
                                        {contact.lastUpdated}
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>

            {filteredContacts.length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 bg-white/40 backdrop-blur-sm rounded-3xl border border-dashed border-slate-300">
                    <div className="bg-slate-100 p-4 rounded-full mb-4">
                        <Search className="w-8 h-8 text-slate-300" />
                    </div>
                    <p className="text-lg font-bold text-slate-400">검색 결과가 없습니다.</p>
                </div>
            )}

            {/* Detail Dialog */}
            <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
                <DialogContent className="max-w-2xl rounded-2xl border-none shadow-2xl p-0 overflow-hidden bg-slate-50">
                    {selectedContact && (
                        <>
                            <DialogHeader className="p-8 bg-white border-b">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-4">
                                        <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm border", categoryColors[selectedContact.category])}>
                                            {categoryIcons[selectedContact.category]}
                                        </div>
                                        <div>
                                            <Badge variant="outline" className={cn("px-2 py-0.5 font-bold text-[9px] uppercase tracking-widest mb-1.5", categoryColors[selectedContact.category])}>
                                                {categoryLabels[selectedContact.category]} 분류
                                            </Badge>
                                            <DialogTitle className="text-2xl font-black text-slate-900 tracking-tighter">
                                                {selectedContact.title}
                                            </DialogTitle>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => { setIsDetailOpen(false); openEdit(selectedContact); }}
                                            className="h-9 w-9 rounded-full hover:bg-slate-100"
                                        >
                                            <Edit2 size={16} className="text-slate-600" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => handleDelete(selectedContact.id)}
                                            className="h-9 w-9 rounded-full hover:bg-red-50 text-red-600"
                                        >
                                            <Trash2 size={16} />
                                        </Button>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-3 mt-4">
                                    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100 grow-0 shrink-0">
                                            <Building2 className="w-4 h-4 text-slate-400" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">업체명</p>
                                            <p className="text-sm font-black text-slate-800 truncate">{selectedContact.company}</p>
                                        </div>
                                    </div>
                                    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100 grow-0 shrink-0">
                                            <User className="w-4 h-4 text-slate-400" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">담당자</p>
                                            <p className="text-sm font-black text-slate-800 truncate">{selectedContact.name}</p>
                                        </div>
                                    </div>
                                    <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100 shadow-sm flex items-center gap-3 col-span-2">
                                        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center border border-indigo-200 grow-0 shrink-0 shadow-sm">
                                            <Phone className="w-5 h-5 text-indigo-500" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">직통 연락처</p>
                                            <p className="text-lg font-black text-indigo-700 tabular-nums tracking-tighter">{selectedContact.phone}</p>
                                        </div>
                                    </div>
                                    <div className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3 col-span-2">
                                        <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100 grow-0 shrink-0">
                                            <Calendar className="w-4 h-4 text-slate-400" />
                                        </div>
                                        <div className="min-w-0 flex-1 flex items-center justify-between">
                                            <div>
                                                <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">최근 수정일</p>
                                                <p className="text-xs font-bold text-slate-600">{selectedContact.lastUpdated}</p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">이메일</p>
                                                <p className="text-xs font-bold text-slate-600 truncate">{selectedContact.email}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </DialogHeader>
                            <div className="p-8 space-y-6 max-h-[60vh] overflow-y-auto">
                                <section>
                                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-tighter mb-3 flex items-center gap-2">
                                        <FileText className="w-3 h-3" /> 상세 업무 및 범위
                                    </h3>
                                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm leading-relaxed text-slate-600 font-medium">
                                        {selectedContact.content}
                                    </div>
                                </section>
                                <section>
                                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-tighter mb-3 flex items-center gap-2">
                                        <Sparkles className="w-3 h-3 text-amber-500" /> 내부 관리 메모
                                    </h3>
                                    <div className="bg-amber-50/50 p-5 rounded-2xl border border-amber-100 shadow-sm leading-relaxed text-slate-700 italic font-medium">
                                        "{selectedContact.notes}"
                                    </div>
                                </section>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            {/* Add / Edit Dialog */}
            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent className="max-w-xl rounded-2xl border-none shadow-2xl p-0 overflow-hidden bg-white">
                    <DialogHeader className="p-6 bg-slate-50 border-b">
                        <DialogTitle className="text-xl font-black text-slate-900 tracking-tighter">
                            {editingContact.id ? "연락처 수정" : "새 연락처 등록"}
                        </DialogTitle>
                        <DialogDescription>운영 관리에 필요한 정보를 입력해 주세요.</DialogDescription>
                    </DialogHeader>
                    <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-xs font-black text-slate-400 uppercase">카테고리</label>
                                <select
                                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm font-medium focus:ring-2 focus:ring-indigo-500"
                                    value={editingContact.category}
                                    onChange={(e) => setEditingContact({ ...editingContact, category: e.target.value as Category })}
                                >
                                    <option value="CONTRACT">계약관리</option>
                                    <option value="FACILITIES">시설보수</option>
                                    <option value="SUPPLIES">비품공급</option>
                                    <option value="VIPS">VIP/대외</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-slate-400 uppercase">업체명</label>
                                <Input
                                    className="h-10 rounded-lg"
                                    value={editingContact.company || ""}
                                    onChange={(e) => setEditingContact({ ...editingContact, company: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-black text-slate-400 uppercase">제목 (업무 명칭)</label>
                            <Input
                                className="h-10 rounded-lg"
                                placeholder="예: 객실 린넨 세탁 서비스 계약"
                                value={editingContact.title || ""}
                                onChange={(e) => setEditingContact({ ...editingContact, title: e.target.value })}
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-xs font-black text-slate-400 uppercase">담당자 이름</label>
                                <Input
                                    className="h-10 rounded-lg"
                                    value={editingContact.name || ""}
                                    onChange={(e) => setEditingContact({ ...editingContact, name: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-black text-slate-400 uppercase">전화번호</label>
                                <Input
                                    className="h-10 rounded-lg"
                                    placeholder="010-0000-0000"
                                    value={editingContact.phone || ""}
                                    onChange={(e) => setEditingContact({ ...editingContact, phone: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-black text-slate-400 uppercase">이메일</label>
                            <Input
                                className="h-10 rounded-lg"
                                value={editingContact.email || ""}
                                onChange={(e) => setEditingContact({ ...editingContact, email: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-black text-slate-400 uppercase">상세 범위 및 설명</label>
                            <textarea
                                className="w-full h-24 p-3 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500"
                                value={editingContact.content || ""}
                                onChange={(e) => setEditingContact({ ...editingContact, content: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-black text-slate-400 uppercase text-amber-600">내부 전달사항 (메모)</label>
                            <textarea
                                className="w-full h-20 p-3 rounded-lg border border-amber-100 bg-amber-50/30 text-sm focus:ring-2 focus:ring-amber-500"
                                value={editingContact.notes || ""}
                                onChange={(e) => setEditingContact({ ...editingContact, notes: e.target.value })}
                            />
                        </div>
                    </div>
                    <DialogFooter className="p-6 bg-slate-50 gap-2">
                        <Button variant="ghost" onClick={() => setIsEditOpen(false)} className="rounded-xl font-bold">취소</Button>
                        <Button
                            onClick={handleSave}
                            disabled={saving}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-8 font-bold shadow-lg shadow-indigo-100 gap-2"
                        >
                            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                            연락처 저장
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

const Sparkles = ({ className }: { className?: string }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
    >
        <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
        <path d="M5 3v4" />
        <path d="M19 17v4" />
        <path d="M3 5h4" />
        <path d="M17 19h4" />
    </svg>
);
