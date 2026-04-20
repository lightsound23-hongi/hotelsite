import * as fs from 'fs';
import * as path from 'path';
import { INITIAL_MAP_DATA, MapMarker } from "../lib/firebase/mapData";

async function delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function geocodeAddress(address: string): Promise<[number, number] | null> {
    if (!address) return null;

    try {
        // More specific query for road name addresses
        const searchQuery = address.includes("Jeonju") ? address : `Jeonju ${address}`;
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`;

        const response = await fetch(url, {
            headers: {
                'User-Agent': 'JeonjuTourMapApp/1.1'
            }
        });
        const data = await response.json() as any[];

        if (data && data.length > 0) {
            return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
        }
        return null;
    } catch (error) {
        console.error(`Geocoding failed for ${address}:`, error);
        return null;
    }
}

async function startGeocoding() {
    console.log("Starting geocoding for all markers...");
    const updatedMarkers: MapMarker[] = [];

    console.log(`Processing ${INITIAL_MAP_DATA.length} markers...`);

    for (const marker of INITIAL_MAP_DATA) {
        if (!marker.address || marker.id === 'hotel-center') {
            console.log(`Skipping ${marker.name} (no address or special marker)`);
            updatedMarkers.push(marker);
            continue;
        }

        console.log(`Geocoding: ${marker.name} (${marker.address})...`);
        const coords = await geocodeAddress(marker.address);

        if (coords) {
            console.log(`  -> Found: ${coords[0]}, ${coords[1]}`);
            updatedMarkers.push({
                ...marker,
                position: coords
            });
        } else {
            console.log(`  !! Failed to geocode ${marker.name}. Using original position.`);
            updatedMarkers.push(marker);
        }

        // Nominatim rate limit: 1 request per second
        await delay(1100);
    }

    // Update mapData.ts file
    const mapDataPath = path.resolve('src/lib/firebase/mapData.ts');
    let content = fs.readFileSync(mapDataPath, 'utf8');

    // Replace the entire INITIAL_MAP_DATA array in the file
    const startTag = "export const INITIAL_MAP_DATA: MapMarker[] = [";
    const endTag = "];";
    const startIndex = content.indexOf(startTag);
    const endIndex = content.lastIndexOf(endTag);

    if (startIndex !== -1 && endIndex !== -1) {
        const prefix = content.substring(0, startIndex + startTag.length);
        const suffix = content.substring(endIndex);

        // Format the markers for the TS file
        const formattedMarkers = updatedMarkers.map(m => {
            const lines = [
                `    {`,
                `        id: "${m.id}",`,
                `        name: "${m.name}",`,
                `        position: [${m.position[0]}, ${m.position[1]}],`,
                `        type: "${m.type}",`,
                `        category: "${m.category}",`,
                `        address: "${m.address}",`,
                `        description: "${m.description || ''}"`,
                m.phone ? `        , phone: "${m.phone}"` : '',
                `    }`
            ].filter(line => line !== '').join('\n');
            return lines;
        }).join(',\n');

        const newContent = `${prefix}\n${formattedMarkers}\n${suffix}`;
        fs.writeFileSync(mapDataPath, newContent);
        console.log("\nUpdated mapData.ts with new coordinates!");
    } else {
        console.error("Could not find INITIAL_MAP_DATA array in mapData.ts");
    }

    console.log("Geocoding complete!");
}

startGeocoding().catch(console.error);
