import { db } from "./config";
import {
    collection,
    query,
    where,
    onSnapshot,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    getDoc,
    Timestamp,
    orderBy,
    serverTimestamp,
    getDocs,
} from "firebase/firestore";
import { getBusinessDateString } from "@/lib/utils/businessDay";

export interface POSCategory {
    id: string;
    name: string;
    parentId?: string;
    order: number;
}

export interface POSMenuItem {
    id: string;
    categoryId: string;
    name: string;
    price: number;
    isSoldOut: boolean;
}

export interface POSTable {
    firestoreId?: string;
    id: string;
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
    orderId?: string | null;
}

export interface POSOrderItem {
    menuId: string;
    name: string;
    price: number;
    quantity: number;
    createdAt: Date;
}

export interface POSOrder {
    id: string;
    tableId: string;
    items: POSOrderItem[];
    totalAmount: number;
    status: "active" | "paid" | "cancelled";
    createdAt: Date;
    memo?: string;
    discount?: {
        type: 'amount' | 'percent';
        value: number;
        reason?: string;
    };
}

export const subscribeCategories = (callback: (cats: POSCategory[]) => void) => {
    return onSnapshot(
        query(collection(db, "pos_bunker_categories"), orderBy("order", "asc")),
        (snapshot) => {
            callback(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as POSCategory)));
        }
    );
};

export const subscribeMenu = (callback: (items: POSMenuItem[]) => void) => {
    return onSnapshot(
        collection(db, "pos_bunker_menu"),
        (snapshot) => {
            callback(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as POSMenuItem)));
        }
    );
};

export const subscribeTables = (callback: (tables: POSTable[]) => void) => {
    return onSnapshot(
        collection(db, "pos_bunker_tables"),
        (snapshot) => {
            callback(snapshot.docs.map(d => ({
                firestoreId: d.id,
                ...d.data()
            } as POSTable)));
        }
    );
};

export const subscribeActiveOrders = (callback: (orders: POSOrder[]) => void) => {
    return onSnapshot(
        query(collection(db, "pos_bunker_orders"), where("status", "==", "active")),
        (snapshot) => {
            callback(snapshot.docs.map(d => {
                const data = d.data();
                return {
                    id: d.id,
                    ...data,
                    createdAt: data.createdAt?.toDate() || new Date()
                } as POSOrder;
            }));
        }
    );
};

export const createOrder = async (table: POSTable, item: POSMenuItem) => {
    const orderData = {
        tableId: table.id,
        tableFirestoreId: table.firestoreId,
        items: [{
            menuId: item.id,
            name: item.name,
            price: item.price,
            quantity: 1,
            createdAt: new Date()
        }],
        totalAmount: item.price,
        status: "active",
        createdAt: serverTimestamp()
    };
    const docRef = await addDoc(collection(db, "pos_bunker_orders"), orderData);
    if (table.firestoreId) {
        await updateDoc(doc(db, "pos_bunker_tables", table.firestoreId), { orderId: docRef.id });
    }
    return docRef.id;
};

// ── getDoc 기반으로 수정 (결제 오류의 원인이었던 where("__name__") 쿼리 제거) ──

export const addOrderItem = async (orderId: string, item: POSMenuItem) => {
    const orderRef = doc(db, "pos_bunker_orders", orderId);
    const snapshot = await getDoc(orderRef);
    if (!snapshot.exists()) return;
    const order = snapshot.data() as POSOrder;
    const items = [...order.items];
    const existing = items.find(i => i.menuId === item.id);
    if (existing) {
        existing.quantity += 1;
    } else {
        items.push({
            menuId: item.id,
            name: item.name,
            price: item.price,
            quantity: 1,
            createdAt: new Date()
        });
    }
    const totalAmount = items.reduce((sum, i) => sum + (i.price * i.quantity), 0);
    await updateDoc(orderRef, { items, totalAmount });
};

export const updateItemQuantity = async (orderId: string, menuId: string, delta: number) => {
    const orderRef = doc(db, "pos_bunker_orders", orderId);
    const snapshot = await getDoc(orderRef);
    if (!snapshot.exists()) return;
    const order = snapshot.data() as POSOrder;
    const items = [...order.items];
    const idx = items.findIndex(i => i.menuId === menuId);
    if (idx > -1) {
        items[idx].quantity = Math.max(1, items[idx].quantity + delta);
        const totalAmount = items.reduce((sum, i) => sum + (i.price * i.quantity), 0);
        await updateDoc(orderRef, { items, totalAmount });
    }
};

export const removeOrderItem = async (orderId: string, menuId: string) => {
    const orderRef = doc(db, "pos_bunker_orders", orderId);
    const snapshot = await getDoc(orderRef);
    if (!snapshot.exists()) return;
    const order = snapshot.data() as POSOrder;
    const items = order.items.filter(i => i.menuId !== menuId);
    const totalAmount = items.reduce((sum, i) => sum + (i.price * i.quantity), 0);
    await updateDoc(orderRef, { items, totalAmount });
};

export const completePayment = async (
    orderId: string,
    tableFirestoreId: string,
    memo: string = "",
    paymentMethod: 'card' | 'cash' = 'card',
    discount?: { type: 'amount' | 'percent', value: number }
) => {
    const orderRef = doc(db, "pos_bunker_orders", orderId);
    const snapshot = await getDoc(orderRef);
    if (!snapshot.exists()) throw new Error("주문을 찾을 수 없습니다.");
    const order = snapshot.data() as POSOrder;

    const finalAmount = discount
        ? (discount.type === 'percent'
            ? Math.round(order.totalAmount * (1 - discount.value / 100))
            : Math.max(0, order.totalAmount - discount.value))
        : order.totalAmount;

    const discountAmount = order.totalAmount - finalAmount;
    const businessDate = getBusinessDateString();

    const orderUpdate: Record<string, any> = {
        status: "paid",
        paidAt: serverTimestamp(),
        memo,
        paymentMethod,
        finalAmount,
        discountAmount,
    };
    if (discount !== undefined) orderUpdate.discount = discount;

    const saleRecord: Record<string, any> = {
        orderId,
        tableId: order.tableId,
        totalAmount: order.totalAmount,
        finalAmount,
        discountAmount,
        items: order.items,
        paidAt: serverTimestamp(),
        paymentMethod,
        memo,
        businessDate,
        isManual: false,
    };
    if (discount !== undefined) saleRecord.discount = discount;

    // 1. 주문 완료 처리
    await updateDoc(orderRef, orderUpdate);

    // 2. 테이블 초기화
    if (tableFirestoreId) {
        await updateDoc(doc(db, "pos_bunker_tables", tableFirestoreId), { orderId: null });
    }

    // 3. 매출 기록 저장
    await addDoc(collection(db, "pos_bunker_sales"), saleRecord);
};

// 주문 취소 (결제 없이 테이블 정리)
export const cancelOrder = async (orderId: string, tableFirestoreId: string) => {
    await updateDoc(doc(db, "pos_bunker_orders", orderId), {
        status: "cancelled",
        cancelledAt: serverTimestamp()
    });
    if (tableFirestoreId) {
        await updateDoc(doc(db, "pos_bunker_tables", tableFirestoreId), { orderId: null });
    }
};

// 수동 매출 직접 추가 (POS 거치지 않고 강제 등록)
export const addManualSale = async ({
    tableId,
    amount,
    paymentMethod,
    memo,
    businessDate,
    items,
}: {
    tableId: string;
    amount: number;
    paymentMethod: 'card' | 'cash';
    memo: string;
    businessDate: string;
    items?: { name: string; price: number; quantity: number }[];
}) => {
    await addDoc(collection(db, "pos_bunker_sales"), {
        orderId: `manual_${Date.now()}`,
        tableId,
        totalAmount: amount,
        finalAmount: amount,
        discountAmount: 0,
        items: items && items.length > 0 ? items : [{ name: '수동 입력', price: amount, quantity: 1 }],
        paidAt: serverTimestamp(),
        paymentMethod,
        memo,
        businessDate,
        isManual: true,
    });
};

export const updateOrderMemo = async (orderId: string, memo: string) => {
    await updateDoc(doc(db, "pos_bunker_orders", orderId), { memo });
};
