'use strict';

// pa11y-ci reporter that keeps every result separately (pa11y-ci's built-in
// JSON reporter keys results by URL, so a second viewport or UI state of the
// same URL would overwrite the first). Writes one JSON file in afterAll.

const fs = require('fs');
const path = require('path');

module.exports = function rawReporter(options = {}) {
	const fileName = path.resolve(options.fileName || 'pa11y-results.json');
	const records = [];
	const errors = [];

	const meta = config => ({
		name: (config && config.a11yName) || '',
		state: (config && config.a11yState) || 'page load',
		viewport: (config && config.a11yViewport) || '',
		auth: Boolean(config && config.a11yAuth)
	});

	return {
		results(results, config) {
			records.push({
				...meta(config),
				url: results.pageUrl,
				title: results.documentTitle,
				issues: (results.issues || []).map(issue => ({
					code: issue.code,
					type: issue.type,
					runner: issue.runner,
					message: issue.message,
					selector: issue.selector,
					context: issue.context,
					impact: issue.runnerExtras ? issue.runnerExtras.impact : undefined,
					needsReview: issue.runnerExtras ? Boolean(issue.runnerExtras.needsFurtherReview) : undefined,
					helpUrl: issue.runnerExtras ? issue.runnerExtras.helpUrl : undefined
				}))
			});
		},
		error(error, url, config) {
			errors.push({
				...meta(config),
				url,
				message: String((error && error.message) || error)
			});
		},
		afterAll() {
			const out = {
				tool: 'pa11y-ci',
				generatedAt: new Date().toISOString(),
				records,
				errors
			};
			fs.mkdirSync(path.dirname(fileName), {recursive: true});
			fs.writeFileSync(fileName, JSON.stringify(out, null, 1));
			console.log(`\n[a11y] Wrote ${records.length} results and ${errors.length} errors to ${fileName}`);
		}
	};
};
