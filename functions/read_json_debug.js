const fs = require('fs');

try {
    const data = fs.readFileSync('functions/yanolja_res.json', 'utf16le');
    const json = JSON.parse(data);
    
    function findImages(obj, path = '') {
        if (!obj || typeof obj !== 'object') return;
        
        if (obj.type === 'PRODUCT_ITEM' && obj.productItem) {
            const p = obj.productItem;
            console.log(`Hotel: ${p.title}`);
            console.log(`  Path: ${path}`);
            console.log(`  Fields: ${Object.keys(p).join(', ')}`);
            if (p.thumbnail) console.log(`  Thumbnail: ${p.thumbnail}`);
            if (p.imageUrl) console.log(`  ImageUrl: ${p.imageUrl}`);
            if (p.image) console.log(`  Image: ${JSON.stringify(p.image)}`);
            return;
        }
        
        for (const key in obj) {
            findImages(obj[key], path + '.' + key);
        }
    }
    
    findImages(json);
} catch (e) {
    console.error(e);
}
