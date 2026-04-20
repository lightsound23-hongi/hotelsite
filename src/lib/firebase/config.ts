import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

export const firebaseConfig = {
  apiKey: "AIzaSyCMZ3jw6M2uqFLxnjWWPTFKmjb7F40bbWw",
  authDomain: "hotelsite-v1-012.firebaseapp.com",
  projectId: "hotelsite-v1-012",
  storageBucket: "hotelsite-v1-012.firebasestorage.app",
  messagingSenderId: "541570883698",
  appId: "1:541570883698:web:b4c6c58a42c47290ce62eb"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);
const auth = getAuth(app);
const storage = getStorage(app);

export const googleMapsApiKey = "AIzaSyBQWnNIdSFcdnHl9SRA4r9ufWKKaz_70Dk";
export { app, db, auth, storage };
