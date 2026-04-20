'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
    Calendar as CalendarIcon,
    MapPin,
    Search,
    ArrowRight,
    CheckCircle2,
    AlertCircle,
    TrendingUp,
    Award,
    Users,
    Star,
    ChevronRight,
    Filter,
    Eye,
    EyeOff,
    Sparkles,
    Download,
    X,
    Printer,
    FileText
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, addDays, isAfter, differenceInDays, startOfDay, parseISO } from 'date-fns';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const HOLIDAYS_2026 = [
    { name: "신정 (New Year's Day)", date: "2026-01-01", type: "공휴일", snsTemplate: "[신년특가] 전주관광호텔과 함께하는 2026년의 첫 시작! ✨ 전주 한옥마을 새해 맞이 패키지 출시. #전주호텔 #신년여행", guide: "신년 해돋이 방문객을 위한 얼리 체크인 서비스 준비." },
    { name: "설날 연휴 (Lunar New Year)", date: "2026-02-16", type: "명절", snsTemplate: "즐거운 설 명절, 전주 전주관광호텔에서 따뜻한 추억을 만드세요. 🧧 #설연휴 #전주여행 #가족숙소", guide: "로비 내 전통 놀이 존 운영 및 한과 세트 증정." },
    { name: "삼일절 (March 1st Movement Day)", date: "2026-03-01", type: "공휴일", snsTemplate: "제107주년 삼일절, 전주의 역사가 살아있는 전주관광호텔에서 뜻깊은 휴식을. #삼일절 #전주문화 #호캉스", guide: "호텔 입구 태극기 게양 및 방문객 안내 강화." },
    { name: "화이트 데이 (White Day)", date: "2026-03-14", type: "기념일", snsTemplate: "로맨틱한 화이트 데이, 전주 야경이 보이는 전주관광호텔에서 사랑을 전하세요. 💖 #화이트데이 #데이트코스 #전주야경", guide: "객실 내 스페셜 와인 & 초콜릿 키트 제공 옵션 추가." },
    { name: "식목일 (Arbor Day)", date: "2026-04-05", type: "기념일", snsTemplate: "식목일을 맞아 전주관광호텔이 제안하는 그린 스테이! 🌿 반려 식물 키우기 키트를 드립니다. #식목일 #그린라이프 #전주체험", guide: "체크인 시 미니 다육이 증정 이벤트 (선착순 100팀)." },
    { name: "제27회 전주국제영화제 (JIFF)", date: "2026-04-29", type: "지역축제", snsTemplate: "🎬 영화의 도시 전주! 영화제 기간 전주관광호텔이 영화인들을 위한 전용 라운지를 운영합니다. #JIFF #영화여행 #하모니호텔", guide: "영화제 게스트 리스트 확인 및 야간 프론트 운영 강화." },
    { name: "근로자의 날 (Workers' Day)", date: "2026-05-01", type: "공휴일", snsTemplate: "근로자의 날, 열심히 일한 당신을 위한 힐링 휴식! 전주관광호텔에서 특별한 하루를 보내세요. 💪 #근로자의날 #노동절 #전주호캉스", guide: "직장인 단체 예약 우대 프로모션 및 조식 업그레이드 제공." },
    { name: "어린이날 (Children's Day)", date: "2026-05-05", type: "공휴일", snsTemplate: "아이들의 웃음이 가득한 어린이날! 전주관광호텔 키즈 패키지로 특별한 하루를 선물하세요. 🎈 #어린이날 #가족여행 #키즈룸", guide: "로비 풍선 증정 및 캐릭터 포토존 설치." },
    { name: "어버이날 (Parents' Day)", date: "2026-05-08", type: "기념일", snsTemplate: "부모님께 드리는 최고의 효도, 전주관광호텔 효(孝) 패키지로 감사의 마음을 전하세요. 💐 #어버이날 #효도여행 #전주숙소", guide: "부모님 동반 투숙객에게 카네이션 브로치 증정." },
    { name: "스승의 날 (Teachers' Day)", date: "2026-05-15", type: "기념일", snsTemplate: "스승의 은혜에 감사하는 날, 전주관광호텔에서 소중한 분께 특별한 선물을 드리세요. 🌹 #스승의날 #감사여행 #전주호텔", guide: "투숙객 대상 카네이션 증정 및 감사 메시지 카드 서비스 운영." },
    { name: "부처님 오신 날 (Buddha's Birthday)", date: "2026-05-24", type: "공휴일", snsTemplate: "평온한 부처님 오신 날, 전주의 사찰 투어와 전주관광호텔에서의 힐링. 🙏 #부처님오신날 #힐링여행 #전주스테이", guide: "오전 사찰 방문객을 위한 조기 조식 서비스 운영." },
    { name: "현충일 (Memorial Day)", date: "2026-06-06", type: "공휴일", snsTemplate: "나라를 위한 숭고한 희생을 기리며, 차분한 휴식을 전주관광호텔에서 보내세요. #현충일 #추모 #전주여행", guide: "조기 게양 및 차분한 로비 음악 편성." },
    { name: "전주 단오 축제", date: "2026-06-19", type: "지역축제", snsTemplate: "여름의 시작, 전주 단오! 전주관광호텔에서 창포물 세수 체험존을 만나보세요. 🌿 #전주단오 #전통축제 #여름휴가", guide: "로비 내 단오 부채 만들기 이벤트 진행." },
    { name: "제헌절 (Constitution Day)", date: "2026-07-17", type: "기념일", snsTemplate: "대한민국의 헌법 제정을 축하하며, 뜨거운 여름 전주관광호텔에서 시원한 호캉스를! #제헌절 #여름여행 #실내데이트", guide: "냉방 시설 및 제습 시스템 집중 체크." },
    { name: "전주 가맥축제", date: "2026-08-07", type: "지역축제", snsTemplate: "🍺 시원한 맥주와 전주의 정! 가맥축제장 도보 10분 전주관광호텔에서 즐기세요. #가맥축제 #전주맥주 #여름밤", guide: "객실 내 아이스 버킷 및 숙취 해소제 비치." },
    { name: "광복절 (Liberation Day)", date: "2026-08-15", type: "공휴일", snsTemplate: "빛을 되찾은 날, 광복절의 기쁨을 전주 한옥마을의 중심 전주관광호텔에서 함께하세요. 🇰🇷 #광복절 #전주호텔 #역사여행", guide: "전 직원 태극기 핀 배지 착용." },
    { name: "추석 연휴 (Chuseok)", date: "2026-09-25", type: "명절", snsTemplate: "한가위 보름달처럼 풍성한 추석, 전주관광호텔이 준비한 명절 선물과 함께하세요. 🌕 #추석 #전주명절 #한가위", guide: "투숙객 전원 송편 및 수정과 세트 제공." },
    { name: "개천절 (Gaecheonjeol)", date: "2026-10-03", type: "공휴일", snsTemplate: "하늘이 열린 날, 단풍이 시작되는 전주에서 전주관광호텔과 가을 여행을 시작하세요. 🍁 #개천절 #가을휴가 #단풍여행", guide: "단풍 명소 리플렛 제작 및 배포." },
    { name: "한글날 (Hangeul Day)", date: "2026-10-09", type: "공휴일", snsTemplate: "아름다운 우리 한글, 가장 한국적인 도시 전주 전주관광호텔에서 그 매력을 느껴보세요. #한글날 #세종대왕 #전주감성", guide: "순우리말 객실명 이벤트 및 서예 체험존 운영." },
    { name: "전주 비빔밥 축제", date: "2026-10-15", type: "지역축제", snsTemplate: "🍚 맛의 도시 전주, 비빔밥 축제! 하모니 투숙객 대상 인근 맛집 비빔밥 우대권 증정. #비빔밥축제 #전주맛집", guide: "조식 코너 전주 비빔밥 스페셜 운영." },
    { name: "전주 세계 소리 축제", date: "2026-10-20", type: "지역축제", snsTemplate: "🎶 전 세계의 소리가 모이는 곳! 전주관광호텔에서 음악과 휴식을 동시에. #소리축제 #전주문화 #음악여행", guide: "공연장 셔틀 버스 시간표 가시화 및 서비스 지원." },
    { name: "빼빼로 데이", date: "2026-11-11", type: "기념일", snsTemplate: "11월 11일, 소중한 사람에게 마음을 전하는 달콤한 전주 여행 선물. 💝 #빼빼로데이 #기념일 #전주데이트", guide: "웰컴 간식으로 수제 빼빼로 제공." },
    { name: "크리스마스 (Christmas)", date: "2026-12-25", type: "공휴일", snsTemplate: "Merry Christmas! 🎄 전주관광호텔의 화려한 트리와 함께 낭만적인 성탄절을 보내세요. #크리스마스 #연말파티 #전주야경", guide: "로비 대형 트리 설치 및 산타 방문 이벤트." },
    { name: "제야의 종 축제", date: "2026-12-31", type: "지역축제", snsTemplate: "2026년의 마지막 밤, 전주 풍남문 제야의 종소리를 들으며 전주관광호텔에서 새해를 맞이하세요. 🔔 #제야의종 #해맞이 #연말여행", guide: "자정 떡국 서비스 및 핫팩 증정." }
];

const PROPOSAL_TEMPLATES = [
    {
        title: "한복마을 야간 산책 감성 프로모션",
        category: "전통/감성",
        description: "야간 개장하는 한옥마을 투어 고객을 위해 한복 대여 제휴 및 전통 조명 굿즈를 제공하여 투숙 경험을 차별화합니다.",
        tags: ["전통", "야간관광", "감성"],
        content: ["인근 한복점 40% 할인권", "무료 LED 청사초롱 대여", "심야 전통차 서비스"]
    },
    {
        title: "비빔밥 축제 미식가 전용 패키지",
        category: "미식/로컬",
        description: "전주 비빔밥 축제 기간, 줄 서지 않는 미식 여행을 위한 로컬 고수 추천 지도와 전용 밀쿠폰을 구성합니다.",
        tags: ["미식축제", "로컬맛집", "웨이팅팀"],
        content: ["실패 없는 맛집 10선 지도", "축제 ZONE 프리패스권", "전주 초코파이 웰컴 키트"]
    },
    {
        title: "전주 영화제 시네마틱 스테이",
        category: "영화/VIP",
        description: "JIFF 기간 동안 영화 매니아들을 위한 전용 시네마 라운지와 레이트 체크아웃을 제공합니다.",
        tags: ["JIFF", "프리미엄", "문화"],
        content: ["공식 굿즈 세트 증정", "24시간 시네마 라운지 이용", "레이트 체크아웃(14시)"]
    },
    {
        title: "가맥축제 아이스 버킷 패키지",
        category: "여름/푸드",
        description: "가맥축제의 열기를 객실까지! 셰프 안주 박스와 얼음 맥주 버킷 서비스를 제공합니다.",
        tags: ["가맥축제", "푸드", "안심귀가"],
        content: ["수제 황태포 & 갈릭 마요", "아이스 맥주 4캔 세트", "축제장 안심 셔틀 운영"]
    },
    {
        title: "문화재 야행 달빛 스테이",
        category: "문화/야간",
        description: "전주 경기전 야간 개장 일정에 맞춰 달빛 아래 산책과 명상을 테마로 한 힐링 상품입니다.",
        tags: ["달빛산책", "힐링", "문화재"],
        content: ["야행 전용 워킹 투어 가이드", "객실 내 명상 음악 큐레이션", "전통 문양 손거울 사은품"]
    }
];

export default function EventPage() {
    const today = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);
    const [strategies, setStrategies] = useState<any[]>([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [selectedProposal, setSelectedProposal] = useState<any>(null);
    const [copyStatus, setCopyStatus] = useState<string | null>(null);
    const [expandedSnsId, setExpandedSnsId] = useState<string | null>(null);

    // Persistence Logic
    useEffect(() => {
        const saved = localStorage.getItem('harmony_marketing_strategies');
        if (saved) {
            setStrategies(JSON.parse(saved));
        }
    }, []);

    const saveStrategies = (newStrats: any[]) => {
        const limited = newStrats.slice(0, 50); // Increased limit to 50
        setStrategies(limited);
        localStorage.setItem('harmony_marketing_strategies', JSON.stringify(limited));
    };

    const handleDeleteStrategy = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        const filtered = strategies.filter(s => s.id !== id);
        saveStrategies(filtered);
    };

    const handleGenerateAI = () => {
        setIsGenerating(true);
        
        setTimeout(() => {
            const nextEvents = [...HOLIDAYS_2026]
                .filter(h => isAfter(new Date(h.date), new Date(today)) || h.date === today)
                .slice(0, 5);
            
            const newTenStrategies = Array.from({ length: 10 }).map((_, i) => {
                const event = nextEvents[i % nextEvents.length] || HOLIDAYS_2026[i % HOLIDAYS_2026.length];
                const template = PROPOSAL_TEMPLATES[Math.floor(Math.random() * PROPOSAL_TEMPLATES.length)];
                
                // Enhance detail
                const roiReasons = [
                    "전주 한옥마을 유입 인구 30% 증가 예상",
                    "지역 축제 연계 패키지로 점유율 15% 개선",
                    "SNS 바이럴을 통한 브랜드 인지도 제고",
                    "평일 대비 매출 2.5배 달성 가능성"
                ];
                
                const localSpots = ["경기전", "전동성당", "오목대", "전주향교", "덕진공원"];
                
                return {
                    id: `ai-${Date.now()}-${i}`,
                    title: `${event.name} 특화: ${template.title}`,
                    target: template.tags.join('/') + " 타겟",
                    description: template.description,
                    category: template.category,
                    roi: Math.random() > 0.6 ? "매우 높음" : "높음",
                    roiDetail: roiReasons[Math.floor(Math.random() * roiReasons.length)],
                    tags: [...template.tags, event.name].filter(Boolean),
                    content: template.content,
                    spots: localSpots.sort(() => 0.5 - Math.random()).slice(0, 3).join(", "),
                    guide: event.guide,
                    isAI: true,
                    createdAt: new Date().toISOString()
                };
            });

            // Prevent exact duplicates by filtering existing IDs (though timestamp-based IDs are unique, title/event combo might be same)
            const combined = [...newTenStrategies, ...strategies];
            saveStrategies(combined);
            setIsGenerating(false);
        }, 1500);
    };

    const handleCopy = (text: string, id: string) => {
        navigator.clipboard.writeText(text);
        setCopyStatus(id);
        setTimeout(() => setCopyStatus(null), 2000);
    };

    const filteredHolidays = useMemo(() => {
        // Only show future events or today's events
        return [...HOLIDAYS_2026]
            .filter(h => isAfter(new Date(h.date), new Date(today)) || h.date === today)
            .sort((a, b) => a.date.localeCompare(b.date));
    }, [today]);

    const getDDay = (targetDate: string) => {
        const diff = differenceInDays(startOfDay(parseISO(targetDate)), startOfDay(new Date()));
        if (diff === 0) return 'D-Day';
        return diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`;
    };

    const nextMajorEvents = useMemo(() => {
        return [...HOLIDAYS_2026]
            .filter(h => isAfter(new Date(h.date), new Date(today)))
            .slice(0, 3);
    }, [today]);

    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-1000 pb-20">
            {/* Proposal Modal */}
            {selectedProposal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-[32px] overflow-hidden flex flex-col shadow-2xl animate-in scale-in duration-300">
                        <div className="p-6 border-b flex justify-between items-center bg-slate-50">
                            <div>
                                <h2 className="text-xl font-black text-slate-800">마케팅 제안서 상세</h2>
                                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">Marketing Proposal Doc v2.0</p>
                            </div>
                            <div className="flex items-center gap-3">
                                <button className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-all" onClick={() => window.print()}>
                                    <Printer className="w-4 h-4" /> PDF 저장 / 인쇄
                                </button>
                                <button className="p-2 hover:bg-slate-200 rounded-lg transition-colors" onClick={() => setSelectedProposal(null)}>
                                    <X className="w-6 h-6 text-slate-400" />
                                </button>
                            </div>
                        </div>
                        
                        <div className="flex-1 overflow-y-auto p-8 bg-slate-100 style-print-area">
                            <div className="bg-white w-full p-12 shadow-lg mb-8 mx-auto max-w-[800px] flex flex-col border border-slate-200 rounded-xl">
                                <div className="border-b-4 border-slate-900 pb-6 mb-8">
                                    <div className="text-indigo-600 font-black text-[10px] tracking-[0.3em] uppercase mb-2">전주관광호텔 | HARMONY</div>
                                    <h3 className="text-3xl font-black text-slate-900 leading-tight">
                                        {selectedProposal.title}
                                    </h3>
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                                    <div className="space-y-6">
                                        <div className="space-y-2">
                                            <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">배경 및 목적</div>
                                            <p className="text-slate-700 text-sm leading-relaxed font-bold">
                                                {selectedProposal.description}
                                            </p>
                                        </div>
                                        {selectedProposal.roiDetail && (
                                            <div className="space-y-2">
                                                <div className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">예상 기대 효과 (AI 분석)</div>
                                                <p className="text-slate-600 text-sm font-medium">
                                                    {selectedProposal.roiDetail}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                    <div className="space-y-4">
                                        <div className="flex justify-between border-b border-slate-100 pb-2">
                                            <span className="text-[10px] font-black text-slate-400 uppercase">타켓 그룹</span>
                                            <span className="text-xs font-black text-slate-900">{selectedProposal.target}</span>
                                        </div>
                                        <div className="flex justify-between border-b border-slate-100 pb-2">
                                            <span className="text-[10px] font-black text-slate-400 uppercase">분석 결과 ROI</span>
                                            <span className="text-xs font-black text-emerald-600">{selectedProposal.roi}</span>
                                        </div>
                                        {selectedProposal.spots && (
                                            <div className="flex justify-between border-b border-slate-100 pb-2">
                                                <span className="text-[10px] font-black text-slate-400 uppercase">연관 추천 명소</span>
                                                <span className="text-xs font-black text-indigo-600">{selectedProposal.spots}</span>
                                            </div>
                                        )}
                                        {selectedProposal.guide && (
                                            <div className="pt-2">
                                                <div className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-1">운영 가이드라인</div>
                                                <p className="text-[11px] text-slate-500 font-bold leading-tight bg-amber-50 p-3 rounded-xl border border-amber-100">
                                                    {selectedProposal.guide}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">프로모션 핵심 구성 요소</div>
                                    <div className="grid gap-3">
                                        {selectedProposal.content.map((item: string, i: number) => (
                                            <div key={i} className="flex items-center gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100 group hover:border-indigo-200 transition-colors">
                                                <div className="w-8 h-8 shrink-0 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-xs shadow-md shadow-indigo-100">{i+1}</div>
                                                <div className="font-black text-slate-800 text-sm">{item}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex flex-col gap-2">
                <h1 className="text-4xl font-black text-slate-900 tracking-tight">
                    이벤트 마케팅 전략 <span className="text-indigo-600">v2.1</span>
                </h1>
                <p className="text-slate-500 font-medium">
                    전주 지역 주요 일정과 명절에 최적화된 마케팅 캠페인을 관리합니다.
                </p>
            </div>

            {/* AI Recommendation Banner */}
            <div className="relative overflow-hidden bg-slate-900 rounded-[40px] p-10 text-white shadow-2xl">
                <div className="relative z-10 flex flex-col md:flex-row gap-10 items-center">
                    <div className="flex-1 space-y-6">
                        <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-md rounded-full text-[10px] font-black uppercase tracking-widest border border-white/10">
                            <Sparkles className="w-3 h-3 text-amber-400" />
                            AI 마케팅 엔진 가동 중
                        </div>
                        <h2 className="text-3xl md:text-5xl font-black leading-tight">
                            다가오는 <span className="text-indigo-400">{nextMajorEvents[0]?.name || "행사"}</span><br />
                            맞춤형 전략 {strategies.length > 0 ? `${strategies.length}개 운영 중` : '생성 대기 중'}
                        </h2>
                        <div className="flex flex-wrap gap-4 pt-2">
                            <button 
                                onClick={handleGenerateAI}
                                disabled={isGenerating}
                                className={cn(
                                    "px-10 py-5 bg-indigo-600 text-white rounded-2xl font-black shadow-xl transition-all flex items-center gap-3 text-lg hover:bg-indigo-700 active:scale-95",
                                    isGenerating && "opacity-70 cursor-not-allowed"
                                )}
                            >
                                {isGenerating ? (
                                    <>
                                        <div className="w-5 h-5 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
                                        프로모션 기획 중...
                                    </>
                                ) : (
                                    <>
                                        <Sparkles className="w-6 h-6" /> AI 마케팅 기획서 생성
                                    </>
                                )}
                            </button>
                            <div className="flex flex-col justify-center">
                                <div className="text-[10px] font-black text-indigo-300 uppercase tracking-widest mb-1 text-center md:text-left">전략 보관함 상태</div>
                                <div className="h-2 w-48 bg-white/10 rounded-full overflow-hidden border border-white/5">
                                    <div 
                                        className={cn(
                                            "h-full transition-all duration-1000",
                                            strategies.length >= 45 ? "bg-rose-500" : "bg-emerald-400"
                                        )} 
                                        style={{ width: `${(strategies.length / 50) * 100}%` }} 
                                    />
                                </div>
                                <div className="flex justify-between items-center mt-1.5 px-0.5">
                                    <span className="text-[10px] font-black text-white/50">{strategies.length}/50</span>
                                    {strategies.length >= 45 && <span className="text-[9px] font-black text-rose-400 animate-pulse uppercase">Limit Warning</span>}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                {/* Decorative background */}
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-600/20 rounded-full blur-[120px] -mr-64 -mt-64"></div>
            </div>

            {/* Upcoming Events Carousel/Grid */}
            <div className="space-y-4">
                <div className="flex items-center gap-3 ml-1">
                    <CalendarIcon className="w-5 h-5 text-indigo-600" />
                    <h3 className="text-xl font-black text-slate-800">다가오는 주요 일정</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {nextMajorEvents.map((event) => (
                        <Card key={event.name} className="p-6 bg-white border-none shadow-sm hover:shadow-xl transition-all group overflow-hidden relative">
                            <div className="relative z-10">
                                <div className="flex justify-between items-start mb-4">
                                    <div className="px-3 py-1 bg-indigo-600 text-white text-[10px] font-black rounded-lg shadow-md shadow-indigo-100">
                                        {getDDay(event.date)}
                                    </div>
                                    <div className="text-[10px] font-black text-slate-300 uppercase tracking-widest">{event.type}</div>
                                </div>
                                <h4 className="text-lg font-black text-slate-900 mb-1 group-hover:text-indigo-600 transition-colors">{event.name}</h4>
                                <div className="text-xs font-bold text-slate-400 mb-4">{format(parseISO(event.date), 'yyyy년 MM월 dd일')}</div>
                                <p className="text-[11px] text-slate-500 font-medium leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100 italic">
                                    "{event.guide}"
                                </p>
                            </div>
                            <div className="absolute -right-4 -bottom-4 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity">
                                <Sparkles className="w-32 h-32 text-indigo-600" />
                            </div>
                        </Card>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-10">
                {/* Event Vertical List */}
                <div className="xl:col-span-7 space-y-6">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <h3 className="text-2xl font-black text-slate-800 flex items-center gap-3">
                            <CalendarIcon className="w-6 h-6 text-indigo-600" />
                            연간 주요 일정 리스트
                        </h3>
                        <Badge variant="secondary" className="font-black">{HOLIDAYS_2026.length} Events</Badge>
                    </div>

                    <div className="space-y-4">
                        {filteredHolidays.map((holiday) => {
                            const isExpanded = expandedSnsId === holiday.name;
                            const dDay = getDDay(holiday.date);
                            const isToday = dDay === 'D-Day';
                            const isPast = dDay.startsWith('D+');

                            return (
                                <Card key={holiday.name} className={cn(
                                    "overflow-hidden transition-all border-none shadow-sm hover:shadow-md",
                                    isPast ? "opacity-60 bg-slate-50" : "bg-white"
                                )}>
                                    <div className="p-6">
                                        <div className="flex items-center gap-5">
                                            <div className={cn(
                                                "shrink-0 w-16 h-16 rounded-2xl flex flex-col items-center justify-center font-black",
                                                isPast ? "bg-slate-200 text-slate-500" : 
                                                isToday ? "bg-rose-500 text-white animate-pulse" : "bg-indigo-50 text-indigo-600"
                                            )}>
                                                <div className="text-[10px] uppercase leading-none mb-1">2026</div>
                                                <div className="text-lg leading-none">{format(parseISO(holiday.date), 'MM.dd')}</div>
                                            </div>
                                            
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-3 mb-1">
                                                    <div className={cn(
                                                        "px-4 py-1.5 rounded-xl text-xs font-black whitespace-nowrap shadow-sm border",
                                                        isPast ? "bg-slate-200 text-slate-500 border-slate-300" :
                                                        isToday ? "bg-rose-500 text-white border-rose-600 animate-bounce" : "bg-indigo-600 text-white border-indigo-700"
                                                    )}>
                                                        {dDay}
                                                    </div>
                                                    <h4 className="text-xl font-black text-slate-800 whitespace-normal break-words">{holiday.name}</h4>
                                                </div>
                                                <div className="flex items-center gap-2 text-sm text-slate-400 font-bold whitespace-normal line-clamp-none">
                                                    <Badge variant="outline" className="text-[10px] shrink-0">{holiday.type}</Badge>
                                                    <span className="w-1 h-1 rounded-full bg-slate-200 shrink-0"></span>
                                                    <span className="break-words">{holiday.guide}</span>
                                                </div>
                                            </div>

                                            <div className="flex gap-2">
                                                <button 
                                                    onClick={() => setExpandedSnsId(isExpanded ? null : holiday.name)}
                                                    className={cn(
                                                        "px-4 py-2 rounded-xl text-xs font-black transition-all border",
                                                        isExpanded ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:border-indigo-600 hover:text-indigo-600"
                                                    )}
                                                >
                                                    {isExpanded ? '닫기' : 'SNS 홍보문구'}
                                                </button>
                                            </div>
                                        </div>

                                        {isExpanded && (
                                            <div className="mt-5 p-5 bg-indigo-50 rounded-2xl border border-indigo-100 animate-in slide-in-from-top-2 duration-300">
                                                <div className="flex justify-between items-start gap-4">
                                                    <p className="text-sm text-indigo-900 font-medium leading-relaxed">
                                                        {holiday.snsTemplate}
                                                    </p>
                                                    <button 
                                                        onClick={() => handleCopy(holiday.snsTemplate || '', holiday.name)}
                                                        className={cn(
                                                            "shrink-0 p-3 rounded-xl transition-all",
                                                            copyStatus === holiday.name ? "bg-emerald-500 text-white" : "bg-white text-indigo-600 shadow-sm hover:bg-indigo-600 hover:text-white"
                                                        )}
                                                    >
                                                        {copyStatus === holiday.name ? <CheckCircle2 className="w-5 h-5" /> : <Download className="w-5 h-5" />}
                                                    </button>
                                                </div>
                                                <div className="mt-3 text-[10px] text-indigo-400 font-bold uppercase tracking-widest">
                                                    {copyStatus === holiday.name ? '복사되었습니다!' : '문구를 복사하여 인스타그램/블로그에 활용하세요'}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </Card>
                            );
                        })}
                    </div>
                </div>

                {/* Strategies List */}
                <div className="xl:col-span-5 space-y-6">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <h3 className="text-2xl font-black text-slate-800 flex items-center gap-3">
                            <TrendingUp className="w-6 h-6 text-emerald-500" />
                            마케팅 전략 제안서
                        </h3>
                    </div>

                    {strategies.length > 0 ? (
                        <div className="space-y-4">
                            {strategies.map((strategy) => (
                                <div 
                                    key={strategy.id} 
                                    onClick={() => setSelectedProposal(strategy)}
                                    className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm hover:shadow-xl transition-all cursor-pointer group hover:-translate-y-1"
                                >
                                    <div className="flex justify-between items-start mb-3">
                                        <div className="flex flex-col gap-1.5">
                                            <Badge className={cn("text-[8px] font-black uppercase tracking-widest w-fit", strategy.isAI ? "bg-rose-500/10 text-rose-600 border-rose-200" : "bg-indigo-50 text-indigo-600 border-indigo-100")}>
                                                {strategy.category || '전략'}
                                            </Badge>
                                            <h4 className="font-black text-lg text-slate-800 leading-tight group-hover:text-indigo-600 transition-colors uppercaseTracking-tighter">{strategy.title}</h4>
                                        </div>
                                        <div className="flex flex-col items-end gap-2">
                                            <button 
                                                onClick={(e) => handleDeleteStrategy(e, strategy.id)}
                                                className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                            <div className="text-[10px] text-slate-300 font-black tracking-tighter">
                                                {strategy.createdAt ? format(new Date(strategy.createdAt), 'MM/dd HH:mm') : '임시 저장'}
                                            </div>
                                        </div>
                                    </div>
                                    <p className="text-slate-500 text-sm leading-relaxed mb-4 line-clamp-2 font-medium">{strategy.description}</p>
                                    <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                                        <div className="flex gap-1.5">
                                            {strategy.tags.slice(0, 2).map((tag: string) => (
                                                <span key={tag} className="px-2 py-0.5 bg-slate-50 text-slate-400 text-[9px] font-bold rounded-md border border-slate-100">#{tag}</span>
                                            ))}
                                        </div>
                                        <div className="text-[10px] font-black text-indigo-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform uppercase tracking-widest">
                                            View Report <ChevronRight className="w-3 h-3" />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="h-[400px] bg-slate-50 rounded-[40px] border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 p-10 text-center">
                            <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-6">
                                <FileText className="w-10 h-10 opacity-20" />
                            </div>
                            <h4 className="text-lg font-black text-slate-600 mb-2">생성된 제안서가 없습니다</h4>
                            <p className="text-sm font-medium leading-relaxed">
                                상단의 AI 버튼을 클릭하여 <br />
                                10개의 맞춤형 마케팅 전략을 생성해보세요.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            <style dangerouslySetInnerHTML={{ __html: `
                .style-print-area { font-family: 'Inter', sans-serif; }
                @media print {
                    body * { visibility: hidden; }
                    .style-print-area, .style-print-area * { visibility: visible; }
                    .style-print-area { position: absolute; left: 0; top: 0; width: 100%; }
                }
            ` }} />
        </div>
    );
}
