import { db } from "./config";
import {
    collection,
    addDoc,
    getDocs,
    query,
    where,
    deleteDoc,
    doc,
    writeBatch,
    serverTimestamp,
    Timestamp
} from "firebase/firestore";
import { StoreId } from "@/types";

export const deleteAllTestData = async () => {
    const q = query(collection(db, "stores"));
    const snapshot = await getDocs(q);

    const docs = snapshot.docs;
    for (let i = 0; i < docs.length; i += 500) {
        const batch = writeBatch(db);
        const chunk = docs.slice(i, i + 500);
        chunk.forEach((d) => batch.delete(d.ref));
        await batch.commit();
    }
};

export const generateYearlyDummyData = async () => {
    const stores: StoreId[] = ['hotel', 'gukbap', 'lounge6', 'loungeb1'];
    const TARGETS: Record<StoreId, number> = {
        'hotel': 100000000,
        'gukbap': 20000000,
        'lounge6': 70000000,
        'loungeb1': 10000000
    };

    // Clear all existing data from stores collection first
    await deleteAllTestData();

    const storeCollection = collection(db, "stores");

    // Generate for 365 days of 2026
    let currentBatch = writeBatch(db);
    let count = 0;

    for (const storeId of stores) {
        const target = TARGETS[storeId] || 0;
        const dailyTarget = target / 30; // Assuming monthly targets provided in TARGETS
        const dailyActualAvg = dailyTarget * 0.8; // Target 80% achievement

        for (let day = 0; day < 365; day++) {
            const date = new Date(2026, 0, day + 1);

            // Add some randomness (0.7 to 1.3 weight on the 80% avg)
            const randomWeight = Math.random() * (1.3 - 0.7) + 0.7;
            const sales = Math.floor(dailyActualAvg * randomWeight);

            const newDocRef = doc(storeCollection);
            currentBatch.set(newDocRef, {
                storeId,
                date: Timestamp.fromDate(date),
                sales,
                details: { memo: `${date.toLocaleDateString()} 자동 생성 데이터 (80% 목표)` },
                updatedAt: serverTimestamp()
            });

            count++;
            if (count >= 400) {
                await currentBatch.commit();
                currentBatch = writeBatch(db);
                count = 0;
            }
        }
    }

    if (count > 0) {
        await currentBatch.commit();
    }

    await addDoc(collection(db, "metadata"), {
        timestamp: serverTimestamp(),
        type: 'seed_yearly',
        version: '1.0.4'
    });
};
