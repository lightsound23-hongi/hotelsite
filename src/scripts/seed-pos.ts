import { db } from "../lib/firebase/config";
import { collection, doc, setDoc, addDoc, getDocs, deleteDoc } from "firebase/firestore";

async function seed() {
    console.log("Cleaning up existing data...");
    const catSnap = await getDocs(collection(db, "pos_bunker_categories"));
    for (const d of catSnap.docs) await deleteDoc(d.ref);
    
    const menuSnap = await getDocs(collection(db, "pos_bunker_menu"));
    for (const d of menuSnap.docs) await deleteDoc(d.ref);

    console.log("Seeding categories...");
    const categories = [
        { id: "alcohol", name: "주류", order: 0 },
        { id: "beer", name: "맥주", parentId: "alcohol", order: 0 },
        { id: "soju", name: "소주", parentId: "alcohol", order: 1 },
        { id: "whiskey", name: "위스키", parentId: "alcohol", order: 2 },
        { id: "snacks", name: "안주", order: 1 },
        { id: "cheese", name: "치즈 & 과일", parentId: "snacks", order: 0 },
        { id: "fried", name: "튀김류", parentId: "snacks", order: 1 },
        { id: "meals", name: "식사", order: 2 }
    ];

    for (const cat of categories) {
        await setDoc(doc(db, "pos_bunker_categories", cat.id), cat);
    }

    console.log("Seeding menu items...");
    const menuItems = [
        { name: "카스 (병)", price: 5000, categoryId: "beer", active: true },
        { name: "테라 (병)", price: 5000, categoryId: "beer", active: true },
        { name: "아사히 (생)", price: 8000, categoryId: "beer", active: true },
        { name: "기네스 (캔)", price: 9000, categoryId: "beer", active: true },
        { name: "참이슬", price: 5000, categoryId: "soju", active: true },
        { name: "처음처럼", price: 5000, categoryId: "soju", active: true },
        { name: "진로 이즈 백", price: 5000, categoryId: "soju", active: true },
        { name: "발렌타인 12년 (Shot)", price: 12000, categoryId: "whiskey", active: true },
        { name: "맥캘란 12년 (Shot)", price: 15000, categoryId: "whiskey", active: true },
        { name: "모듬 치즈 플래터", price: 25000, categoryId: "cheese", active: true },
        { name: "계절 모듬 과일", price: 30000, categoryId: "cheese", active: true },
        { name: "브리치즈 구이", price: 18000, categoryId: "cheese", active: true },
        { name: "트러플 감자튀김", price: 12000, categoryId: "fried", active: true },
        { name: "치킨 가라아게", price: 18000, categoryId: "fried", active: true },
        { name: "버팔로 윙 & 스틱", price: 20000, categoryId: "fried", active: true },
        { name: "해물 라면", price: 8000, categoryId: "meals", active: true },
        { name: "김치 볶음밥", price: 12000, categoryId: "meals", active: true }
    ];

    for (const item of menuItems) {
        await addDoc(collection(db, "pos_bunker_menu"), item);
    }

    console.log("Seed complete!");
    process.exit(0);
}

seed();
