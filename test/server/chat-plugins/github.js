'use strict';

const assert = require('../../assert');

describe('GitHub', () => {
	let GitHub, gitData, bans;

	before(() => {
		({ GitHub, gitData } = require('../../../dist/server/chat-plugins/github'));
		bans = gitData.bans;
	});

	after(() => {
		gitData.bans = bans;
	});

	it('should match gitbans regardless of capitalization and hyphens', () => {
		// `/github ban` stores IDs
		gitData.bans = { someuser: 'spam' };
		const pull = (sender, author) => ({ sender: { login: sender }, pull_request: { user: { login: author } } });

		assert(GitHub.isGitbanned(pull('Some-User', 'other')));
		assert(GitHub.isGitbanned(pull('other', 'Some-User')));
		assert.false(GitHub.isGitbanned(pull('other', 'other')));
	});
});
