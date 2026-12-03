import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// Two editions: British English at the root, Korean under /ko/ (director,
// 3 December 2026). Every page exists in both, and each links to the other.

const pages = fs.readdirSync('dist', { recursive: true }).map(String)
  .map((p) => p.replaceAll('\\', '/'))
  .filter((p) => p.endsWith('index.html'))
  .map((p) => '/' + p.replace(/index\.html$/, ''));
const english = pages.filter((p) => !p.startsWith('/ko/'));
const korean = pages.filter((p) => p.startsWith('/ko/'));

test('every page exists in both editions', () => {
  expect(english.length).toBeGreaterThan(20);
  expect(korean.map((p) => p.slice(3)).sort()).toEqual([...english].sort());
});

test('the language switch moves between the same page in each edition', async ({ page }) => {
  await page.goto('/join-us/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB');
  await page.locator('.lang-switch').click();
  await expect(page).toHaveURL(/\/ko\/join-us\/?$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(page.locator('h1')).toHaveText('학생 모집');
  await expect(page.locator('main')).toContainText('학부연구생');
  await page.locator('.lang-switch').click();
  await expect(page).toHaveURL(/\/join-us\/?$/);
  await expect(page.locator('h1')).toHaveText('Join us');
});

test('the switch is visible on a phone without opening the menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await expect(page.locator('#primary-nav')).toBeHidden();
  await expect(page.locator('.lang-switch')).toBeVisible();
  await expect(page.locator('.lang-switch')).toHaveText('한국어');
});

test('Korean pages link within the Korean edition and name both editions', async ({ page }) => {
  await page.goto('/ko/');
  const internal = await page.locator('main a[href^="/"], header a[href^="/"]:not(.lang-switch), footer a[href^="/"]')
    .evaluateAll((links) => links.map((a) => a.getAttribute('href')!).filter((h) => !h.startsWith('/images/')));
  expect(internal.length).toBeGreaterThan(10);
  expect(internal.filter((h) => !h.startsWith('/ko'))).toEqual([]);
  await expect(page.locator('link[hreflang="ko"]')).toHaveAttribute('href', /\/ko\/$/);
  await expect(page.locator('link[hreflang="en-GB"]')).toHaveAttribute('href', /github\.io\/$/);
});

test('Korean member cards carry Korean names only', async ({ page }) => {
  await page.goto('/ko/team/current-members/');
  const names = await page.locator('.person h3').allTextContents();
  expect(names.length).toBeGreaterThan(0);
  for (const name of names) expect(name).toMatch(/^[가-힣]+$/);
  await expect(page.locator('main')).not.toContainText(/Class of|joined/);
});

test('the Korean home lists research fields in research-area order', async ({ page }) => {
  const areas = JSON.parse(fs.readFileSync(path.join('src', 'data', 'research-areas.json'), 'utf8'));
  await page.goto('/ko/');
  await expect(page.locator('.kh-fields h3')).toHaveText(areas.map((a: { ko: { field: string } }) => a.ko.field));
});

// The Korean edition is its own site with its own header (director,
// 3 December 2026); its menu keeps the same open/closed guarantees.
test('the Korean switch is visible on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/ko/');
  await expect(page.locator('#ko-gnb')).toBeHidden();
  await expect(page.locator('.lang-switch')).toBeVisible();
});

test('Korean menus open on click and close on Escape and outside clicks', async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/ko/');
    if (width < 1024) await page.locator('.ko-toggle').click();
    const button = page.locator('.ko-gnb-button').nth(1);
    const sub = page.locator('.ko-gnb-sub').nth(1);
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(sub).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(sub).toBeHidden();
    await button.click();
    await expect(sub).toBeVisible();
    await page.locator('.ko-footer').click({ position: { x: 5, y: 5 } });
    await expect(sub).toBeHidden();
  }
});
