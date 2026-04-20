/**
 * Simple geocoding implementation for Korean addresses.
 * In a production app, use Kakao/Naver Maps API for high accuracy.
 * For this demo, we use OpenStreetMap's Nominatim with fallback coordinates.
 */

export async function geocodeAddress(address: string): Promise<[number, number] | null> {
    if (!address) return null;

    try {
        // To improve accuracy for Jeonju, we append "Jeonju City" in Korean if not present
        const searchQuery = address.includes("전주") ? address : `전주시 ${address}`; // Functional check for Korean city name
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`;

        const response = await fetch(url, {
            headers: {
                'User-Agent': 'JeonjuTourMapApp/1.0' // OpenStreetMap requires a User-Agent
            }
        });
        const data = await response.json();

        if (data && data.length > 0) {
            return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
        }

        // Fallback: If it's a known Jeonju keyword, provide approximate coordinates
        if (address.includes("한옥마을")) return [35.8147, 127.1527]; // Hanok Village
        if (address.includes("경기전")) return [35.8174, 127.1492]; // Gyeonggijeon Shrine
        if (address.includes("덕진공원")) return [35.8454, 127.1214]; // Deokjin Park
        if (address.includes("전동성당")) return [35.8133, 127.1493]; // Jeondong Cathedral

        return null;
    } catch (error) {
        console.error("Geocoding failed:", error);
        return null;
    }
}
