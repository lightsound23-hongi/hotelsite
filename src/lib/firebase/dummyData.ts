import { Timestamp } from "firebase/firestore";

export const DUMMY_STORES_DATA = [
    // Generating a representative sample of 92 records for March 2026
    ...Array.from({ length: 31 }, (_, i) => {
        const day = i + 1;
        const date = new Date(2026, 2, day); // March 2026
        const dateStr = `2026-03-${day.toString().padStart(2, '0')}`;

        return [
            {
                id: `hotel_${dateStr}`,
                storeId: "hotel",
                date: Timestamp.fromDate(date),
                sales: 1500000 + Math.floor(Math.random() * 500000),
            },
            {
                id: `lounge6_${dateStr}`,
                storeId: "lounge6",
                date: Timestamp.fromDate(date),
                sales: 1200000 + Math.floor(Math.random() * 400000),
            },
            {
                id: `loungeb1_${dateStr}`,
                storeId: "loungeb1",
                date: Timestamp.fromDate(date),
                sales: 900000 + Math.floor(Math.random() * 300000),
            }
        ];
    }).flat()
];
