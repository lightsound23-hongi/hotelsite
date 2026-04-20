import { test, expect } from '@playwright/test';

test.describe('Yeogiotte Integration Test', () => {
    test.beforeEach(async ({ page }) => {
        // Capture browser console logs
        page.on('console', msg => console.log(`BROWSER [${msg.type()}]: ${msg.text()}`));
        
        // Log all network requests
        page.on('request', request => console.log(`>> REQUEST: ${request.method()} ${request.url()}`));
        page.on('response', async response => {
            console.log(`<< RESPONSE: ${response.status()} ${response.url()}`);
            if (response.url().includes('/api/yeogi') || response.url().includes('asia-northeast3/yeogi')) {
                try {
                    const text = await response.text();
                    console.log(`YEOGI RESPONSE BODY: ${text.substring(0, 2000)}...`);
                } catch (e) {
                    console.log(`YEOGI RESPONSE BODY: [Could not read body]`);
                }
            }
        });

        // Reroute API calls from the frontend (port 3000) to the local Functions emulator (port 5001)
        await page.route('**/api/yeogi/**', async (route) => {
            const url = route.request().url().replace('http://localhost:3000/api/yeogi', 'http://127.0.0.1:5001/hotelsite-v1-012/asia-northeast3/yeogi');
            console.log(`Rerouting to: ${url}`);
            
            // Re-fetch the request against the emulator URL
            const response = await page.request.fetch(url, {
                method: route.request().method(),
                headers: route.request().headers(),
                data: route.request().postData(),
            });
            await route.fulfill({ response });
        });
        
        await page.route('**/api/yanolja/**', async (route) => {
            const url = route.request().url().replace('http://localhost:3000/api/yanolja', 'http://127.0.0.1:5001/hotelsite-v1-012/asia-northeast3/yanolja');
            console.log(`Rerouting to: ${url}`);
            
            const response = await page.request.fetch(url, {
                method: route.request().method(),
                headers: route.request().headers(),
                data: route.request().postData(),
            });
            await route.fulfill({ response });
        });
    });

    test('should login and perform a search getting results from Yeogiotte', async ({ page }) => {
        // 1. Navigate to login page
        await page.goto('/login/');
        
        // 2. Perform Login with test credentials
        await page.fill('input[placeholder="Username"]', 'test_master');
        await page.fill('input[placeholder="Password"]', 'password123'); // Any password works for test accounts
        await page.click('button:has-text("Login")');
        
        // 3. Wait for navigation to main/dashboard
        try {
            await page.waitForURL('**/main/', { timeout: 15000 });
        } catch (e) {
            console.log('Login failed or timed out. Checking for issues...');
            const issueBadge = page.locator('button:has-text("Issue")');
            if (await issueBadge.isVisible()) {
                await issueBadge.click();
                await page.waitForTimeout(1000);
                await page.screenshot({ path: 'tests/login_error_overlay.png' });
                console.log('Captured login error overlay.');
            }
            throw e;
        }
        
        // 4. Navigate to Price Comparison page
        await page.goto('/price-comparison/');
        
        // 5. Verify page title - Use a more specific selector to avoid "Harmony Hotel" header h1
        await expect(page.locator('main h1').first()).toContainText('실시간 시세 분석'); // Simplified check
        
        // 6. Perform Search
        console.log('--- Performing search ---');
        // Wait for input to be stable
        const keywordInput = page.locator('input[placeholder*="검색"], input[value*="전주"]').first();
        await keywordInput.waitFor({ state: 'visible' });
        await keywordInput.fill('전주 호텔');
        
        // Listen for specific API failure
        page.on('response', response => {
            if (response.url().includes('/api/yeogi') && response.status() === 403) {
                console.log('Detected 403 Forbidden from Yeogiotte Function!');
            }
        });

        // Click "분석 시작하기" button
        await page.click('button:has-text("분석 시작하기")');
        
        // 7. Wait for API response and results
        console.log('Waiting for results table...');
        try {
            await page.waitForSelector('table tbody tr', { timeout: 35000 });
        } catch (e) {
            console.log('Results table did not appear. Saving debug info.');
            await page.screenshot({ path: 'tests/search_results_failure.png' });
            throw e;
        }
        
        // Wait for results to load (checking for "여기어때" text in the table cells)
        const yeogiBadge = page.locator('span:has-text("여기어때")').first();
        try {
            await yeogiBadge.waitFor({ state: 'visible', timeout: 5000 });
            console.log('✅ Yeogiotte data found in the results table.');
        } catch (e) {
            console.error('❌ Yeogiotte data not found or took too long to load.');
            // Take a screenshot for debugging
            await page.screenshot({ path: 'tests/debug_search_results.png' });
            throw e;
        }
        
        // Verify multiple results
        const rows = page.locator('tbody tr');
        const count = await rows.count();
        console.log(`Found ${count} total accommodation results.`);
        expect(count).toBeGreaterThan(0);
        
        // Check if at least one row has Yeogiotte price
        const yeogiPrices = page.locator('td:has-text("여기어때")');
        const yeogiCount = await yeogiPrices.count();
        console.log(`Found ${yeogiCount} results with Yeogiotte price.`);
        expect(yeogiCount).toBeGreaterThan(0);
    });
});
