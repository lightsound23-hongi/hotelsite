import { db } from "../lib/firebase/config";
import { 
    collection, 
    addDoc, 
    getDocs, 
    query, 
    where, 
    deleteDoc, 
    Timestamp,
    writeBatch,
    doc
} from "firebase/firestore";

const categories = [
    { name: "주류 (Whiskey/Spirits)", order: 1 },
    { name: "안주 (Latin & Tapas)", order: 2 },
    { name: "음료", order: 3 }
];

const menuItems = [
    { category: "주류 (Whiskey/Spirits)", name: "발베니 12년 더블우드", price: 15000 },
    { category: "주류 (Whiskey/Spirits)", name: "맥캘란 12년 셰리오크", price: 16000 },
    { category: "주류 (Whiskey/Spirits)", name: "글렌피딕 15년", price: 18000 },
    { category: "주류 (Whiskey/Spirits)", name: "조니워커 블루라벨", price: 35000 },
    { category: "주류 (Whiskey/Spirits)", name: "호세 쿠엘보 (Shot)", price: 8000 },
    { category: "안주 (Latin & Tapas)", name: "트러플 광어 세비체", price: 22000 },
    { category: "안주 (Latin & Tapas)", name: "비프 엠파나다 (3pcs)", price: 18000 },
    { category: "안주 (Latin & Tapas)", name: "감바스 알 아히요 & 바게트", price: 20000 },
    { category: "안주 (Latin & Tapas)", name: "하몽 이베리코 & 치즈 플래터", price: 32000 },
    { category: "안주 (Latin & Tapas)", name: "나초 그란데", price: 15000 }
];

async function seed() {
    console.log("Starting Bunker Lounge POS Seeding...");

    // 1. Clear existing POS data
    const collections = ["pos_bunker_categories", "pos_bunker_menu", "pos_bunker_tables", "pos_bunker_sales"];
    for (const colName of collections) {
        const snapshot = await getDocs(collection(db, colName));
        const batch = writeBatch(db);
        snapshot.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        console.log(`Cleared ${colName}`);
    }

    // 2. Add Categories
    const categoryMap: Record<string, string> = {};
    for (const cat of categories) {
        const docRef = await addDoc(collection(db, "pos_bunker_categories"), cat);
        categoryMap[cat.name] = docRef.id;
    }
    console.log("Added Categories");

    // 3. Add Menu items
    for (const item of menuItems) {
        await addDoc(collection(db, "pos_bunker_menu"), {
            ...item,
            categoryId: categoryMap[item.category],
            isSoldOut: false
        });
    }
    console.log("Added Menu Items");

    // 4. Add Tables (1 to 10)
    for (let i = 1; i <= 10; i++) {
        await addDoc(collection(db, "pos_bunker_tables"), {
            id: i.toString(),
            name: `${i}번`,
            x: ((i - 1) % 5) * 20, // 5 per row
            y: Math.floor((i - 1) / 5) * 40,
            width: 18,
            height: 35
        });
    }
    console.log("Added Tables");

    // 5. Generate dummy sales data (1 month)
    const startDate = new Date(2026, 2, 15); // March 15
    const endDate = new Date(2026, 3, 15); // April 15 (Today)
    
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        const isWeekend = d.getDay() === 5 || d.getDay() === 6;
        const baseSales = isWeekend ? 1800000 : 800000;
        const randomSales = Math.floor(Math.random() * (isWeekend ? 700000 : 400000));
        const totalDaySales = baseSales + randomSales;

        // Create multiple sales entries per day between 18:00 and 02:00
        let currentSales = 0;
        while (currentSales < totalDaySales) {
            const saleAmount = 30000 + Math.floor(Math.random() * 150000);
            currentSales += saleAmount;

            const hour = [18, 19, 20, 21, 22, 23, 0, 1][Math.floor(Math.random() * 8)];
            const minute = Math.floor(Math.random() * 60);
            const saleDate = new Date(d);
            saleDate.setHours(hour, minute);
            if (hour < 6) saleDate.setDate(saleDate.getDate() + 1);

            await addDoc(collection(db, "pos_bunker_sales"), {
                totalAmount: saleAmount,
                paidAt: Timestamp.fromDate(saleDate),
                items: [], // Simplified for dummy
                tableId: Math.floor(Math.random() * 10 + 1).toString(),
                paymentMethod: "card"
            });
        }
        console.log(`Generated sales for ${formatDate(d)}: ${totalDaySales.toLocaleString()}원`);
    }

    console.log("Seeding complete!");
    process.exit(0);
}

function formatDate(date: Date) {
    return date.toISOString().split('T')[0];
}

seed().catch(console.error);
