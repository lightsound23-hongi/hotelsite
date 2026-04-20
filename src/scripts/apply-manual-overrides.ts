import * as fs from 'fs';
import * as path from 'path';

const manualOverrides: Record<string, [number, number]> = {
    "spot-1": [35.8147, 127.1526], // Hanok Village Center (Taezoro)
    "spot-2": [35.8151, 127.1493], // Gyeonggijeon
    "spot-3": [35.8133, 127.1492], // Jeondong Cathedral
    "spot-4": [35.8146, 127.1558], // Omokdae
    "spot-5": [35.8136, 127.1476], // Pungnammun
    "spot-7": [35.8118, 127.1578], // Jeonju Hyanggyo
    "spot-8": [35.8126, 127.1478], // Nambu Market
    "spot-13": [35.8188, 127.1441], // Gaeksa
    "spot-14": [35.8155, 127.1462], // Jeolla Gamyoung
    "spot-19": [35.8158, 127.1508], // Choi Myeong-hee Literature Museum
    "spot-20": [35.8160, 127.1515], // Gyodong Art Center
    "spot-21": [35.8152, 127.1515], // Crafts Exhibition Center
    "spot-23": [35.8163, 127.1518], // Seungkwangjae
};

const mapDataPath = path.resolve('src/lib/firebase/mapData.ts');
let content = fs.readFileSync(mapDataPath, 'utf8');

for (const [id, pos] of Object.entries(manualOverrides)) {
    const regex = new RegExp(`({ id: "${id}",[^]*?position: )\\[[0-9.-]+, [0-9.-]+\\]`, 'g');
    content = content.replace(regex, `$1[${pos[0]}, ${pos[1]}]`);
}

fs.writeFileSync(mapDataPath, content);
console.log("Applied manual coordinate overrides successfully!");
