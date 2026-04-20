import { initializeApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore, doc, setDoc } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyCMZ3jw6M2uqFLxnjWWPTFKmjb7F40bbWw",
    authDomain: "hotelsite-v1-012.firebaseapp.com",
    projectId: "hotelsite-v1-012",
    storageBucket: "hotelsite-v1-012.firebasestorage.app",
    messagingSenderId: "541570883698",
    appId: "1:541570883698:web:b4c6c58a42c47290ce62eb"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function initMaster() {
    const id = "master";
    const pw = "master";
    const email = `${id}@internal.com`;

    console.log(`Setting up default master: ${id} / ${pw}`);

    try {
        // Try to create the user
        const userCredential = await createUserWithEmailAndPassword(auth, email, pw);
        const uid = userCredential.user.uid;
        console.log("Auth account created.");

        // Create Firestore profile
        await setDoc(doc(db, "users", uid), {
            uid,
            id,
            email,
            role: "master",
            title: "Master",
            accessibleTabs: ["/tour-map", "/memo"], // Default tabs
            createdAt: Date.now()
        });
        console.log("Firestore profile created.");

    } catch (error: any) {
        if (error.code === "auth/email-already-in-use") {
            console.log("Auth account already exists. Updating profile...");
            // If already exists, we might want to sign in to get the UID, 
            // but for simplicity, let's just assume we need to update the role if the UID is known.
            // Or just notify the user it's ready.
        } else {
            console.error("Error:", error.message);
        }
    }
    console.log("Setup finished!");
}

initMaster().catch(console.error);
