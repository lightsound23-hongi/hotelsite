// Utility functions for hotel data management

export const normalizeHotelName = (name: string) => {
    if (!name) return '';
    let normalized = name
        .normalize('NFC')
        .replace(/YAJA/ig, '야자')
        .replace(/★.*?★|\[.*?\]|\(.*?\)|【.*?】/g, '')
        .replace(/[^\wㄱ-ㅎ가-힣0-9]/g, '')
        .replace(/\s+/g, '');

    const noise = [
        '호텔', '모텔', '게스트하우스', '리조트', '펜션', '유스호텔', '호스텔', '스테이',
        '신축', '본점', '전주시', '전주'
    ];
    
    let result = normalized;
    const sortedNoise = [...noise].sort((a, b) => b.length - a.length);
    sortedNoise.forEach(word => {
        result = result.replace(new RegExp(word, 'g'), '');
    });

    if (result.length < 2) {
        return normalized.toLowerCase();
    }

    return result.toLowerCase();
};

export const getThumbnail = (item: any): string => {
    if (!item) return '';
    let url = item.thumbnail || (item.imageUrl && (typeof item.imageUrl === 'string' ? item.imageUrl : item.imageUrl[0])) || 
              (item.images && item.images[0]) || item.image || '';
    
    if (url && typeof url === 'object' && 'url' in url) url = url.url;
    if (typeof url === 'string' && url.startsWith('//')) url = 'https:' + url;
    
    return typeof url === 'string' ? url : '';
};

export const getHotelFallback = (name: string): string => {
    // 24 curated/guaranteed working Unsplash IDs for hotels, resorts, and luxury stays
    const fallbacks = [
        "1566073771259-6a8506099945", // Pool
        "1582719478250-c89cae4df85b", // Bedroom
        "1542314831-068cd1dbfeeb", // Exterior
        "1571896349842-33c89424de2d", // Resort
        "1520250497591-112f2f40a3f4", // Tropical
        "1590073242677-3473001e930a", // Modern Exterior
        "1564501049412-61c2a3083791", // Reception
        "1551882547-fa4fa53036d7", // Lounge
        "1549294413-26f195af7393", // Infinity Pool
        "1578683015236-98393c3f4e9b", // Suite
        "1512918728675-ed5a9ecdebfd", // Classic Hotel
        "1611892440504-42a792e3408c", // Spa
        "1560448204-e02f11c3d0e2", // Terrace
        "1618773928121-c32242e63f39", // Contemporary
        "1596394516093-501ba68a046e", // Dining
        "1496417263034-38ec4f0b665a", // Skyline View
        "1566665797739-1674de7a421a", // Lobby
        "1535827844046-bb9b3978a735", // Ocean View
        "1560662105-3005278d3024", // Bathroom
        "1544124491-569d6652c804", // Cozy Room
        "1506059612743-dd97a3950a49", // Courtyard
        "1455583204247-06254a434b95", // Night Exterior
        "1529290130-1051566eb204", // Hallway
        "1614394026213-95e23c091924"  // Garden
    ];
    
    // Improved hashing (FNV-1a hybrid) to minimize collisions
    let hash = 2166136261;
    if (name) {
        for (let i = 0; i < name.length; i++) {
            hash ^= name.charCodeAt(i);
            hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
        }
    }
    
    const index = Math.abs(hash) % fallbacks.length;
    return `https://images.unsplash.com/photo-${fallbacks[index]}?auto=format&fit=crop&w=800&q=80`;
};
