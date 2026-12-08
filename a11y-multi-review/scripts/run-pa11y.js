#!/usr/bin/env node
'use strict';

// Builds a pa11y-ci config from targets.json and runs pa11y-ci once over every
// page x viewport x state, sequentially. Refuses URLs and actions that look
// destructive, because this is meant to run against production.
//
// Usage: node run-pa11y.js --targets ../targets.json --out ../results [--only "Page name"] [--dry-run]

const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');

// URLs or actions matching this are refused. Production safety: a GET to
// /logout ends the session, and some sites still mutate data on GET.
const DENY = /(log-?out|sign-?out|log-?off|delete|remove|destroy|cancel|unsubscribe|deactivate|close-?account|checkout|purchase|payment|\/pay(\/|\?|$)|reset-?password|place-?order|submit)/i;
// Only these action verbs are allowed (they open UI; they never type into forms).
const ALLOWED_ACTION = /^(click element |wait for |screen capture |check field |uncheck field )/i;

function usage() {
	console.log('Usage: node run-pa11y.js --targets targets.json --out results [--only "Page name"] [--dry-run]');
}

function parseArgs(argv) {
	const args = {targets: 'targets.json', out: 'results', dryRun: false, only: null};
	for (let i = 2; i < argv.length; i++) {
		const k = argv[i];
		if (k === '--targets') args.targets = argv[++i];
		else if (k === '--out') args.out = argv[++i];
		else if (k === '--only') args.only = argv[++i];
		else if (k === '--dry-run') args.dryRun = true;
		else if (k === '-h' || k === '--help') { usage(); process.exit(0); }
		else { console.error(`Unknown argument: ${k}`); usage(); process.exit(64); }
	}
	return args;
}

function fail(msg) {
	console.error(`\n[a11y] ${msg}\n`);
	process.exit(1);
}

function checkActions(page, actions, allowList) {
	const problems = [];
	for (const action of actions) {
		if (!ALLOWED_ACTION.test(action)) {
			problems.push(`"${page}": action not allowed (only click/wait/check/screen capture): ${action}`);
		} else if (/^click element /i.test(action) && DENY.test(action) && !allowList.includes(action)) {
			problems.push(`"${page}": click looks destructive: ${action}`);
		}
	}
	return problems;
}

function main() {
	const args = parseArgs(process.argv);
	const targetsPath = path.resolve(args.targets);
	if (!fs.existsSync(targetsPath)) fail(`targets file not found: ${targetsPath}`);
	const t = JSON.parse(fs.readFileSync(targetsPath, 'utf8'));
	const baseDir = path.dirname(targetsPath);
	const allowList = (t.safety && t.safety.allowList) || [];

	let pages = t.pages || [];
	if (args.only) pages = pages.filter(p => p.name === args.only);
	if (!pages.length) fail('no pages to scan (check "pages" in targets.json or the --only name)');

	// Safety checks first; refuse the whole run if anything looks unsafe.
	const problems = [];
	for (const p of pages) {
		if (!p.name || !p.url) problems.push(`page missing name or url: ${JSON.stringify(p)}`);
		if (DENY.test(p.url) && !allowList.includes(p.url)) problems.push(`"${p.name}": URL looks destructive: ${p.url}`);
		problems.push(...checkActions(p.name, p.actions || [], allowList));
		for (const s of p.states || []) problems.push(...checkActions(`${p.name} / ${s.name}`, s.actions || [], allowList));
	}
	if (problems.length) {
		fail(`Refusing to run on production with these entries:\n  - ${problems.join('\n  - ')}\n\nRemove them, or if one is genuinely safe, add the exact URL/action string to "safety.allowList" in targets.json.`);
	}

	const auth = t.auth || {};
	const needsAuth = pages.some(p => p.auth);
	const profileDir = path.resolve(baseDir, auth.profileDir || '.a11y-profile');
	if (needsAuth && !fs.existsSync(profileDir) && !args.dryRun) {
		fail(`Some pages need sign-in but no session profile exists at ${profileDir}.\nRun first: npm run login -- --targets ${args.targets}`);
	}
	const loginPath = auth.loginUrl ? new URL(auth.loginUrl).pathname : null;

	const viewports = t.viewports && t.viewports.length ? t.viewports : [{name: 'desktop', width: 1280, height: 900}];

	const urls = [];
	for (const p of pages) {
		const authGuard = p.auth && loginPath ? [`wait for path to not be ${loginPath}`] : [];
		const states = [{name: 'page load', actions: []}, ...(p.states || [])];
		for (const vp of viewports) {
			for (const s of states) {
				urls.push({
					url: p.url,
					viewport: {width: vp.width, height: vp.height},
					actions: [...authGuard, ...(p.actions || []), ...(s.actions || [])],
					a11yName: p.name,
					a11yState: s.name,
					a11yViewport: vp.name || `${vp.width}x${vp.height}`,
					a11yAuth: Boolean(p.auth)
				});
			}
		}
	}

	const outDir = path.resolve(args.out);
	fs.mkdirSync(outDir, {recursive: true});
	const resultsFile = path.join(outDir, 'pa11y-results.json');

	const launchArgs = [];
	if (typeof process.getuid === 'function' && process.getuid() === 0) launchArgs.push('--no-sandbox'); // root in containers/CI only

	const config = {
		defaults: {
			standard: 'WCAG2AA',
			runners: ['htmlcs', 'axe'],
			timeout: t.timeoutMs || 60000,
			wait: t.waitMs ?? 1500,
			includeWarnings: Boolean(t.includeWarnings),
			...(t.hideElements ? {hideElements: t.hideElements} : {}),
			...(t.userAgent ? {userAgent: t.userAgent} : {}),
			concurrency: 1,
			// With a signed-in profile we must use the default browser context so
			// the profile's cookies apply; otherwise isolate every test.
			useIncognitoBrowserContext: !needsAuth,
			chromeLaunchConfig: {
				...(needsAuth ? {userDataDir: profileDir} : {}),
				...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {}),
				args: launchArgs
			},
			reporters: ['cli', [path.join(__dirname, 'pa11y-reporter-raw.js'), {fileName: resultsFile}]]
		},
		urls
	};

	const configFile = path.join(outDir, 'pa11yci.generated.json');
	fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
	console.log(`[a11y] ${urls.length} scans (${pages.length} pages x ${viewports.length} viewports x states). Config: ${configFile}`);
	if (args.dryRun) { console.log('[a11y] Dry run: not scanning.'); return; }

	let bin;
	try { bin = require.resolve('pa11y-ci/bin/pa11y-ci.js'); } catch { fail('pa11y-ci is not installed. Run: npm install'); }
	const res = spawnSync(process.execPath, [bin, '--config', configFile], {stdio: 'inherit'});

	// pa11y-ci exits 2 when issues were found; that is a normal outcome here.
	if (res.status !== 0 && res.status !== 2) fail(`pa11y-ci exited with code ${res.status}. See output above.`);

	if (fs.existsSync(resultsFile)) {
		const data = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
		const authErrors = data.errors.filter(e => e.auth);
		if (authErrors.length) {
			console.warn(`\n[a11y] ${authErrors.length} signed-in scan(s) failed. If the messages mention the login path, the session expired:\n  npm run login -- --targets ${args.targets}\nthen re-run the scan.`);
		}
		console.log(`[a11y] Done. Results: ${resultsFile}`);
	}
}

main();
