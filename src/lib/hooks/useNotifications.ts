"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { db } from "@/lib/firebase/config";
import { 
    collection, 
    query, 
    where, 
    onSnapshot 
} from "firebase/firestore";

export function useNotifications() {
    const { user } = useAuth();
    const [unreadCount, setUnreadCount] = useState(0);

    useEffect(() => {
        if (!user) return;

        // Query for notifications where user is in recipientUids 
        // and their specific recipient object has read: false
        const q = query(
            collection(db, "notifications"),
            where("recipientUids", "array-contains", user.uid)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const unread = snapshot.docs.filter(doc => {
                const data = doc.data();
                const myStatus = data.recipients?.find((r: any) => r.uid === user.uid);
                return myStatus && !myStatus.read;
            });
            setUnreadCount(unread.length);
        });

        return () => unsubscribe();
    }, [user]);

    return { unreadCount };
}
