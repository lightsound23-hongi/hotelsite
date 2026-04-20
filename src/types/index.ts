export type StoreId = 'hotel' | 'gukbap' | 'lounge6' | 'loungeb1';

export interface StoreData {
    id: string;
    storeId: StoreId;
    date: any; // Firestore Timestamp
    sales: number;
    details: any; // Can be a string message or specific data object
    updatedAt: any;
}

export interface StoreGoal {
    storeId: StoreId;
    monthlyGoal: number;
    peakSeasonWeight: number; // e.g. 1.2
    updatedAt: any;
}

export interface ErrorLog {
    id: string;
    storeId: StoreId;
    message: string;
    timestamp: any;
    row?: number;
    col?: string;
    fileName: string;
}
