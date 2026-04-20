import { db } from "./config";
import {
    collection,
    addDoc,
    getDocs,
    deleteDoc,
    doc,
    updateDoc,
    query,
    orderBy,
    serverTimestamp,
    Timestamp,
    onSnapshot,
    limit,
    getDoc
} from "firebase/firestore";

export interface Memo {
    id: string;
    content: string;
    date?: string; // yyyy-MM-dd
    completed: boolean;
    status: 'todo' | 'in-progress' | 'done';
    priority: 'low' | 'medium' | 'high';
    tags: string[];
    assignee?: string;
    assigneeId?: string;
    createdAt: any;
    updatedAt: any;
    subTasks?: { id: string; text: string; completed: boolean }[];
    taskType?: 'instruction' | 'report';
}

export const addMemo = async (
    content: string, 
    date: string = "", 
    priority: 'high' | 'medium' | 'low' = 'medium', 
    assignee: string = "", 
    assigneeId: string = "", 
    tags: string[] = [],
    subTasks: { id: string; text: string; completed: boolean }[] = [],
    taskType: 'instruction' | 'report' = 'instruction'
) => {
    if (!content.trim()) return null;
    try {
        const docRef = await addDoc(collection(db, "memos"), {
            content,
            date: date || null,
            completed: false,
            status: 'todo',
            priority,
            assignee: assignee || null,
            assigneeId: assigneeId || null,
            tags,
            subTasks,
            taskType,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });
        return docRef.id;
    } catch (error) {
        console.error("Error adding memo:", error);
        throw error;
    }
};

export const getRecentMemos = (callback: (memos: Memo[]) => void, limitCount = 5) => {
    const q = query(
        collection(db, "memos"),
        orderBy("createdAt", "desc"),
        limit(limitCount)
    );

    return onSnapshot(q, (snapshot) => {
        const memos = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        })) as Memo[];
        callback(memos);
    });
};

export const deleteMemo = async (id: string) => {
    try {
        await deleteDoc(doc(db, "memos", id));
    } catch (error) {
        console.error("Error deleting memo:", error);
        throw error;
    }
};

export const updateSubTaskStatus = async (memoId: string, subTaskId: string, completed: boolean) => {
    const memoRef = doc(db, "memos", memoId);
    const memoSnap = await getDoc(memoRef);
    if (!memoSnap.exists()) return;

    const data = memoSnap.data() as Memo;
    const subTasks = data.subTasks || [];
    const updatedSubTasks = subTasks.map(st => 
        st.id === subTaskId ? { ...st, completed } : st
    );

    await updateDoc(memoRef, { subTasks: updatedSubTasks });
};

export const updateMemo = async (
    id: string, 
    content: string, 
    date?: string, 
    priority?: 'low' | 'medium' | 'high', 
    assignee?: string,
    assigneeId?: string,
    status?: 'todo' | 'in-progress' | 'done',
    tags?: string[],
    subTasks?: { id: string; text: string; completed: boolean }[],
    taskType?: 'instruction' | 'report'
) => {
    try {
        const updateData: any = {
            content,
            date: date || null,
            updatedAt: serverTimestamp()
        };
        if (priority) updateData.priority = priority;
        if (assignee !== undefined) updateData.assignee = assignee;
        if (assigneeId !== undefined) updateData.assigneeId = assigneeId;
        if (status) updateData.status = status;
        if (tags) updateData.tags = tags;
        if (subTasks) updateData.subTasks = subTasks;
        if (taskType) updateData.taskType = taskType;

        await updateDoc(doc(db, "memos", id), updateData);
    } catch (error) {
        console.error("Error updating memo:", error);
        throw error;
    }
};

export const toggleMemoCompletion = async (id: string, completed: boolean) => {
    try {
        await updateDoc(doc(db, "memos", id), {
            completed,
            updatedAt: serverTimestamp()
        });
    } catch (error) {
        console.error("Error toggling memo completion:", error);
        throw error;
    }
};

export const updateMemoStatus = async (id: string, status: 'todo' | 'in-progress' | 'done') => {
    try {
        await updateDoc(doc(db, "memos", id), {
            status,
            completed: status === 'done',
            updatedAt: serverTimestamp()
        });
    } catch (error) {
        console.error("Error updating memo status:", error);
        throw error;
    }
};

export const getMemosRealtime = (callback: (memos: Memo[]) => void) => {
    const q = query(collection(db, "memos"), orderBy("createdAt", "desc"));
    return onSnapshot(q, (snapshot) => {
        const memos = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        })) as Memo[];
        callback(memos);
    });
};
