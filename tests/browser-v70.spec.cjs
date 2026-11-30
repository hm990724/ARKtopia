/** Optional real-browser test: npm install -D @playwright/test && npx playwright install chromium && npm run test:browser */
const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/day003-ap0.json'),'utf8'));
const key='last-enclosure-ark-v10';
test.beforeEach(async ({page})=>{
 await page.addInitScript(({key,fixture})=>{if(!sessionStorage.getItem('v70-seeded')){localStorage.setItem(key,JSON.stringify(fixture));sessionStorage.setItem('v70-seeded','1')}},{key,fixture});
 await page.addLocatorHandler(page.locator('.v44-story-overlay'),async()=>{await page.locator('.v44-story-overlay').getByRole('button',{name:/스킵|건너/}).click()});
 await page.goto('/');
});
test('DAY 003 AP 0 -> upgrades screen (no date or AP spent)',async({page})=>{
 await page.getByRole('button',{name:'강화',exact:true}).click();
 await expect(page.getByRole('heading',{name:'기지 강화 · 시설 복구'})).toBeVisible();
 const state=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 expect(state.day).toBe(3);expect(state.ap).toBe(0);
});
test('AP 0 -> night handling -> day 004 and 4 AP saved',async({page})=>{
 await page.getByRole('button',{name:/야간 대응/}).last().click();
 await expect(page.getByRole('heading',{name:'밤이 오기 전에'})).toBeVisible();
 const lesson=page.getByLabel('EVE 튜토리얼: 야간 운영 실습');
 await expect(lesson).toContainText('격리문 방어, 휴식, 경비 중단 중 하나를 고르세요.');
 await page.getByRole('button',{name:/경비 중단/}).click();
 await expect(lesson).toContainText('예상 잔여 전력과 차단 설비를 확인한 뒤');
 await page.getByRole('button',{name:/야간 운영 확정|무방비로 다음 날/}).last().click();
 await expect.poll(async()=>page.evaluate(key=>{const x=JSON.parse(localStorage.getItem(key));return [x.day,x.ap];},key)).toEqual([4,4]);
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).onboardingSeen.includes('night-controls'),key)).toBe(true);
 await page.reload();
 await expect.poll(async()=>page.evaluate(key=>{const x=JSON.parse(localStorage.getItem(key));return [x.day,x.ap];},key)).toEqual([4,4]);
});
for(const [w,h] of [[1366,768],[1600,900],[1920,1080],[390,844]]){
 test(`UI shell renders without horizontal overflow ${w}x${h}`,async({page})=>{
  await page.setViewportSize({width:w,height:h});
  await expect(page.getByRole('button',{name:'보급',exact:true})).toBeVisible();
  const documentWidth=await page.evaluate(()=>document.documentElement.scrollWidth);
  expect(documentWidth).toBeLessThanOrEqual(w+3);
 });
}
