import * as fs from 'fs';
import * as path from 'path';

const addressUpdates: Record<string, string> = {
    "store-dessert39": "전북특별자치도 전주시 완산구 전주객사5길 30-1",
    "store-bodram": "전북특별자치도 전주시 완산구 새터로 120",
    "spot-1": "전북특별자치도 전주시 완산구 기린대로 99",
    "spot-2": "전북특별자치도 전주시 완산구 태조로 44",
    "spot-3": "전북특별자치도 전주시 완산구 태조로 51",
    "spot-4": "전북특별자치도 전주시 완산구 기린대로 55",
    "spot-5": "전북특별자치도 전주시 완산구 풍남문3길 1",
    "spot-7": "전북특별자치도 전주시 완산구 향교길 139",
    "spot-8": "전북특별자치도 전주시 완산구 풍남문1길 19-3",
    "spot-9": "전북특별자치도 전주시 덕진구 권삼득로 390",
    "spot-10": "전북특별자치도 전주시 덕진구 소리로 68",
    "spot-11": "전북특별자치도 전주시 덕진구 번영로 462-45",
    "spot-12": "전북특별자치도 전주시 덕진구 동부대로 680",
    "spot-13": "전북특별자치도 전주시 완산구 충경로 59",
    "spot-14": "전북특별자치도 전주시 완산구 전라감영로 55",
    "spot-15": "전북특별자치도 전주시 완산구 전주천동로 20",
    "spot-16": "전북특별자치도 전주시 완산구 서학로 95",
    "spot-18": "전북특별자치도 전주시 완산구 동문길 33-20",
    "spot-19": "전북특별자치도 전주시 완산구 최명희길 20",
    "spot-20": "전북특별자치도 전주시 완산구 최명희길 25",
    "spot-21": "전북특별자치도 전주시 완산구 태조로 15",
    "spot-22": "전북특별자치도 전주시 완산구 경기전길 93",
    "spot-23": "전북특별자치도 전주시 완산구 최명희길 28",
    "spot-31": "전북특별자치도 전주시 완산구 쑥고개로 249",
    "spot-32": "전북특별자치도 전주시 완산구 쑥고개로 259",
    "spot-33": "전북특별자치도 전주시 덕진구 구렛들1길 46",
    "spot-34": "전북특별자치도 전주시 완산구 백제대로 306",
    "spot-35": "전북특별자치도 전주시 덕진구 소리로 31",
    "spot-52": "전북특별자치도 전주시 완산구 어진길 119",
    "spot-53": "전북특별자치도 전주시 완산구 전주객사2길 22",
    "spot-55": "전북특별자치도 전주시 완산구 동문길 88"
};

const mapDataPath = path.resolve('src/lib/firebase/mapData.ts');
let content = fs.readFileSync(mapDataPath, 'utf8');

for (const [id, addr] of Object.entries(addressUpdates)) {
    const regex = new RegExp(`({ id: "${id}",[^]*?address: ")[^"]+(")`, 'g');
    content = content.replace(regex, `$1${addr}$2`);
}

fs.writeFileSync(mapDataPath, content);
console.log("Updated addresses in mapData.ts successfully!");
