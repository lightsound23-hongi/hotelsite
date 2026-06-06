import { db } from "./config";
import { doc, getDoc, onSnapshot, collection, query, where, getDocs } from "firebase/firestore";

export interface RoomRecord {
    roomType:   string;
    roomNo:     string;
    guestName:  string;
    agent:      string;
    phone:      string;
    stayPeriod: string;
    status:     string;
    totalSale:  string;
    totalPaid:  string;
    balance:    string;
    room:       string;
    otherSale:  string;
    cash:       string;
    card:       string;
    deposit:    string;
    otherPaid:  string;
    memo:       string;
}

export interface PmsSummary {
    totalRoomSales: number;
    totalOtherSales: number;
    totalCash:       number;
    totalCard:       number;
    totalDeposit:    number;
    totalBalance:    number;
    totalSale:       number;
    totalPaid:       number;
    roomCount:       number;
}

export interface PmsDailySales {
    date:        string;
    records:     RoomRecord[];
    summary:     PmsSummary;
    summaryRow:  Record<string, string> | null;
    syncedAt:    string;
    version:     string;
    recordCount: number;
}

export interface SyncStatus {
    state:         "syncing" | "success" | "error" | "login_required";
    trigger?:      string;
    error?:        string;
    lastDate?:     string;
    recordCount?:  number;
    syncedAt?:     string;
    updatedAt?:    string;
    summary?:      { total: number; success: number; failed: number };
}

export function subscribeSyncStatus(cb: (s: SyncStatus | null) => void): () => void {
    const ref = doc(db, "sync_status", "latest");
    return onSnapshot(ref, (snap) => {
        cb(snap.exists() ? (snap.data() as SyncStatus) : null);
    });
}

export interface SemplusSyncStatus {
    state:      "syncing" | "success" | "error" | "login_required";
    trigger?:   string;
    error?:     string;
    startDate?: string;
    endDate?:   string;
    syncedAt?:  string;
    updatedAt?: string;
    summary?:   { stores: number; transactions: number };
}

export function subscribeSemplusSyncStatus(cb: (s: SemplusSyncStatus | null) => void): () => void {
    const ref = doc(db, "sync_status", "semplus");
    return onSnapshot(ref, (snap) => {
        cb(snap.exists() ? (snap.data() as SemplusSyncStatus) : null);
    });
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function parseMoneyStr(s: string): number {
    return parseInt((s || "0").replace(/,/g, ""), 10) || 0;
}

// 실가동률 계산용: 거래처가 "개인"이고 매출이 0원인 경우 → 내부 무상 예약으로 간주, 실가동에서 제외
export function isInternalFreebie(r: RoomRecord): boolean {
    const agent = (r.agent || "").trim();
    const sale  = parseMoneyStr(r.totalSale);
    return agent === "개인" && sale === 0;
}

// ── Multi-night stay normalization ───────────────────────────────────────────
// PMS의 객실일일판매는 장기 숙박 예약을 매일 같은 금액으로 표시함.
// 31박 예약 310만원이면 31일 내내 310만원이 떠서 합산 시 31배 뻥튀기됨.
// stayPeriod를 파싱해 박수로 나눠 1박당 금액으로 정규화.

function parseFlexibleDate(s: string): Date | null {
    const norm = s.replace(/[./]/g, "-");
    const parts = norm.split("-");
    if (parts.length !== 3) return null;
    let [y, m, d] = parts;
    if (y.length === 2) y = "20" + y;
    const iso = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}T12:00:00`;
    const date = new Date(iso);
    return isNaN(date.getTime()) ? null : date;
}

function parseNights(stayPeriod: string): number {
    if (!stayPeriod) return 1;
    const matches = stayPeriod.match(/\d{2,4}[-./]\d{1,2}[-./]\d{1,2}/g);
    if (!matches || matches.length < 2) return 1;
    const checkin  = parseFlexibleDate(matches[0]);
    const checkout = parseFlexibleDate(matches[1]);
    if (!checkin || !checkout) return 1;
    const nights = Math.round((checkout.getTime() - checkin.getTime()) / 86400000);
    return Math.max(1, nights);
}

function recomputeSummary(records: RoomRecord[], reportDate?: string): PmsSummary {
    // 보스 분부: 호텔운영 매출 = 그 날 CHECK IN한 손님 매출만.
    // v1.18.1: PMS의 status="CHECK IN"은 "현재 체크인 상태(체크아웃 안 함)" 의미라
    //   multi-night 손님이 묵는 모든 날 보고서에 CHECK IN으로 중복 표시됨.
    //   이중 카운트 방지 위해 "체크인 날짜 == 보고서 일자"인 record만 합산.
    //   이러면 진짜 그 날 새로 들어온 손님만 1회 잡히고 월/연 합산 자동 정확.
    const seenRooms = new Set<string>();
    const sum: PmsSummary = {
        totalRoomSales: 0, totalOtherSales: 0, totalCash: 0, totalCard: 0,
        totalDeposit: 0, totalBalance: 0, totalSale: 0, totalPaid: 0, roomCount: 0,
    };
    for (const r of records) {
        const status = (r.status || "").trim();
        if (status !== "CHECK IN") continue;

        // 체크인 날짜 == 보고서 일자 검증 (이중 카운트 방지)
        if (reportDate) {
            const matches = r.stayPeriod.match(/\d{2,4}[-./]\d{1,2}[-./]\d{1,2}/g);
            if (matches && matches.length >= 2) {
                const checkin = parseFlexibleDate(matches[0]);
                if (checkin) {
                    const y = checkin.getFullYear();
                    const m = String(checkin.getMonth() + 1).padStart(2, '0');
                    const d = String(checkin.getDate()).padStart(2, '0');
                    if (`${y}-${m}-${d}` !== reportDate) continue;
                }
            }
        }

        sum.totalRoomSales  += parseMoneyStr(r.room);
        sum.totalOtherSales += parseMoneyStr(r.otherSale);
        sum.totalCash       += parseMoneyStr(r.cash);
        sum.totalCard       += parseMoneyStr(r.card);
        sum.totalDeposit    += parseMoneyStr(r.deposit);
        sum.totalBalance    += parseMoneyStr(r.balance);
        sum.totalSale       += parseMoneyStr(r.totalSale);
        sum.totalPaid       += parseMoneyStr(r.totalPaid);

        const roomNo = (r.roomNo || "").trim();
        if (roomNo && !seenRooms.has(roomNo)) {
            seenRooms.add(roomNo);
            sum.roomCount += 1;
        }
    }
    return sum;
}

function normalizePmsData(data: PmsDailySales): PmsDailySales {
    // v1.18.1: records는 raw 그대로 유지 (RoomDailySalesView가 PMS 원본 표시용)
    // summary는 "체크인 날짜 == 보고서 일자"인 CHECK IN record만 합산 (이중 카운트 방지)
    const rawRecords = data.records || [];
    const filteredSummary = recomputeSummary(rawRecords, data.date);
    return {
        ...data,
        records:     rawRecords,
        summary:     filteredSummary,
        recordCount: filteredSummary.roomCount,
        summaryRow:  data.summaryRow ?? null,
    };
}

export interface PmsMonthSummary {
    date:        string;
    recordCount: number;
    summary:     PmsSummary;
    syncedAt:    string;
    records?:    RoomRecord[];   // v1.18.0: 박당 분산 계산 시 사용
}

// v1.18.0: 박당 분산 매출 계산
// CHECK IN record의 객실료를 stayPeriod 박수로 나눠 묵은 각 날에 분산
// long-stay 손님(예: 7박) 매출이 체크인 날에 몰리는 부작용을 보완하기 위한 보조 시각
function toYmd(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
}

export function distributeSalesAcrossStays(rows: PmsMonthSummary[]): Record<string, number> {
    const dailyMap: Record<string, number> = {};

    for (const row of rows) {
        if (!row.records || row.records.length === 0) continue;

        for (const r of row.records) {
            const status = (r.status || "").trim();
            if (status !== "CHECK IN") continue;

            const roomTotal = parseMoneyStr(r.room);
            if (roomTotal === 0) continue;

            const matches = r.stayPeriod.match(/\d{2,4}[-./]\d{1,2}[-./]\d{1,2}/g);
            if (!matches || matches.length < 2) continue;

            const checkin = parseFlexibleDate(matches[0]);
            if (!checkin) continue;

            // v1.18.1: 이중 카운트 방지 — 체크인 날짜의 보고서에서만 분산 처리
            // PMS는 multi-night 손님을 묵는 모든 날 보고서에 CHECK IN으로 중복 표시함
            const checkinYmd = toYmd(checkin);
            if (checkinYmd !== row.date) continue;

            const nights = parseNights(r.stayPeriod);
            const perNight = Math.round(roomTotal / nights);

            // 체크인 ~ 체크인 + (nights-1)일까지 묵음 (체크아웃 날은 매출 안 잡음)
            for (let i = 0; i < nights; i++) {
                const d = new Date(checkin);
                d.setDate(d.getDate() + i);
                const ymd = toYmd(d);
                dailyMap[ymd] = (dailyMap[ymd] || 0) + perNight;
            }
        }
    }

    return dailyMap;
}

export async function getPmsMonthSales(yearMonth: string): Promise<PmsMonthSummary[]> {
    try {
        const q = query(
            collection(db, "pms_room_daily_sales"),
            where("date", ">=", `${yearMonth}-01`),
            where("date", "<=", `${yearMonth}-31`)
        );
        const snap = await getDocs(q);
        const results = snap.docs.map(d => {
            const normalized = normalizePmsData(d.data() as PmsDailySales);
            return {
                date:        normalized.date,
                recordCount: normalized.recordCount,
                summary:     normalized.summary,
                syncedAt:    normalized.syncedAt,
                records:     normalized.records,
            };
        });
        results.sort((a, b) => a.date.localeCompare(b.date));
        return results;
    } catch (err) {
        console.error("[pmsService] month fetch error:", err);
        return [];
    }
}

export async function getPmsDateRangeSales(startDate: string, endDate: string): Promise<PmsMonthSummary[]> {
    try {
        const q = query(
            collection(db, "pms_room_daily_sales"),
            where("date", ">=", startDate),
            where("date", "<=", endDate)
        );
        const snap = await getDocs(q);
        const results = snap.docs.map(d => {
            const normalized = normalizePmsData(d.data() as PmsDailySales);
            return {
                date:        normalized.date,
                recordCount: normalized.recordCount,
                summary:     normalized.summary,
                syncedAt:    normalized.syncedAt,
                records:     normalized.records,
            };
        });
        results.sort((a, b) => a.date.localeCompare(b.date));
        return results;
    } catch (err) {
        console.error("[pmsService] date range fetch error:", err);
        return [];
    }
}

// v1.18.2: 박당 분산(일별 인식, accrual) 적용 fetch
// 호텔운영 매출 = 매일 그 날에 실제 발생한 1박당 객실료 합 (회계상 정확)
// 월 경계 손님(예: 4/25~5/5 10박) 매출이 묵은 모든 날에 자동 분산
function applyAccrual(targetRows: PmsMonthSummary[], allRows: PmsMonthSummary[]): PmsMonthSummary[] {
    const distMap = distributeSalesAcrossStays(allRows);
    return targetRows.map(row => ({
        ...row,
        summary: {
            ...row.summary,
            totalRoomSales: distMap[row.date] || 0,
            totalSale:      distMap[row.date] || 0,
        },
    }));
}

export async function getPmsMonthSalesAccrual(yearMonth: string): Promise<PmsMonthSummary[]> {
    const [y, m] = yearMonth.split('-').map(Number);
    const prevM = m === 1 ? 12 : m - 1;
    const prevY = m === 1 ? y - 1 : y;
    const prevYm = `${prevY}-${String(prevM).padStart(2, '0')}`;
    const [cur, prev] = await Promise.all([getPmsMonthSales(yearMonth), getPmsMonthSales(prevYm)]);
    return applyAccrual(cur, [...cur, ...prev]);
}

export async function getPmsDateRangeSalesAccrual(startDate: string, endDate: string): Promise<PmsMonthSummary[]> {
    // 월 경계 손님 처리 위해 시작일을 1개월 앞당겨 fetch
    const startD = new Date(startDate + 'T12:00:00');
    startD.setMonth(startD.getMonth() - 1);
    const y = startD.getFullYear();
    const m = String(startD.getMonth() + 1).padStart(2, '0');
    const d = String(startD.getDate()).padStart(2, '0');
    const expandedStart = `${y}-${m}-${d}`;
    const expandedRows = await getPmsDateRangeSales(expandedStart, endDate);
    const targetRows = expandedRows.filter(r => r.date >= startDate && r.date <= endDate);
    return applyAccrual(targetRows, expandedRows);
}

// ── Room Analytics (객실타입별 잔여, 객실 인기 순위) ─────────────────────────

export interface RoomStat {
    roomNo:       string;
    roomType:     string;
    occupiedDays: number;
}

export interface RoomTypeStat {
    roomType:      string;
    totalRooms:    number;
    occupiedToday: number;
    rooms:         { roomNo: string; occupiedToday: boolean }[];
}

export interface PmsRoomAnalytics {
    rooms:     RoomStat[];     // 인기 순위(점유일수 내림차순)
    typeStats: RoomTypeStat[]; // 타입별 오늘 점유/총개수
}

export async function getPmsRoomAnalytics(
    startDate: string,
    endDate:   string,
    todayStr:  string
): Promise<PmsRoomAnalytics> {
    try {
        const q = query(
            collection(db, "pms_room_daily_sales"),
            where("date", ">=", startDate),
            where("date", "<=", endDate)
        );
        const snap = await getDocs(q);

        // roomNo별 점유 추적:
        //  - totalDays: 전체 점유일수 (PMS와 일치하는 물리적 점유)
        //  - paidDays:  실가동 점유일수 (개인+0원 제외) — 인기 순위용
        const roomMap: Map<string, { roomType: string; totalDays: number; paidDays: number }> = new Map();
        const todayByType: Record<string, number> = {};
        const occupiedTodayRoomNos = new Set<string>();
        // 최근 90일 일별 점유 최대치를 타입별 보유 객실 수 추정값으로 사용
        // (1년 unique roomNo는 객실번호 변경/리노베이션 누적 때문에 과대 추정됨)
        const ninetyDaysAgo = (() => {
            const t = new Date();
            t.setDate(t.getDate() - 90);
            return t.toISOString().split("T")[0];
        })();
        const maxOccupiedByType: Record<string, number> = {};
        // 최근 90일 등장한 roomNo만 "현재 보유 객실"로 인정
        const recentRoomsByType: Record<string, Set<string>> = {};

        snap.docs.forEach((d) => {
            const data = d.data() as PmsDailySales;
            const isToday  = data.date === todayStr;
            const isRecent = data.date >= ninetyDaysAgo;
            const seenRooms = new Set<string>();
            const dayCountByType: Record<string, number> = {};

            (data.records || []).forEach((r) => {
                const roomNo   = (r.roomNo   || "").trim();
                const roomType = (r.roomType || "").trim();
                if (!roomNo) return;
                if (seenRooms.has(roomNo)) return; // 같은 문서 내 중복 방지
                seenRooms.add(roomNo);

                const isFreebie = isInternalFreebie(r);

                let existing = roomMap.get(roomNo);
                if (!existing) {
                    existing = { roomType, totalDays: 0, paidDays: 0 };
                    roomMap.set(roomNo, existing);
                }
                existing.totalDays += 1;
                if (!isFreebie) existing.paidDays += 1;
                if (!existing.roomType && roomType) existing.roomType = roomType;

                if (isRecent && roomType) {
                    (recentRoomsByType[roomType] ||= new Set()).add(roomNo);
                    dayCountByType[roomType] = (dayCountByType[roomType] ?? 0) + 1;
                }

                // 잔여 현황은 PMS와 일치하도록 모든 점유 포함
                if (isToday) {
                    // roomType이 비어있어도 "미분류"로 카운트 (totalRooms와 짝 맞추기)
                    const typeKey = roomType || "미분류";
                    todayByType[typeKey] = (todayByType[typeKey] ?? 0) + 1;
                    occupiedTodayRoomNos.add(roomNo);
                }
            });

            if (isRecent) {
                Object.entries(dayCountByType).forEach(([type, count]) => {
                    if ((maxOccupiedByType[type] ?? 0) < count) {
                        maxOccupiedByType[type] = count;
                    }
                });
            }
        });

        // 인기 순위 = 실가동(paid) 기준
        const rooms: RoomStat[] = Array.from(roomMap.entries())
            .map(([roomNo, info]) => ({
                roomNo,
                roomType:     info.roomType || "미분류",
                occupiedDays: info.paidDays,
            }))
            .sort((a, b) => b.occupiedDays - a.occupiedDays);

        // 타입별 보유 객실 수 = max(최근 90일 일별 최대 점유, 오늘 점유)
        const allTypes = new Set<string>([
            ...Object.keys(maxOccupiedByType),
            ...Object.keys(todayByType),
        ]);

        const typeStats: RoomTypeStat[] = Array.from(allTypes)
            .map((type) => {
                const total = Math.max(maxOccupiedByType[type] ?? 0, todayByType[type] ?? 0);
                const roomList = Array.from(recentRoomsByType[type] ?? new Set<string>()).sort();
                return {
                    roomType:      type,
                    totalRooms:    total,
                    occupiedToday: todayByType[type] ?? 0,
                    rooms: roomList.map((roomNo) => ({
                        roomNo,
                        occupiedToday: occupiedTodayRoomNos.has(roomNo),
                    })),
                };
            })
            .sort((a, b) => b.totalRooms - a.totalRooms);

        return { rooms, typeStats };
    } catch (err) {
        console.error("[pmsService] room analytics fetch error:", err);
        return { rooms: [], typeStats: [] };
    }
}

export async function getPmsDailySales(date: string): Promise<PmsDailySales | null> {
    try {
        const ref = doc(db, "pms_room_daily_sales", date);
        const snap = await getDoc(ref);
        if (!snap.exists()) return null;
        return normalizePmsData(snap.data() as PmsDailySales);
    } catch (err) {
        console.error("[pmsService] fetch error:", err);
        return null;
    }
}
