import { db } from "./config";
import { doc, getDoc, setDoc, collection, getDocs, query, where, deleteDoc } from "firebase/firestore";

export type UserRole = "master" | "admin" | "manager" | "staff";

export interface UserProfile {
    uid: string;
    id: string; // Simple ID (e.g., user01)
    email: string; // user01@internal.com
    role: UserRole;
    title: string; // Master, Staff, Manager, etc.
    storeId?: string;
    accessibleTabs: string[]; // List of paths they can see
    displayName?: string;
    memo?: string;
    createdAt?: number;
}

export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
    const docRef = doc(db, "users", uid);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
        return docSnap.data() as UserProfile;
    }
    return null;
};

export const saveUserProfile = async (profile: UserProfile) => {
    await setDoc(doc(db, "users", profile.uid), profile);
};

export const updateUserProfile = async (uid: string, data: Partial<UserProfile>) => {
    const docRef = doc(db, "users", uid);
    await setDoc(docRef, data, { merge: true });
};

export const getAllUsers = async (): Promise<UserProfile[]> => {
    const querySnapshot = await getDocs(collection(db, "users"));
    return querySnapshot.docs.map(doc => doc.data() as UserProfile);
};

export const deleteUserProfile = async (uid: string) => {
    await deleteDoc(doc(db, "users", uid));
};

export const createAdminAccount = async (data: any, idToken: string) => {
    const response = await fetch('https://asia-northeast3-hotelsite-v1-012.cloudfunctions.net/adminCreateUser', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify(data)
    });
    return response.json();
};
