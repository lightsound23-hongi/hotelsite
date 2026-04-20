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

async function seedMaster() {
    const id = "master";
    const pw = "master";
    const email = `${id}@internal.com`;

    try {
        console.log(`Creating master user: ${email}...`);
        const userCredential = await createUserWithEmailAndPassword(auth, email, pw);
        const { uid } = userCredential.user;

        const profile = {
            uid,
            id,
            email,
            role: "master",
            title: "MASTER",
            accessibleTabs: [
                '/main/', '/stores/hotel/', '/stores/gukbap/',
                '/stores/lounge6/', '/stores/loungeb1/', '/event/',
                '/calendar/', '/contacts/', '/tour-map/',
                '/price-comparison/', '/memo/', '/messenger/', '/settings/admin/'
            ],
            createdAt: Date.now()
        };

        await setDoc(doc(db, "users", uid), profile);
        console.log("Master user created successfully!");
    } catch (error: any) {
        if (error.code === 'auth/email-already-in-use') {
            console.log("Master user already exists in Auth.");
        } else {
            console.error("Error creating master user:", error);
        }
    }
}

seedMaster();
