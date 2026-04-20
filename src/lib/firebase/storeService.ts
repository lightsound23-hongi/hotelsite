import { db } from "../firebase/config";
import {
    collection,
    addDoc,
    getDocs,
    query,
    where,
    orderBy,
    limit,
    serverTimestamp,
    writeBatch,
    doc,
    setDoc,
    Timestamp
} from "firebase/firestore";
import { StoreId, StoreData } from "@/types";
import { DUMMY_STORES_DATA } from "./dummyData";

export async function saveStoreDataBulk(storeId: string, data: Omit<StoreData, 'id' | 'storeId' | 'updatedAt'>[]) {
    const batch = writeBatch(db);
    data.forEach((item) => {
        const id = `${storeId}_${item.date instanceof Date ? item.date.toISOString().split('T')[0] : item.date}`;
        const docRef = doc(db, 'stores', id);
        batch.set(docRef, {
            ...item,
            id,
            storeId,
            updatedAt: Timestamp.now(),
        });
    });
    await batch.commit();
}

export async function saveStoreData(storeId: string, data: StoreData[]) {
    return saveStoreDataBulk(storeId, data);
}

export async function saveStoreDataSingle(storeId: string, item: Omit<StoreData, 'id' | 'storeId' | 'updatedAt'>) {
    const id = `${storeId}_${item.date instanceof Date ? item.date.toISOString().split('T')[0] : item.date}`;
    const docRef = doc(db, 'stores', id);
    await setDoc(docRef, {
        ...item,
        id,
        storeId,
        updatedAt: Timestamp.now(),
    });
};

export const getStoreData = async (storeId: StoreId, limitCount = 100): Promise<StoreData[]> => {
    const q = query(
        collection(db, "stores"),
        where("storeId", "==", storeId),
        orderBy("date", "desc"),
        limit(limitCount)
    );

    try {
        const querySnapshot = await getDocs(q);
        let dataArr = querySnapshot.docs.map(doc => {
            const data = doc.data();
            let date: Date;

            if (!data.date) {
                date = new Date();
            } else if (data.date instanceof Timestamp) {
                date = data.date.toDate();
            } else if (typeof data.date === 'object' && data.date.seconds !== undefined) {
                date = new Date(data.date.seconds * 1000);
            } else if (typeof data.date.toDate === 'function') {
                date = data.date.toDate();
            } else {
                const parsed = new Date(data.date);
                date = isNaN(parsed.getTime()) ? new Date() : parsed;
            }

            return {
                id: doc.id,
                ...data,
                date,
            };
        }) as StoreData[];

        if (dataArr.length === 0) {
            if (storeId === "gukbap") return [];
            return DUMMY_STORES_DATA
                .filter(d => d.storeId === storeId)
                .map(d => ({ ...d, date: d.date.toDate() })) as StoreData[];
        }
        return dataArr;
    } catch (e) {
        console.error("getStoreData fallback:", e);
        if (storeId === "gukbap") return [];
        return DUMMY_STORES_DATA
            .filter(d => d.storeId === storeId)
            .map(d => ({ ...d, date: d.date.toDate() })) as StoreData[];
    }
};

export const getAllStoresData = async (startDate?: Date, endDate?: Date): Promise<StoreData[]> => {
    let q = query(collection(db, "stores"), orderBy("date", "desc"));

    if (startDate && endDate) {
        q = query(
            collection(db, "stores"),
            where("date", ">=", Timestamp.fromDate(startDate)),
            where("date", "<=", Timestamp.fromDate(endDate)),
            orderBy("date", "desc")
        );
    }

    try {
        const querySnapshot = await getDocs(q);
        let dataArr = querySnapshot.docs.map(doc => {
            const data = doc.data();
            let date: Date;

            if (!data.date) {
                date = new Date();
            } else if (data.date instanceof Timestamp) {
                date = data.date.toDate();
            } else if (typeof data.date === 'object' && data.date.seconds !== undefined) {
                date = new Date(data.date.seconds * 1000);
            } else if (typeof data.date.toDate === 'function') {
                date = data.date.toDate();
            } else {
                const parsed = new Date(data.date);
                date = isNaN(parsed.getTime()) ? new Date() : parsed;
            }

            return {
                id: doc.id,
                ...data,
                date,
            };
        }) as StoreData[];

        if (dataArr.length === 0) {
            console.log("⚠️ No data in Firestore - using DUMMY FALLBACK");
            return DUMMY_STORES_DATA.map(d => ({
                ...d,
                date: d.date.toDate()
            })) as StoreData[];
        }

        return dataArr;
    } catch (error) {
        console.error("getAllStoresData fallback:", error);
        return DUMMY_STORES_DATA.map(d => ({
            ...d,
            date: d.date.toDate()
        })) as StoreData[];
    }
};

export const getStoreRevenues = async (startDate?: Date, endDate?: Date): Promise<Record<string, number>> => {
    const data = await getAllStoresData(startDate, endDate);
    const revenues: Record<string, number> = {};
    
    data.forEach(item => {
        if (!revenues[item.storeId]) {
            revenues[item.storeId] = 0;
        }
        revenues[item.storeId] += item.sales || 0;
    });
    
    return revenues;
};
export const syncBunkerPosData = async (): Promise<void> => {
    const salesRef = collection(db, "pos_bunker_sales");
    const snapshot = await getDocs(salesRef);

    // 영업일(새벽 3시 기준) 기준으로 날짜별 합산
    const dailySales: Record<string, number> = {};

    snapshot.docs.forEach(docSnap => {
        const data = docSnap.data();
        let dateStr: string | null = null;

        // businessDate 필드 우선 사용
        if (data.businessDate) {
            dateStr = data.businessDate;
        } else if (data.paidAt) {
            const d: Date = data.paidAt.toDate();
            // 새벽 3시 이전이면 전날 영업일
            if (d.getHours() < 3) d.setDate(d.getDate() - 1);
            dateStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
        }

        if (dateStr) {
            // 할인 적용된 실결제금액 우선
            const amount = data.finalAmount ?? data.totalAmount ?? 0;
            dailySales[dateStr] = (dailySales[dateStr] || 0) + amount;
        }
    });

    const batch = writeBatch(db);

    for (const [dateStr, totalAmount] of Object.entries(dailySales)) {
        const [y, m, d] = dateStr.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        const id = `loungeb1_${dateStr}`;
        const docRef = doc(db, 'stores', id);

        batch.set(docRef, {
            id,
            storeId: 'loungeb1',
            date: Timestamp.fromDate(date),
            sales: totalAmount,
            details: "POS 시스템 자동 동기화",
            updatedAt: Timestamp.now()
        }, { merge: true });
    }

    await batch.commit();
};
