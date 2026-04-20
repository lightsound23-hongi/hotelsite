import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { getFirestore, doc, setDoc } from "firebase/firestore";
import { firebaseConfig } from "./config";

/**
 * Creates a new Firebase Auth user and saves their profile to Firestore
 */
export const adminCreateUser = async (id: string, pw: string, metadata: any) => {
    const email = `${id}@internal.com`;
    const tempAppName = `temp-admin-${id}-${Date.now()}`;

    const tempApp = initializeApp(firebaseConfig, tempAppName);
    const tempAuth = getAuth(tempApp);
    const tempDb = getFirestore(tempApp);

    try {
        const userCredential = await createUserWithEmailAndPassword(tempAuth, email, pw);
        const uid = userCredential.user.uid;

        // Save profile to Firestore
        await setDoc(doc(tempDb, 'users', uid), {
            ...metadata,
            email: email,
            createdAt: new Date().toISOString(),
        });

        await signOut(tempAuth);
        return uid;
    } finally {
        await deleteApp(tempApp);
    }
};
