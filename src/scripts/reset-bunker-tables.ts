import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, deleteDoc, doc, addDoc, setDoc } from "firebase/firestore";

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

async function resetTables() {
    console.log("Starting table reset...");
    
    // 1. Delete all tables
    const tableSnap = await getDocs(collection(db, "pos_bunker_tables"));
    console.log(`Found ${tableSnap.size} tables to delete.`);
    for (const d of tableSnap.docs) {
        await deleteDoc(doc(db, "pos_bunker_tables", d.id));
        console.log(`Deleted table ${d.id}`);
    }

    // 2. Add 10 tables with exact grid coordinates (5 columns)
    const gridStep = 40;
    const cardW = 200; // Grid-aligned width
    const cardH = 240; // Grid-aligned height
    const gap = 40;
    const startX = 40;
    const startY = 40;
    const cols = 5;

    for (let i = 0; i < 10; i++) {
        const id = (i + 1).toString();
        const col = i % cols;
        const row = Math.floor(i / cols);
        
        const x = startX + col * (cardW + gap);
        const y = startY + row * (cardH + gap);

        await addDoc(collection(db, "pos_bunker_tables"), {
            id,
            name: `${id}번 테이블`,
            x,
            y,
            width: 1,
            height: 1,
            orderId: null
        });
        console.log(`Added table T${id} at ${x}, ${y}`);
    }

    // 3. Reset config
    await setDoc(doc(db, "pos_bunker_config", "layout"), {
        cardSize: 100,
        updatedAt: new Date()
    }, { merge: true });

    console.log("Reset complete!");
}

resetTables().catch(console.error);
