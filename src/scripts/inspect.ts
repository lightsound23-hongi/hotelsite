import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";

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

async function checkSpecificDocs() {
    const ids = ['hotel_2026-03-23', 'gukbap_2026-03-23', 'lounge6_2026-03-23', 'loungeb1_2026-03-23'];

    for (const id of ids) {
        const docRef = doc(db, 'stores', id);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
            console.log(`Found ${id}: ${JSON.stringify(snap.data())}`);
        } else {
            console.log(`MISSING ${id}`);
        }
    }
    process.exit(0);
}

checkSpecificDocs();
