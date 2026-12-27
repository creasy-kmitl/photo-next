import { expect, test, type Page } from '@playwright/test';
import { logInWithCreasy } from './support/log-in';

const albumA = '/album/color-sports-2026?section=football';

const accountButton = (page: Page, name = 'พลอย') =>
	page.getByRole('banner').getByRole('button', { name: `บัญชีของฉัน ${name}` });

async function logOut(page: Page, name: string) {
	await accountButton(page, name).click();
	await page.getByRole('menuitem', { name: 'ออกจากระบบ' }).click();
	await expect(page.getByRole('banner').getByRole('link', { name: 'เข้าสู่ระบบ' })).toBeVisible();
}

async function openLoginFromAlbumA(page: Page) {
	await page.goto(albumA);
	await page.getByRole('banner').getByRole('link', { name: 'เข้าสู่ระบบ' }).click();
	await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ' })).toBeVisible();
}

test('Creasy login from page A returns to page A', async ({ page }) => {
	await openLoginFromAlbumA(page);
	await logInWithCreasy(page, 'ploy');

	await expect(page).toHaveURL(albumA);
	await expect(accountButton(page)).toBeVisible();
});

for (const width of [360, 1280]) {
	test(`the profile picture opens the account menu at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 740 });
		await page.goto('/');
		const banner = page.getByRole('banner');
		const height = (await banner.boundingBox())!.height;
		await banner.getByRole('link', { name: 'เข้าสู่ระบบ' }).click();
		await logInWithCreasy(page, 'ploy');
		await expect(page).toHaveURL('/');

		const button = accountButton(page);
		const menu = page.getByRole('menu');
		await button.click();
		await expect(menu).toContainText('พลอย');
		await expect(menu).toContainText('ploy@example.com');
		expect((await banner.boundingBox())!.height).toBe(height);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
		await page.keyboard.press('Escape');
		await expect(button).toBeFocused();

		await button.click();
		await menu.getByRole('menuitem', { name: 'บัญชีของฉัน' }).click();
		await expect(page).toHaveURL('/account');
		await page.goto('/');
		await button.click();
		await menu.getByRole('menuitem', { name: 'ออกจากระบบ' }).click();
		await expect(banner.getByRole('link', { name: 'เข้าสู่ระบบ' })).toBeVisible();
		await page.goto('/account');
		await expect(page).toHaveURL('/login?returnTo=%2Faccount');
	});
}

test('every login link carries the current address, search included', async ({ page }) => {
	const target = '/login?returnTo=%2F%3Fcategory%3Dconcert%26sort%3Dphotos';
	await page.goto('/');
	await page.getByRole('link', { name: 'คอนเสิร์ต', exact: true }).click();
	await page.getByRole('button', { name: 'เรียงตาม' }).click();
	await page.getByRole('menuitemradio', { name: 'รูปเยอะสุด' }).click();
	await expect(page).toHaveURL('/?category=concert&sort=photos');
	for (const part of ['banner', 'contentinfo'] as const) {
		const link = page.getByRole(part).getByRole('link', { name: 'เข้าสู่ระบบ' });
		await expect(link).toHaveAttribute('href', target);
	}

	await page.getByRole('contentinfo').getByRole('link', { name: 'เข้าสู่ระบบ' }).click();
	await expect(page.getByRole('link', { name: 'เข้าสู่ระบบ' })).toHaveCount(0);
	await logInWithCreasy(page, 'ploy');
	await expect(page).toHaveURL('/?category=concert&sort=photos');
	await expect(accountButton(page)).toBeVisible();
});

test('cancelling keeps page A for the next try', async ({ page }) => {
	await openLoginFromAlbumA(page);
	await logInWithCreasy(page, 'cancel');

	await expect(page.getByRole('alert')).toHaveText('ยกเลิกการเข้าสู่ระบบแล้ว ลองใหม่ได้เลย');
	await logInWithCreasy(page, 'ploy');
	await expect(page).toHaveURL(albumA);
});

test('a login attempt that no longer exists keeps page A', async ({ page }) => {
	await openLoginFromAlbumA(page);
	await page.getByRole('checkbox', { name: 'รับทราบ' }).check();
	await page.getByRole('button', { name: 'ใช้บัญชี Creasy' }).click();
	await page.goto('/api/auth/callback/creasy?code=old&state=expired');

	await expect(page.getByRole('alert')).toHaveText('เข้าสู่ระบบไม่สำเร็จ ลองใหม่หรือใช้วิธีอื่น');
	await logInWithCreasy(page, 'ploy');
	await expect(page).toHaveURL(albumA);
});

test('a login link cannot lead to another site', async ({ page }) => {
	await page.goto('/login?returnTo=https://example.com/album/a');
	await logInWithCreasy(page, 'ploy');

	await expect(page).toHaveURL('/');
});

test('a page that needs login comes back after it', async ({ page }) => {
	await page.goto('/account');
	await expect(page).toHaveURL('/login?returnTo=%2Faccount');
	await logInWithCreasy(page, 'ploy');

	await expect(page).toHaveURL('/account');
	await logOut(page, 'พลอย');
	await page.goto('/account');
	await expect(page).toHaveURL('/login?returnTo=%2Faccount');
});

test('Google login starts with the redirect address to register', async ({ request, baseURL }) => {
	// Read our redirect without following it, so the test never contacts Google.
	const response = await request.post('/login', {
		form: { provider: 'google', returnTo: albumA, accepted: 'on' },
		headers: { origin: baseURL!, accept: 'text/html' },
		maxRedirects: 0
	});
	const to = new URL(response.headers().location);

	expect(to.origin).toBe('https://accounts.google.com');
	expect(to.searchParams.get('redirect_uri')).toBe(`${baseURL}/api/auth/callback/google`);
});

test('a passkey added on the account page logs in and returns to page A', async ({ page }) => {
	const devtools = await page.context().newCDPSession(page);
	await devtools.send('WebAuthn.enable');
	const { authenticatorId } = await devtools.send('WebAuthn.addVirtualAuthenticator', {
		options: {
			protocol: 'ctap2',
			transport: 'internal',
			hasResidentKey: true,
			hasUserVerification: true,
			isUserVerified: true
		}
	});

	await page.goto('/login?returnTo=/account/sign-in');
	await logInWithCreasy(page, 'unverified');
	await expect(page.getByText('ยังไม่มีอีเมลที่ยืนยันแล้ว')).toBeVisible();
	await page.getByRole('button', { name: 'เพิ่ม passkey' }).click();
	const added = page.getByRole('listitem').filter({ hasText: 'เพิ่มเมื่อ' });
	await expect(added).toHaveCount(1);
	// Deleting asks first. The next one is for logging in.
	await added.getByRole('button', { name: 'ลบ' }).click();
	const ask = page.getByRole('alertdialog', { name: 'ลบ passkey นี้ไหม' });
	await ask.getByRole('button', { name: 'ลบ' }).click();
	await expect(ask).toHaveCount(0);
	await expect(added).toHaveCount(0);
	// The site cannot delete it from the device, which would offer it again.
	await devtools.send('WebAuthn.clearCredentials', { authenticatorId });
	await page.getByRole('button', { name: 'เพิ่ม passkey' }).click();
	await expect(added).toHaveCount(1);
	await logOut(page, 'EasyDonate');

	await openLoginFromAlbumA(page);
	await page.getByRole('checkbox', { name: 'รับทราบ' }).check();
	await page.getByRole('button', { name: 'ใช้ passkey' }).click();
	await expect(page).toHaveURL(albumA);
	await accountButton(page, 'EasyDonate').click();
	await expect(page.getByRole('menu')).not.toContainText('@');
});

test('login waits until the policy and terms are ticked', async ({ page, request, baseURL }) => {
	await openLoginFromAlbumA(page);
	const box = page.getByRole('checkbox', { name: 'รับทราบ' });
	const reminder = page.getByText('ติ๊กรับทราบนโยบายและข้อกำหนดก่อนเข้าสู่ระบบ');
	await expect(box).not.toBeChecked();
	await expect(box).toHaveAttribute('aria-invalid', 'false');
	for (const name of ['ใช้บัญชี Creasy', 'ใช้ passkey']) {
		await page.getByRole('button', { name }).click();
		await expect(box).toBeFocused();
		await expect(box).toHaveAttribute('aria-invalid', 'true');
		await expect(reminder).toBeVisible();
		await expect(page).toHaveURL(/\/login\?returnTo=/);
		await box.blur();
	}

	await box.check();
	await expect(reminder).toBeHidden();
	await expect(box).toHaveAttribute('aria-invalid', 'false');

	// A request that skips the page is sent back too.
	const response = await request.post('/login', {
		form: { provider: 'creasy', returnTo: albumA },
		headers: { origin: baseURL!, accept: 'text/html' },
		maxRedirects: 0
	});
	expect(response.headers().location).toContain('error=not_accepted');
	await page.goto(response.headers().location);
	await expect(reminder).toBeVisible();

	// The tick is remembered on this device, for the next login.
	await logInWithCreasy(page, 'cancel');
	await expect(box).toBeChecked();
});

test.describe('inside the Facebook app', () => {
	test.use({
		userAgent:
			'Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/520.0;]'
	});

	test('login offers to open in the browser, and keeps page A', async ({ page }) => {
		await openLoginFromAlbumA(page);
		await expect(page.getByText('เข้าสู่ระบบใน Facebook ไม่ได้')).toBeVisible();
		await expect(page.getByRole('button', { name: 'ใช้บัญชี Google' })).toHaveCount(0);
		await expect(page.getByRole('link', { name: 'เปิดในเบราว์เซอร์' })).toHaveAttribute(
			'href',
			/^intent:\/\/localhost:4173\/login\?returnTo=%2Falbum%2Fcolor-sports-2026%3Fsection%3Dfootball#Intent;scheme=http;/
		);
	});
});
