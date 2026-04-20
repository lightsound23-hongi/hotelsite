import { initializeApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";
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

async function seedAdmin() {
    const id = "admin1";
    const pw = "admin1234";
    const email = `${id}@internal.com`;

    try {
        console.log(`Creating admin user: ${email}...`);
        const userCredential = await createUserWithEmailAndPassword(auth, email, pw);
        const { uid } = userCredential.user;

        const profile = {
            uid,
            id,
            email,
            role: "admin",
            title: "총지배인",
            accessibleTabs: [
                "/main",
                "/stores/hotel",
                "/stores/gukbap",
                "/stores/lounge6",
                "/stores/loungeb1",
                "/event",
                "/contacts",
                "/tour-map",
                "/memo",
                "/settings/admin",
                "/messenger"
            ],
            createdAt: Date.now()
        };

        await setDoc(doc(db, "users", uid), profile);
        console.log("Admin user created successfully!");
    } catch (error: any) {
        if (error.code === 'auth/email-already-in-use') {
            console.log("Admin user already exists in Auth.");
        } else {
            console.error("Error creating admin user:", error);
        }
    }
}

seedAdmin();
