import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, writeBatch, Timestamp, getDocs, deleteDoc } from "firebase/firestore";
import { format, eachDayOfInterval } from "date-fns";

const firebaseConfig = {
    apiKey: "AIzaSyCMZ3jw6M2uqFLxnjWWPTFKmjb7F40bbWw",
    authDomain: "hotelsite-v1-012.firebaseapp.com",
    projectId: "hotelsite-v1-012",
    storageBucket: "hotelsite-v1-012.firebasestorage.app",
    messagingSenderId: "541570883698",
    appId: "1:541570883698:web:b4c6c58a42c47290ce62eb"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const STORES = ['hotel', 'gukbap', 'lounge6', 'loungeb1'];
const START_DATE = new Date(2026, 2, 1); // March 1, 2026
const END_DATE = new Date(2026, 2, 23);   // March 23, 2026

async function clearCollections() {
    console.log("Clearing existing collections to avoid conflicts...");
    const collections = ['stores', 'memos', 'schedules'];
    for (const col of collections) {
        const snap = await getDocs(collection(db, col));
        console.log(`Found ${snap.size} docs in ${col}. Deleting...`);

        const docs = snap.docs;
        for (let i = 0; i < docs.length; i += 500) {
            const batch = writeBatch(db);
            const chunk = docs.slice(i, i + 500);
            chunk.forEach(d => batch.delete(d.ref));
            await batch.commit();
            console.log(`  Deleted chunk ${i / 500 + 1} (${chunk.length} docs)`);
        }
        console.log(`Cleared ${col} successfully.`);
    }
}

async function seedData() {
    const batch = writeBatch(db);
    const days = eachDayOfInterval({ start: START_DATE, end: END_DATE });
    const todayStr = '2026-03-23';

    // 1. Sales Data
    for (const storeId of STORES) {
        let baseSales = storeId === 'hotel' ? 8000000 : 1500000;
        for (const date of days) {
            const dateStr = format(date, 'yyyy-MM-dd');
            const id = `${storeId}_${dateStr}`;
            const docRef = doc(db, 'stores', id);

            batch.set(docRef, {
                storeId,
                date: Timestamp.fromDate(date), // Firestore date comparison uses Timestamp
                sales: Math.floor(baseSales + (Math.random() * 800000 - 400000)),
                guestCount: Math.floor(Math.random() * 50 + 20),
                updatedAt: Timestamp.now()
            });
        }
    }

    // 2. Memos (using STRING date for exact match in Dashboard query)
    const memos = [
        { title: "Room Check Required", content: "Check steam iron damage in Room 201", date: todayStr },
        { title: "Inventory Delivery", content: "Food supplies and amenities delivered at 3 PM", date: todayStr },
        { title: "New Staff Interview", content: "B1 Lounge interview scheduled for 4 PM", date: todayStr }
    ];
    for (const m of memos) {
        const id = `memo_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        batch.set(doc(db, 'memos', id), {
            ...m,
            createdAt: Timestamp.now(),
            updatedAt: Timestamp.now()
        });
    }

    // 3. Schedules (using STRING date and ID as store)
    const schedules = [
        { worker: "Seok-yun Jang", store: "hotel", startTime: "09:00", endTime: "18:00", memo: "Morning Shift", date: todayStr },
        { worker: "Yu-ran Kong", store: "gukbap", startTime: "10:00", endTime: "21:00", memo: "Floor Management", date: todayStr },
        { worker: "In-ae Park", store: "lounge6", startTime: "18:00", endTime: "02:00", memo: "Bartender", date: todayStr },
        { worker: "Aran Kim", store: "loungeb1", startTime: "14:00", endTime: "22:00", memo: "Lounge Manager", date: todayStr }
    ];
    for (const s of schedules) {
        const id = `shift_${s.store}_${s.date}_${s.worker}`;
        batch.set(doc(db, 'schedules', id), {
            ...s,
            updatedAt: Timestamp.now()
        });
    }

    await batch.commit();
    console.log("Seeding complete!");
}

async function run() {
    try {
        await clearCollections();
        await seedData();
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

run();
