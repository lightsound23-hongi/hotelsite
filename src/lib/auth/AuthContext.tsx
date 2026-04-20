"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";

import {
    getAuth,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signOut,
    User as FirebaseUser
} from "firebase/auth";
import { app } from "@/lib/firebase/config";
import { getUserProfile, UserProfile, UserRole } from "@/lib/firebase/userService";

interface AuthContextType {
    isLoggedIn: boolean;
    user: FirebaseUser | null;
    profile: UserProfile | null;
    loading: boolean;
    login: (email: string, pw: string) => Promise<boolean>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const auth = getAuth(app);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<FirebaseUser | null>(null);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
            setLoading(true);
            if (fbUser) {
                setUser(fbUser);
                const userProfile = await getUserProfile(fbUser.uid);
                setProfile(userProfile);
            } else {
                setUser(null);
                setProfile(null);
                // Allow /tour-map/public/ and /map/ to be accessed without login
                const isPublicPath = pathname === "/login/" || 
                                   pathname === "/tour-map/public/" || 
                                   pathname === "/map/" ||
                                   pathname === "/map";
                
                if (!isPublicPath) {
                    router.push("/login/");
                }
            }
            setLoading(false);
        });

        return () => unsubscribe();
    }, [pathname, router]);

    const login = async (id: string, pw: string) => {
        const testAccounts: Record<string, { title: string, role: string }> = {
            'master': { title: 'MASTER', role: 'master' },
            'admin1': { title: '마스터', role: 'master' },
            'admin2': { title: '호텔 매니저', role: 'admin' },
            'admin3': { title: '식당 매니저', role: 'manager' },
            'admin4': { title: '라운지 매니저', role: 'manager' },
            'admin5': { title: 'VIP 매니저', role: 'manager' },
        };

        try {
            const loginEmail = id.includes("@") ? id : `${id}@internal.com`;
            try {
                await signInWithEmailAndPassword(auth, loginEmail, pw);
            } catch (error: any) {
                // In Firebase v9+, auth/invalid-credential is used for both not-found and wrong-password.
                // If it's one of our predefined test accounts, we can try to create it IF we think it hasn't been created.
                // However, if creation fails with email-already-in-use, it means the password provided just didn't match.
                if (testAccounts[id] && (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential' || error.code === 'auth/invalid-email')) {
                    try {
                        const { createUserWithEmailAndPassword } = await import("firebase/auth");
                        const { saveUserProfile } = await import("@/lib/firebase/userService");

                        const userCredential = await createUserWithEmailAndPassword(auth, loginEmail, pw);
                        const config = testAccounts[id];

                        await saveUserProfile({
                            uid: userCredential.user.uid,
                            id: id,
                            email: loginEmail,
                            role: config.role as any,
                            title: config.title,
                            displayName: config.title,
                            accessibleTabs: config.role === 'master' ? [
                                '/main/', '/stores/hotel/', '/stores/gukbap/',
                                '/stores/lounge6/', '/stores/loungeb1/', '/event/',
                                '/calendar/', '/contacts/', '/tour-map/',
                                '/price-comparison/', '/memo/', '/messenger/', '/settings/admin/'
                            ] : [
                                '/main/', '/stores/hotel/', '/stores/gukbap/',
                                '/stores/lounge6/', '/stores/loungeb1/', '/event/',
                                '/calendar/', '/contacts/', '/tour-map/',
                                '/price-comparison/', '/memo/', '/messenger/'
                            ],
                            createdAt: Date.now()
                        });
                    } catch (createError: any) {
                        if (createError.code === 'auth/email-already-in-use') {
                            // User exists, so the initial signIn failing means the password was wrong.
                            throw new Error("Invalid password for existing test account.");
                        }
                        throw createError;
                    }
                } else {
                    throw error;
                }
            }
            router.push("/main/");
            
            // Trigger background price update after successful login
            fetch('/api/update-prices', { method: 'POST' }).catch(err => console.error("Price update trigger failed:", err));
            
            return true;
        } catch (error) {
            console.error("Login Error:", error);
            return false;
        }
    };

    const logout = async () => {
        await signOut(auth);
        router.push("/login/");
    };

    const isLoggedIn = !!user;

    return (
        <AuthContext.Provider value={{ isLoggedIn, user, profile, loading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};
