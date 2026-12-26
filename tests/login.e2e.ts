import { expect, test, type Page } from '@playwright/test';

const albumA = '/album/color-sports-2026?section=football';

async function openLoginFromAlbumA(page: Page) {
	await page.goto(albumA);
	await page.getByRole('banner').getByRole('link', { name: 'เข้าสู่ระบบ' }).click();
	await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ' })).toBeVisible();
}

async function logInWithCreasy(page: Page, person: string) {
	await page.getByRole('checkbox', { name: 'รับทราบ' }).check();
	await page.getByRole('button', { name: 'ใช้บัญชี Creasy' }).click();
	await page.getByRole('link', { name: person, exact: true }).click();
}

test('Creasy login from page A returns to page A', async ({ page }) => {
	await openLoginFromAlbumA(page);
	await logInWithCreasy(page, 'ploy');

	await expect(page).toHaveURL(albumA);
	await expect(page.getByRole('link', { name: 'พลอย' })).toBeVisible();
});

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
	await expect(page.getByRole('banner').getByRole('link', { name: 'พลอย' })).toBeVisible();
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
	await page.getByRole('button', { name: 'ออกจากระบบ' }).click();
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
	await devtools.send('WebAuthn.addVirtualAuthenticator', {
		options: {
			protocol: 'ctap2',
			transport: 'internal',
			hasResidentKey: true,
			hasUserVerification: true,
			isUserVerified: true
		}
	});

	await page.goto('/login?returnTo=/account');
	await logInWithCreasy(page, 'unverified');
	await expect(page.getByText('ยังไม่มีอีเมลที่ยืนยันแล้ว')).toBeVisible();
	await page.getByRole('button', { name: 'เพิ่ม passkey' }).click();
	await expect(page.getByText('เพิ่มเมื่อ')).toBeVisible();
	await page.getByRole('button', { name: 'ออกจากระบบ' }).click();
	await expect(page).toHaveURL('/');

	await openLoginFromAlbumA(page);
	await page.getByRole('checkbox', { name: 'รับทราบ' }).check();
	await page.getByRole('button', { name: 'ใช้ passkey' }).click();
	await expect(page).toHaveURL(albumA);
	await expect(page.getByRole('link', { name: 'EasyDonate' })).toBeVisible();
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
