import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, setDoc, deleteDoc, writeBatch } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyCMZ3jw6M2uqFLxnjWWPTFKmjb7F40bbWw",
    authDomain: "hotelsite-v1-012.firebaseapp.com",
    projectId: "hotelsite-v1-012",
    storageBucket: "hotelsite-v1-012.firebasestorage.app",
    messagingSenderId: "541570883698",
    appId: "1:541570883698:web:b4c6c58a42c47290ce62eb"
};

import { INITIAL_MAP_DATA } from "../lib/firebase/mapData";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function forceSeed() {
    console.log("Starting force seed...");
    const COLLECTION_NAME = "map_markers";
    const snap = await getDocs(collection(db, COLLECTION_NAME));

    console.log(`Found ${snap.size} old markers. Deleting...`);
    const batch = writeBatch(db);
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
    console.log("Old markers cleared.");

    console.log(`Adding ${INITIAL_MAP_DATA.length} new markers...`);
    for (let i = 0; i < INITIAL_MAP_DATA.length; i += 500) {
        const b = writeBatch(db);
        const chunk = INITIAL_MAP_DATA.slice(i, i + 500);
        chunk.forEach(m => {
            const ref = doc(db, COLLECTION_NAME, m.id);
            b.set(ref, m);
        });
        await b.commit();
        console.log(`Committed chunk ${i / 500 + 1}`);
    }
    console.log("Force seed complete!");
}

forceSeed().catch(console.error);
