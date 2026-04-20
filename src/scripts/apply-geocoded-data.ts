import * as fs from 'fs';
import * as path from 'path';

const geocodedData: Record<string, [number, number]> = {
    "spot-1": [35.8131, 127.1612],
    "spot-2": [35.8150, 127.1516],
    "spot-3": [35.8154, 127.1512],
    "spot-5": [35.8139, 127.1480],
    "spot-6": [35.8131, 127.1612],
    "spot-7": [35.8126, 127.1568],
    "spot-8": [35.8139, 127.1480],
    "spot-10": [35.8584, 127.1445],
    "spot-11": [35.8704, 127.0538],
    "spot-12": [35.8501, 127.1624],
    "spot-13": [35.8190, 127.1492],
    "spot-14": [35.8161, 127.1471],
    "spot-16": [35.8097, 127.1515],
    "spot-17": [35.8097, 127.1515],
    "spot-18": [35.8185, 127.1509],
    "spot-19": [35.8164, 127.1516],
    "spot-20": [35.8164, 127.1516],
    "spot-21": [35.8154, 127.1512],
    "spot-22": [35.8158, 127.1507],
    "spot-23": [35.8167, 127.1514],
    "spot-24": [35.8202, 127.1428],
    "spot-25": [35.8129, 127.1439],
    "spot-27": [35.8454, 127.1207],
    "spot-28": [35.8454, 127.1207],
    "spot-31": [35.8026, 127.1091],
    "spot-32": [35.8012, 127.0932],
    "spot-33": [35.8594, 127.1006],
    "spot-34": [35.8077, 127.1216],
    "spot-35": [35.8584, 127.1445],
    "spot-36": [35.7978, 127.1229],
    "spot-37": [35.8240, 127.1411],
    "spot-38": [35.8185, 127.1509],
    "spot-40": [35.8161, 127.1471],
    "spot-41": [35.8128, 127.0895],
    "spot-42": [35.8467, 127.1337],
    "spot-43": [35.7952, 127.1043],
    "spot-44": [35.8131, 127.1612],
    "spot-45": [35.7943, 127.1743],
    "spot-47": [35.7833, 127.1273],
    "spot-52": [35.8166, 127.1481],
    "spot-53": [35.8180, 127.1411],
    "spot-55": [35.8183, 127.1492],
    // Fallbacks for general address
    "spot-48": [35.8122, 127.1197],
    "spot-49": [35.8122, 127.1197],
    "spot-50": [35.8122, 127.1197],
    "spot-51": [35.8122, 127.1197],
    "spot-54": [35.8122, 127.1197]
};

const mapDataPath = path.resolve('src/lib/firebase/mapData.ts');
let content = fs.readFileSync(mapDataPath, 'utf8');

for (const [id, pos] of Object.entries(geocodedData)) {
    const regex = new RegExp(`({ id: "${id}",[^]*?position: \\[[0-9.-]+, [0-9.-]+\\],)`, 'g');
    const replacement = `$1`.replace(/position: \[[0-9.-]+, [0-9.-]+\],/, `position: [${pos[0]}, ${pos[1]}],`);

    // Simpler regex to target exactly the position after the id
    const searchStr = new RegExp(`({ id: "${id}",[^}]*?position: )\\[[0-9.-]+, [0-9.-]+\\]`, 'g');
    content = content.replace(searchStr, `$1[${pos[0]}, ${pos[1]}]`);
}

fs.writeFileSync(mapDataPath, content);
console.log("Updated mapData.ts successfully!");
