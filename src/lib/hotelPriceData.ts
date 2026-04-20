import { format, isWithinInterval, parse } from 'date-fns';

export type Season = 'OFF' | 'SEMI' | 'PEAK' | 'SPECIAL';
export type DayCategory = 'MON_THU' | 'FRI' | 'SAT' | 'SUN';

export interface RoomPriceInfo {
    id: number;
    roomType: string;
    capacity: string;
    roomCount: number;
    prices: {
        [key in Season]: {
            [key in DayCategory]: number;
        };
    };
}

// Multipliers from image
// OFF: 0.7, 0.9, 1, 0.85
// SEMI: 0.85, 1, 1.1, 0.95
// PEAK: 1.05, 1.2, 1.35, 1.15
// SPECIAL: 1.15, 1.3, 1.4, 1.25

export const OFFICIAL_ROOM_PRICES: RoomPriceInfo[] = [
    {
        id: 1,
        roomType: "스탠다드 더블",
        capacity: "2인 (2인)",
        roomCount: 10,
        prices: {
            OFF: { MON_THU: 66500, FRI: 85500, SAT: 95000, SUN: 80750 },
            SEMI: { MON_THU: 80750, FRI: 95000, SAT: 104500, SUN: 90250 },
            PEAK: { MON_THU: 99750, FRI: 114000, SAT: 128250, SUN: 109250 },
            SPECIAL: { MON_THU: 109250, FRI: 123500, SAT: 133000, SUN: 118750 }
        }
    },
    {
        id: 2,
        roomType: "스탠다드 트윈",
        capacity: "2인 (2인)",
        roomCount: 5,
        prices: {
            OFF: { MON_THU: 66500, FRI: 85500, SAT: 95000, SUN: 80750 },
            SEMI: { MON_THU: 80750, FRI: 95000, SAT: 104500, SUN: 90250 },
            PEAK: { MON_THU: 99750, FRI: 114000, SAT: 128250, SUN: 109250 },
            SPECIAL: { MON_THU: 109250, FRI: 123500, SAT: 133000, SUN: 118750 }
        }
    },
    {
        id: 3,
        roomType: "디럭스 더블",
        capacity: "2인 (2인)",
        roomCount: 10,
        prices: {
            OFF: { MON_THU: 73500, FRI: 94500, SAT: 105000, SUN: 89250 },
            SEMI: { MON_THU: 89250, FRI: 105000, SAT: 115500, SUN: 99750 },
            PEAK: { MON_THU: 110250, FRI: 126000, SAT: 141750, SUN: 120750 },
            SPECIAL: { MON_THU: 120750, FRI: 136500, SAT: 147000, SUN: 131250 }
        }
    },
    {
        id: 4,
        roomType: "시네마",
        capacity: "2인 (2인)",
        roomCount: 3,
        prices: {
            OFF: { MON_THU: 98000, FRI: 126000, SAT: 140000, SUN: 119000 },
            SEMI: { MON_THU: 119000, FRI: 140000, SAT: 154000, SUN: 133000 },
            PEAK: { MON_THU: 147000, FRI: 168000, SAT: 189000, SUN: 161000 },
            SPECIAL: { MON_THU: 161000, FRI: 182000, SAT: 196000, SUN: 175000 }
        }
    },
    {
        id: 5,
        roomType: "프리미엄 스파",
        capacity: "2인 (4인)",
        roomCount: 1,
        prices: {
            OFF: { MON_THU: 187000, FRI: 220000, SAT: 242000, SUN: 209000 },
            SEMI: { MON_THU: 187000, FRI: 220000, SAT: 242000, SUN: 209000 }, // From image, SEMI matches OFF for this room
            PEAK: { MON_THU: 231000, FRI: 264000, SAT: 297000, SUN: 253000 },
            SPECIAL: { MON_THU: 253000, FRI: 286000, SAT: 308000, SUN: 275000 }
        }
    },
    {
        id: 6,
        roomType: "패밀리",
        capacity: "2인 (4인)",
        roomCount: 3,
        prices: {
            OFF: { MON_THU: 105000, FRI: 135000, SAT: 150000, SUN: 127500 },
            SEMI: { MON_THU: 127500, FRI: 150000, SAT: 165000, SUN: 142500 },
            PEAK: { MON_THU: 157500, FRI: 180000, SAT: 202500, SUN: 172500 },
            SPECIAL: { MON_THU: 172500, FRI: 195000, SAT: 210000, SUN: 187500 }
        }
    }
];

export const getCurrentSeason = (date: Date = new Date()): Season => {
    const month = date.getMonth() + 1; // 1-12
    
    // 비수기: 12, 1, 2
    if (month === 12 || month === 1 || month === 2) return 'OFF';
    
    // 성수기: 7, 8
    if (month === 7 || month === 8) return 'PEAK';
    
    // 특성수기: 공휴일 연휴 등 (여기서는 간소화하여 5월 특정일과 추석을 가정할 수 있으나 월 단위로 우선)
    // 실제 운영상 5월 연휴와 추석은 특정 기간이므로, logic을 확장할 수 있음.
    
    // 준성수기: 3, 4, 5, 6, 9, 10, 11
    return 'SEMI';
};

export const getDayCategory = (date: Date = new Date()): DayCategory => {
    const day = date.getDay(); // 0(Sun) to 6(Sat)
    if (day === 0) return 'SUN';
    if (day === 5) return 'FRI';
    if (day === 6) return 'SAT';
    return 'MON_THU';
};

export const formatPrice = (price: number) => {
    return new Intl.NumberFormat('ko-KR').format(price) + '원';
};
