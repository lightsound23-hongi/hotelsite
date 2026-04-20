import { test, expect } from '@playwright/test';

test('메인 페이지가 로드되고 제목을 확인한다', async ({ page }) => {
  // 로컬 서버 접속
  await page.goto('http://localhost:3000');
  
  // 페이지가 로드될 때까지 잠시 대기 (Next.js 컴파일 시간 고려)
  await page.waitForLoadState('networkidle');

  // 실제 제목 로그 출력 (디버깅용)
  const title = await page.title();
  console.log('실제 페이지 제목:', title);

  // 페이지 제목 확인
  await expect(page).toHaveTitle(/HARMONY HOTEL/i);

  // 로고 또는 주요 텍스트가 보이는지 확인
  await expect(page.locator('h1')).toBeVisible();
});
