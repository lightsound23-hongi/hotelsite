/**
 * 영업일 유틸리티 - 새벽 3시 기준
 * 예) 4월 17일 02:00 AM → 영업일은 "4월 16일"
 *     4월 17일 04:00 AM → 영업일은 "4월 17일"
 */

export function getBusinessDate(date: Date = new Date()): Date {
    const d = new Date(date);
    if (d.getHours() < 3) {
        d.setDate(d.getDate() - 1);
    }
    d.setHours(0, 0, 0, 0);
    return d;
}

export function getBusinessDateString(date: Date = new Date()): string {
    const bd = getBusinessDate(date);
    const y = bd.getFullYear();
    const m = String(bd.getMonth() + 1).padStart(2, '0');
    const d = String(bd.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

// 영업일의 시작(당일 03:00) ~ 끝(익일 02:59:59) 반환
export function getBusinessDayBounds(dateStr: string): { start: Date; end: Date } {
    const [y, m, d] = dateStr.split('-').map(Number);
    const start = new Date(y, m - 1, d, 3, 0, 0, 0);
    const end = new Date(y, m - 1, d + 1, 2, 59, 59, 999);
    return { start, end };
}

// paidAt 타임스탬프로부터 영업일 문자열 계산 (구 데이터 호환용)
export function businessDateFromTimestamp(date: Date): string {
    return getBusinessDateString(date);
}
