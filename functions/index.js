const { onRequest } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();
const axios = require('axios');
const cheerio = require('cheerio');
const puppeteer = require('puppeteer-core');
const chromium = require('@sparticuz/chromium');

// --- Shared Search Helpers ---

const normalizeHotelName = (name) => {
    if (!name) return '';
    return name.replace(/\s+/g, '').replace(/\[.*?\]/g, '').replace(/\(.*?\)/g, '').trim();
};

// Heuristic: Check if an array looks like a list of hotels (has ID and Name, not just filter codes)
const isValidHotelList = (arr) => {
    if (!Array.isArray(arr) || arr.length === 0) return false;
    const first = arr[0];
    if (!first || typeof first !== 'object') return false;
    
    const keys = Object.keys(first);
    // Yeogiotte specific: meta/room structure or specific meta id/name
    const hasMeta = keys.includes('meta');
    const hasRoom = keys.includes('room');
    const hasName = keys.some(k => ['name', 'accommodationName', 'title'].includes(k));
    const hasPrice = keys.some(k => k.toLowerCase().includes('price'));
    
    const isFilter = (keys.includes('code') && keys.includes('label')) || 
                   (keys.includes('code') && keys.includes('type') && keys.length < 6);
    
    return (hasMeta && hasRoom) || (hasName && hasPrice && !isFilter);
};

const findAccommodations = (obj, depth = 0) => {
    if (!obj || typeof obj !== 'object' || depth > 20) return null;
    
    // Prioritize likely Yeogiotte paths
    if (obj.accommodationsData && Array.isArray(obj.accommodationsData)) return obj.accommodationsData;
    if (obj.domesticList && obj.domesticList.body && Array.isArray(obj.domesticList.body.items)) return obj.domesticList.body.items;

    if (Array.isArray(obj)) {
        if (isValidHotelList(obj)) return obj;
        for (const item of obj) {
            const res = findAccommodations(item, depth + 1);
            if (res) return res;
        }
    } else {
        if (obj.dehydratedState?.queries) {
            for (const q of obj.dehydratedState.queries) {
                const data = q.state?.data;
                const found = findAccommodations(data, depth + 1);
                if (found) return found;
            }
        }

        for (const key in obj) {
            if (['filters', 'categories', 'regions', 'sorts', 'options', 'analytics', 'tracking'].includes(key)) continue;
            const res = findAccommodations(obj[key], depth + 1);
            if (res) return res;
        }
    }
    return null;
};

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';

/**
 * Recursive helper to extract PRODUCT_ITEM from Yanolja response
 */
function extractYanoljaItems(obj, items = []) {
    if (!obj || typeof obj !== 'object') return items;

    // Check if this object itself looks like a hotel item
    const isHotelItem = (o) => {
        const hasId = !!(o.id || o.accommodationNo || o.hotelNo);
        const hasName = !!(o.title || o.name || o.accommodationName);
        const hasPrice = !!(o.price || o.displayPrice || o.discountPrice || (o.prices && o.prices.length > 0));
        return hasId && hasName && hasPrice;
    };

    let p = null;
    if (obj.type === 'PRODUCT_ITEM' || obj.type === 'AD_ITEM') {
        p = obj.productItem || obj.data || obj;
    } else if (isHotelItem(obj) && !obj.type) {
        // Direct hotel object without type wrapper
        p = obj;
    }

    if (p) {
        let price = 0;
        if (p.prices && Array.isArray(p.prices)) {
            let targetPrice = p.prices.find(pr => pr.infoText && pr.infoText.includes('숙박')) || p.prices[0];
            if (targetPrice) {
                price = targetPrice.discountPrice || targetPrice.originPrice || targetPrice.price || 0;
            }
        }
        if (!price || price === 0) {
            price = p.displayPrice?.stay?.price ||
                p.displayPrice?.price ||
                p.price?.stay?.price ||
                p.price?.price ||
                p.discountPrice ||
                p.originPrice || 0;
        }
        if (typeof price === 'string') {
            price = parseInt(price.replace(/[^0-9]/g, '')) || 0;
        }

        const id = String(p.id || p.accommodationNo || p.hotelNo);
        
        // Extract real link from action.web or fallback to standardized format
        let originalUrl = `https://www.yanolja.com/hotels/${id}`;
        if (p.action && p.action.web && p.action.web.startsWith('http')) {
            originalUrl = p.action.web;
        }

        // Robust thumbnail extraction
        const getThumbnail = (obj) => {
            const raw = obj.thumbnail || obj.thumbnailUrl || obj.image || obj.imageUrl || (obj.images && obj.images[0]) || obj.rawUrl;
            if (!raw) return '';
            if (typeof raw === 'string') return raw;
            if (typeof raw === 'object') {
                if (raw.url) return raw.url;
                if (raw.thumbnailUrl) return raw.thumbnailUrl;
                if (raw.imageUrl) return raw.imageUrl;
            }
            return '';
        };

        // Avoid duplicates in the same search result
        if (id && !items.find(existing => existing.id === id)) {
            items.push({
                id: id,
                name: p.title || p.name || p.accommodationName || '이름 없음',
                category: p.category || p.categoryName || '숙소',
                rating: parseFloat(p.review?.score || p.reviewScore || p.rating || 0),
                reviewCount: parseInt(String(p.review?.count || p.reviewCount || p.reviewCount || 0).replace(/,/g, '')) || 0,
                price: price,
                thumbnail: getThumbnail(p) || getThumbnail(obj),
                originalUrl: originalUrl,
                provider: 'yanolja'
            });
        }
    }

    for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
            if (typeof obj[key] === 'object' && key !== 'prices' && key !== 'action') {
                extractYanoljaItems(obj[key], items);
            }
        }
    }
    return items;
}

/**
 * Shared Internal Yanolja Search
 */
async function searchYanoljaInternal(keyword, checkInDate, checkOutDate, adults = 2, maxResults = 30) {
    const searchKeyword = keyword || '전주 호텔';
    const searchPageUrl = `https://nol.yanolja.com/search/${encodeURIComponent(searchKeyword)}`;
    const checkIn = checkInDate || new Date().toISOString().split('T')[0];
    const checkOut = checkOutDate || new Date(Date.now() + 86400000).toISOString().split('T')[0];

    try {
        const preRes = await axios.get(searchPageUrl, {
            headers: { 'user-agent': USER_AGENT },
            timeout: 10000,
            validateStatus: () => true
        });

        const setCookie = preRes.headers['set-cookie'];
        let cookieHeader = '';
        if (setCookie) {
            cookieHeader = Array.isArray(setCookie) ? setCookie.map(c => c.split(';')[0]).join('; ') : setCookie.split(';')[0];
        }

        const getPayload = (pageNumber) => ({
            keyword: searchKeyword,
            filters: [{ key: 'AVAILABLE_ONLY', code: 'AVAILABLE_ONLY' }],
            sort: 'RECOMMEND',
            category: 'LOCAL_ACCOMMODATION',
            userLocation: {
                latitude: 35.8211,
                longitude: 127.1480,
                locationType: 'DEFAULT',
                locationTime: Math.floor(Date.now() / 1000)
            },
            localAccommodation: {
                checkInDate: checkIn,
                checkOutDate: checkOut,
                capacityAdults: parseInt(adults),
                childrenAges: []
            },
            globalAccommodation: {
                checkInDate: checkIn,
                checkOutDate: checkOut,
                rooms: [{ capacityAdults: parseInt(adults), childrenAges: [] }]
            },
            extraInfo: { availableTabKeys: ['LOCAL_ACCOMMODATION'] },
            page: pageNumber
        });

        const fetchPage = async (pageNumber) => {
            return axios.post('https://nol.yanolja.com/discovery/api/list/universal-search/v1/list', getPayload(pageNumber), {
                headers: {
                    'content-type': 'application/json',
                    'referer': searchPageUrl,
                    'user-agent': USER_AGENT,
                    'cookie': cookieHeader,
                    'Accept': 'application/json, text/plain, */*',
                    'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
                    'Origin': 'https://www.yanolja.com'
                },
                timeout: 15000,
                validateStatus: () => true
            });
        };

        let currentPage = 1;
        let hasMore = true;
        const resultsMap = new Map();

        while (resultsMap.size < maxResults && hasMore && currentPage <= 20) {
            console.log(`[Yanolja Internal] Fetching page ${currentPage} (Current count: ${resultsMap.size} / Target: ${maxResults})`);
            const res = await fetchPage(currentPage);
            
            if (res.status !== 200) {
                console.error(`[Yanolja Internal] API Error ${res.status} at page ${currentPage}`);
                break;
            }

            const pageItems = extractYanoljaItems(res.data);
            if (pageItems.length === 0) {
                // Fallback only on first page if no items found at all
                if (currentPage === 1 && preRes.data) {
                    try {
                        const $ = cheerio.load(preRes.data);
                        const nextData = $('#__NEXT_DATA__').html();
                        if (nextData) {
                            const parsed = JSON.parse(nextData);
                            const pageProps = parsed.props?.pageProps || {};
                            const found = findAccommodations(pageProps);
                            if (found && found.length > 0) {
                                found.forEach(item => {
                                    const id = String(item.id || item.accommodationNo || item.hotelNo);
                                    if (id && !resultsMap.has(id)) {
                                        let price = 0;
                                        if (item.displayPrice?.stay?.price) price = item.displayPrice.stay.price;
                                        else if (item.price) price = item.price;
                                        
                                        resultsMap.set(id, {
                                            id: id,
                                            name: item.title || item.name || item.accommodationName || '이름 없음',
                                            category: item.category || '숙소',
                                            price: typeof price === 'string' ? parseInt(price.replace(/[^0-9]/g, '')) : price,
                                            thumbnail: item.thumbnail || item.image || item.thumbnailUrl || (item.images && item.images[0]) || '',
                                            rating: parseFloat(item.rating || item.reviewScore || 0),
                                            reviewCount: parseInt(String(item.reviewCount || 0).replace(/,/g, '')),
                                            provider: 'yanolja',
                                            originalUrl: item.action?.web || `https://nol.yanolja.com/stay/domestic/${id}`
                                        });
                                    }
                                });
                            }
                        }
                    } catch (err) {
                        console.error('[Yanolja Internal] Fallback failed:', err.message);
                    }
                }
                hasMore = false;
            } else {
                pageItems.forEach(item => {
                    if (!resultsMap.has(item.id)) {
                        resultsMap.set(item.id, item);
                    }
                });
                
                // If we get items, keep going until we hit maxResults or a hard page limit
                currentPage++;
                
                // If the total items found across pages doesn't grow, we might be stuck
                if (pageItems.length === 0) {
                    hasMore = false;
                }
            }
        }

        return Array.from(resultsMap.values());
    } catch (error) {
        console.error('[Yanolja Internal] Fatal error:', error.message);
        return [];
    }
}

exports.yanolja = onRequest({
    cors: true,
    timeoutSeconds: 30,
    memory: '1GiB',
    region: 'asia-northeast3'
}, async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }

    const body = req.method === 'POST' ? req.body : req.query;
    const { keyword, checkInDate, checkOutDate, adults = 2, limit = 30 } = body;
    const maxResults = parseInt(limit) || 30;

    const allItems = await searchYanoljaInternal(keyword, checkInDate, checkOutDate, adults, maxResults);
    res.status(200).json({ items: allItems.slice(0, maxResults), provider: 'yanolja' });
});



/**
 * Shared helper to fetch Yeogiotte data using Puppeteer (Bypass 403)
 */
async function fetchYeogiWithPuppeteer(keyword, checkIn, checkOut) {
    const searchUrl = `https://www.yeogi.com/domestic-accommodations?keyword=${encodeURIComponent(keyword)}&checkIn=${checkIn}&checkOut=${checkOut}`;
    let browser = null;
    
    try {
        console.log(`[Yeogi Puppeteer] Starting scrape for: ${keyword}`);
        
        const isLocal = process.env.FUNCTIONS_EMULATOR === 'true' || process.env.NODE_ENV === 'development';
        
        browser = await puppeteer.launch({
            args: chromium.args,
            defaultViewport: chromium.defaultViewport,
            executablePath: isLocal 
                ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' // Common Windows path
                : await chromium.executablePath(),
            headless: chromium.headless,
            ignoreHTTPSErrors: true,
        });

        const page = await browser.newPage();
        
        // Optimize performance: block unnecessary resources
        await page.setRequestInterception(true);
        page.on('request', (req) => {
            const resourceType = req.resourceType();
            if (['image', 'font', 'stylesheet', 'media'].includes(resourceType)) {
                req.abort();
            } else {
                req.continue();
            }
        });

        await page.setUserAgent(USER_AGENT);
        await page.setExtraHTTPHeaders({
            'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
        });

        // Navigate and wait for the data script tag
        await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
        
        const nextDataJson = await page.evaluate(() => {
            const el = document.getElementById('__NEXT_DATA__');
            return el ? el.textContent : null;
        });

        if (!nextDataJson) {
            throw new Error('Failed to find __NEXT_DATA__ in page');
        }

        const data = JSON.parse(nextDataJson);
        const pageProps = data.props?.pageProps || {};
        const accommodations = findAccommodations(pageProps) || [];
        
        console.log(`[Yeogi Puppeteer] Found ${accommodations.length} items`);
        if (accommodations.length > 0) {
            console.log(`[Yeogi Puppeteer] First item keys: ${Object.keys(accommodations[0]).join(', ')}`);
        }

        const items = accommodations.map(acc => {
            const meta = acc.meta || acc;
            const room = acc.room || {};
            const stay = room.stay || room;
            const priceInfo = stay.price || acc.price || {};

            const name = meta.name || meta.title || meta.displayName || 'Unknown Hotel';
            if (!name || name.includes('추천순')) return null;

            let price = priceInfo.discountPrice || priceInfo.totalPrice || priceInfo.price || 0;
            if (typeof price === 'string') price = parseInt(price.replace(/[^0-9]/g, '')) || 0;

            const id = meta.id || acc.id || acc.accommodationId || acc.hotelNo || Math.random().toString(36).substr(2, 9);
            const image = (meta.images && meta.images[0]) || (meta.newImages && meta.newImages[0]) || meta.thumbnailUrl || '';
            const rating = (meta.review && meta.review.rate) || meta.rating || 0;

            return {
                id: String(id),
                name,
                category: meta.grade || meta.categoryName || '숙소',
                rating: Number(rating),
                reviewCount: parseInt((meta.review && meta.review.count) || meta.reviewCount || 0),
                price: Number(price),
                thumbnail: image,
                originalUrl: `https://www.yeogi.com/domestic-accommodations/${id}?checkIn=${checkIn}&checkOut=${checkOut}`,
                provider: 'yeogiotte'
            };
        }).filter(item => item && item.price > 0);

        return items;
    } catch (error) {
        console.error(`[Yeogi Puppeteer] Error: ${error.message}`);
        throw error;
    } finally {
        if (browser) await browser.close();
    }
}

exports.yeogi = onRequest({
    cors: true,
    timeoutSeconds: 120, // Increase for reliable browser launch
    memory: '2GiB',      // Use 2GiB as standard for Puppeteer
    region: 'asia-northeast3'
}, async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }

    const body = req.method === 'POST' ? req.body : req.query;
    const { keyword, checkInDate, checkOutDate } = body;
    const searchKeyword = keyword || '전주 호텔';
    const checkIn = checkInDate || new Date().toISOString().split('T')[0];
    const checkOut = checkOutDate || new Date(Date.now() + 86400000).toISOString().split('T')[0];

    try {
        const items = await fetchYeogiWithPuppeteer(searchKeyword, checkIn, checkOut);
        res.status(200).json({ items, provider: 'yeogiotte' });
    } catch (error) {
        res.status(200).json({ items: [], error: error.message, provider: 'yeogiotte' });
    }
});

/**
 * Scheduled Function: Daily automated price tracking for favorites
 * Runs every day at 02:00 AM KST
 */
exports.dailyFavoritePriceUpdate = onSchedule({
    schedule: '5 3 * * *',   // 매일 새벽 3:05 AM KST (POS 동기화 이후)
    timeZone: 'Asia/Seoul',
    memory: '2GiB',
    timeoutSeconds: 540,
    region: 'asia-northeast3',
}, async (event) => {
    console.log('[Daily Automation] Starting daily price update for favorites...');
    await performDailyPriceUpdate(true);
});

/**
 * Admin: Manual trigger for favorite price update
 */
exports.manualFavoritePriceUpdate = onRequest({
    cors: true,
    region: 'asia-northeast3'
}, async (req, res) => {
    console.log('[Manual Automation] Manually triggering price update...');
    try {
        await performDailyPriceUpdate();
        res.status(200).json({ success: true, message: 'Price update completed successfully.' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

async function performDailyPriceUpdate(force = false) {
    const todayStr = new Date().toISOString().split('T')[0];
    
    if (!force) {
        // Check if already updated today to prevent redundant calls on multiple logins
        const statusDoc = await db.collection('system_status').doc('last_price_update').get();
        if (statusDoc.exists) {
            const lastUpdate = statusDoc.data().date;
            if (lastUpdate === todayStr) {
                console.log(`[Automation] Price already updated today (${todayStr}). Skipping.`);
                return;
            }
        }
    }

    // Update the status first to 'processing' or current date to lock
    await db.collection('system_status').doc('last_price_update').set({
        date: todayStr,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // 1. Get all unique favorited hotel names (Favorites and Price Tracking are integrated now)
    const favSnapshot = await db.collection('hotel_favorites').get();
    const hotelNames = [...new Set(favSnapshot.docs.map(doc => doc.data().hotelName))];

    if (hotelNames.length === 0) {
        console.log('[Daily Automation] No favorites found. Skipping.');
        return;
    }

    console.log(`[Daily Automation] Found ${hotelNames.length} unique hotels in favorites.`);

    const checkIn = new Date().toISOString().split('T')[0];
    const checkOut = new Date(Date.now() + 86400000).toISOString().split('T')[0];

    let successCount = 0;
    let failCount = 0;

    for (const name of hotelNames) {
        console.log(`[Daily Automation] Tracking price for: ${name}`);

        try {
            const yItems = await searchYanoljaInternal(name, checkIn, checkOut, 2, 15);
            const normalizedTarget = normalizeHotelName(name);

            // 정확 매칭 → 포함 매칭 → 첫번째 결과 순으로 시도
            const bestMatch =
                yItems.find(it => it.name === name) ||
                yItems.find(it => normalizeHotelName(it.name) === normalizedTarget) ||
                yItems.find(it => normalizeHotelName(it.name).includes(normalizedTarget) || normalizedTarget.includes(normalizeHotelName(it.name))) ||
                yItems[0];

            if (bestMatch && bestMatch.price > 0) {
                // 썸네일 업데이트 (placeholder면 교체)
                if (bestMatch.thumbnail && !bestMatch.thumbnail.includes('unsplash')) {
                    const favDocs = await db.collection('hotel_favorites')
                        .where('hotelName', '==', name)
                        .get();
                    for (const favDoc of favDocs.docs) {
                        const cur = favDoc.data().thumbnail;
                        if (!cur || cur.includes('unsplash') || cur !== bestMatch.thumbnail) {
                            await favDoc.ref.update({
                                thumbnail: bestMatch.thumbnail,
                                updatedAt: admin.firestore.FieldValue.serverTimestamp()
                            });
                        }
                    }
                }

                // price_history 저장
                await db.collection('price_history').add({
                    hotelName: bestMatch.name,
                    price: bestMatch.price,
                    rating: bestMatch.rating || 0,
                    reviewCount: bestMatch.reviewCount || 0,
                    checkIn,
                    checkOut,
                    isWeekend: [0, 6].includes(new Date(checkIn).getDay()),
                    searchedAt: admin.firestore.FieldValue.serverTimestamp(),
                    userId: 'system-automation',
                    provider: 'yanolja'
                });

                console.log(`[Daily Automation] ✓ ${name} → ₩${bestMatch.price.toLocaleString()}`);
                successCount++;
            } else {
                console.warn(`[Daily Automation] No price found for: ${name}`);
                failCount++;
            }
        } catch (e) {
            console.error(`[Daily Automation] ✗ Error for ${name}:`, e.message);
            failCount++;
            // 개별 호텔 실패해도 다음 호텔 계속 진행
        }
    }
    console.log(`[Daily Automation] Done. Success: ${successCount}, Failed: ${failCount}`);
}

/**
 * Scheduled: 매일 새벽 3시 벙커 POS → 대시보드 자동 동기화 (KST 기준)
 */
exports.dailyBunkerPosSync = onSchedule({
    schedule: '0 3 * * *',
    timeZone: 'Asia/Seoul',
    memory: '256MiB',
    timeoutSeconds: 120,
    region: 'asia-northeast3',
}, async (event) => {
    console.log('[BunkerSync] Starting scheduled POS sync at 3 AM KST...');

    const snapshot = await db.collection('pos_bunker_sales').get();
    const dailySales = {};

    snapshot.docs.forEach(docSnap => {
        const data = docSnap.data();
        let dateStr = null;

        if (data.businessDate) {
            dateStr = data.businessDate;
        } else if (data.paidAt) {
            const d = data.paidAt.toDate();
            if (d.getHours() < 3) d.setDate(d.getDate() - 1);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            dateStr = `${y}-${m}-${day}`;
        }

        if (dateStr) {
            const amount = data.finalAmount ?? data.totalAmount ?? 0;
            dailySales[dateStr] = (dailySales[dateStr] || 0) + amount;
        }
    });

    const batch = db.batch();

    for (const [dateStr, totalAmount] of Object.entries(dailySales)) {
        const [y, m, day] = dateStr.split('-').map(Number);
        const date = new Date(y, m - 1, day);
        const id = `loungeb1_${dateStr}`;
        const docRef = db.collection('stores').doc(id);

        batch.set(docRef, {
            id,
            storeId: 'loungeb1',
            date: admin.firestore.Timestamp.fromDate(date),
            sales: totalAmount,
            details: 'POS 시스템 자동 동기화',
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
    }

    await batch.commit();
    console.log(`[BunkerSync] Done. Synced ${Object.keys(dailySales).length} days.`);
});

/**
 * Scheduled: Daily sync health check (04:00 KST).
 * Reads sync_status/latest (PMS) + sync_status/semplus (POS) and writes a record
 * to sync_alerts/{YYYY-MM-DD} when either is missing or older than 24h.
 * Informational only — actual syncing happens via the Chrome extension at 03:00 KST.
 *
 * Deploy:
 *   firebase deploy --only functions:dailySyncHealthCheck
 */
exports.dailySyncHealthCheck = onSchedule({
    schedule: '0 4 * * *',
    timeZone: 'Asia/Seoul',
    memory: '256MiB',
    timeoutSeconds: 60,
    region: 'asia-northeast3',
}, async (event) => {
    console.log('[SyncHealth] Running at 04:00 KST...');

    const now = Date.now();
    const STALE_MS = 24 * 60 * 60 * 1000; // 24h

    const todayStr = (() => {
        // KST date
        const d = new Date(now + 9 * 60 * 60 * 1000);
        return d.toISOString().split('T')[0];
    })();

    const issues = [];

    const evaluate = async (docId, label) => {
        const snap = await db.collection('sync_status').doc(docId).get();
        if (!snap.exists) {
            issues.push({ source: label, severity: 'missing', message: `sync_status/${docId} doc does not exist` });
            return;
        }
        const data = snap.data() || {};
        const syncedAt = data.syncedAt;
        const state = data.state;
        const ts = syncedAt ? new Date(syncedAt).getTime() : NaN;

        if (state === 'error' || state === 'login_required') {
            issues.push({
                source: label,
                severity: 'error',
                state,
                error: data.error || null,
                syncedAt: syncedAt || null,
                message: `${label} sync state is ${state}`,
            });
            return;
        }

        if (!syncedAt || Number.isNaN(ts)) {
            issues.push({
                source: label,
                severity: 'missing_timestamp',
                state: state || null,
                message: `${label} sync_status missing syncedAt`,
            });
            return;
        }

        const ageMs = now - ts;
        if (ageMs > STALE_MS) {
            issues.push({
                source: label,
                severity: 'stale',
                state: state || null,
                syncedAt,
                ageHours: Math.round(ageMs / (60 * 60 * 1000)),
                message: `${label} sync is ${Math.round(ageMs / (60 * 60 * 1000))}h old (expected < 24h)`,
            });
        }
    };

    try {
        await evaluate('latest', 'PMS');
        await evaluate('semplus', 'POS');
    } catch (err) {
        console.error('[SyncHealth] Read error:', err);
        issues.push({ source: 'system', severity: 'read_error', message: err.message });
    }

    if (issues.length === 0) {
        console.log('[SyncHealth] OK — no issues.');
        // Optional: write a healthy doc so we have a heartbeat trail
        await db.collection('sync_alerts').doc(todayStr).set({
            checkedAt: admin.firestore.FieldValue.serverTimestamp(),
            healthy: true,
            issues: [],
        }, { merge: true });
        return;
    }

    console.warn(`[SyncHealth] ${issues.length} issue(s) detected:`, issues);
    await db.collection('sync_alerts').doc(todayStr).set({
        checkedAt: admin.firestore.FieldValue.serverTimestamp(),
        healthy: false,
        issues,
    }, { merge: true });
});


/**
 * Admin: Create a new user account (Only for Master)
 */
exports.adminCreateUser = onRequest({
    cors: true,
    region: 'asia-northeast3'
}, async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }

    const { email, password, id, role, title, storeId } = req.body;
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: No token provided' });
    }

    const idToken = authHeader.split('Bearer ')[1];

    try {
        // 1. Verify ID Token
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        const callerUid = decodedToken.uid;

        // 2. Check if caller is MASTER in Firestore
        const callerDoc = await db.collection('users').doc(callerUid).get();
        if (!callerDoc.exists || callerDoc.data().role !== 'master') {
            return res.status(403).json({ error: 'Forbidden: Only Master can create users' });
        }

        // 3. Create User in Firebase Auth
        const userRecord = await admin.auth().createUser({
            email,
            password,
            displayName: id,
        });

        // 4. Create User Profile in Firestore
        const newUserProfile = {
            uid: userRecord.uid,
            id,
            email,
            role: role || 'staff',
            title: title || '직원',
            storeId: storeId || '',
            accessibleTabs: ['/main/'], // Default access
            createdAt: Date.now(),
            memo: ''
        };

        await db.collection('users').doc(userRecord.uid).set(newUserProfile);

        res.status(200).json({
            success: true,
            uid: userRecord.uid,
            message: `Account created successfully for ${id}`
        });
    } catch (error) {
        console.error('[AdminCreateUser] Error:', error);
        res.status(200).json({ error: error.message });
    }
});
