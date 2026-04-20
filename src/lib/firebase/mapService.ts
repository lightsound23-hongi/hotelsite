import { db } from "./config";
import { collection, getDocs, setDoc, doc, deleteDoc, writeBatch } from "firebase/firestore";
import { MapMarker } from "./mapData";

const COLLECTION_NAME = "map_markers";

export const getMapMarkers = async (): Promise<MapMarker[]> => {
    try {
        const querySnapshot = await getDocs(collection(db, COLLECTION_NAME));
        if (querySnapshot.empty) return [];
        return querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as MapMarker));
    } catch (error) {
        console.error("Error fetching map markers:", error);
        return [];
    }
};

export const saveMapMarkers = async (markers: MapMarker[]) => {
    try {
        const batch = writeBatch(db);
        markers.forEach(marker => {
            const docRef = doc(db, COLLECTION_NAME, marker.id);
            batch.set(docRef, marker);
        });
        await batch.commit();
        console.log("Markers saved successfully");
    } catch (error) {
        console.error("Error saving map markers:", error);
        throw error;
    }
};

export const updateSingleMarker = async (marker: MapMarker) => {
    try {
        await setDoc(doc(db, COLLECTION_NAME, marker.id), marker);
    } catch (error) {
        console.error("Error updating marker:", error);
        throw error;
    }
};

export const deleteMarker = async (id: string) => {
    try {
        await deleteDoc(doc(db, COLLECTION_NAME, id));
    } catch (error) {
        console.error("Error deleting marker:", error);
        throw error;
    }
};
