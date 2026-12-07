#!/usr/bin/env node
'use strict';

// Opens a visible Chrome on the site's login page so a PERSON can sign in
// (including MFA). The session is kept in a local profile folder that
// run-pa11y.js reuses. This script never sees or stores the password.
//
// Usage:
//   node login-profile.js --targets ../targets.json [--ttl-hours 8]
//   node login-profile.js --targets ../targets.json --clear     # delete the session profile

const fs = require('fs');
const path = require('path');
const readline = require('readline');

function parseArgs(argv) {
	const args = {targets: 'targets.json', ttlHours: 8, clear: false};
	for (let i = 2; i < argv.length; i++) {
		const k = argv[i];
		if (k === '--targets') args.targets = argv[++i];
		else if (k === '--ttl-hours') args.ttlHours = Number(argv[++i]);
		else if (k === '--clear') args.clear = true;
		else if (k === '-h' || k === '--help') {
			console.log('Usage: node login-profile.js --targets targets.json [--ttl-hours 8] [--clear]');
			process.exit(0);
		} else { console.error(`Unknown argument: ${k}`); process.exit(64); }
	}
	return args;
}

function waitForEnter(prompt) {
	const rl = readline.createInterface({input: process.stdin, output: process.stdout});
	return new Promise(resolve => rl.question(prompt, () => { rl.close(); resolve(); }));
}

function domainMatches(cookieDomain, host) {
	const d = String(cookieDomain || '').replace(/^\./, '').toLowerCase();
	return host === d || host.endsWith(`.${d}`);
}

async function main() {
	const args = parseArgs(process.argv);
	const targetsPath = path.resolve(args.targets);
	const t = JSON.parse(fs.readFileSync(targetsPath, 'utf8'));
	const auth = t.auth || {};
	const profileDir = path.resolve(path.dirname(targetsPath), auth.profileDir || '.a11y-profile');

	if (args.clear) {
		fs.rmSync(profileDir, {recursive: true, force: true});
		console.log(`[a11y] Deleted session profile: ${profileDir}`);
		return;
	}
	if (!auth.loginUrl) {
		console.error('[a11y] targets.json has no auth.loginUrl');
		process.exit(1);
	}

	const puppeteer = require('puppeteer');
	fs.mkdirSync(profileDir, {recursive: true, mode: 0o700});

	const launchArgs = [];
	if (typeof process.getuid === 'function' && process.getuid() === 0) launchArgs.push('--no-sandbox');

	const browser = await puppeteer.launch({
		headless: process.env.A11Y_LOGIN_HEADLESS === '1', // visible by default; headless only for automated tests
		userDataDir: profileDir,
		defaultViewport: null,
		...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {}),
		args: launchArgs
	});

	try {
		const page = (await browser.pages())[0] || await browser.newPage();
		await page.goto(auth.loginUrl, {waitUntil: 'domcontentloaded'});

		console.log('\n[a11y] A Chrome window is open on the login page.');
		console.log('       Sign in there yourself (including any MFA step).');
		console.log('       Use the agreed test account. Do not paste the password anywhere else.');
		await waitForEnter('\n       When you can see the signed-in page, come back here and press Enter... ');

		const pages = await browser.pages();
		const current = pages.length ? pages[pages.length - 1].url() : '';
		const loginPath = new URL(auth.loginUrl).pathname;
		if (current && new URL(current).pathname === loginPath) {
			console.warn('[a11y] Warning: the browser still seems to be on the login page. The scan may not be signed in.');
		}

		const host = new URL(t.baseUrl || auth.loginUrl).hostname.toLowerCase();
		const all = await browser.cookies();
		const siteCookies = all.filter(c => domainMatches(c.domain, host));
		const sessionCookies = siteCookies.filter(c => c.session || c.expires === -1);

		// Session-only cookies are dropped when Chrome closes. Re-save them with a
		// short expiry so the scan (a new Chrome launch on this profile) is signed in.
		if (sessionCookies.length) {
			const expires = Math.floor(Date.now() / 1000) + Math.round(args.ttlHours * 3600);
			await browser.setCookie(...sessionCookies.map(c => ({
				name: c.name,
				value: c.value,
				domain: c.domain,
				path: c.path,
				expires,
				httpOnly: c.httpOnly,
				secure: c.secure,
				...(c.sameSite ? {sameSite: c.sameSite} : {})
			})));
		}
		console.log(`\n[a11y] Saved ${siteCookies.length} cookie(s) for ${host} (${sessionCookies.length} session cookie(s) kept for ${args.ttlHours}h).`);
		console.log(`[a11y] Session profile: ${profileDir}`);
		console.log('[a11y] Keep this folder private and delete it after the audit:');
		console.log(`       node login-profile.js --targets ${args.targets} --clear`);
	} finally {
		await browser.close();
	}
}

main().catch(err => {
	console.error(`[a11y] Login helper failed: ${err.message}`);
	process.exit(1);
});
