'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('Poll queue page', () => {
	let room, user;

	before(() => {
		room = Rooms.createChatRoom('pollqueuetest');
		user = makeUser('Queue Tester');
		user.setGroup('~');
		user.joinRoom(room);
	});

	after(() => {
		destroyUser(user);
		room.destroy();
	});

	const viewQueue = async viewer => {
		const connection = viewer.connections[0];
		const page = new Chat.PageContext({ pageid: `view-pollqueue-${room.roomid}`, user: viewer, connection });
		let html = '';
		page.send = content => { html += content; };
		const result = await page.resolve();
		return html + (result || '');
	};

	it('should only be visible to users who can use /poll viewqueue', async () => {
		room.queueMinorActivity({
			question: 'Secret question', answers: ['A', 'B'], multiPoll: false, supportHTML: false, activityid: 'poll',
		});
		const regularUser = makeUser('Regular User');
		try {
			assert((await viewQueue(user)).includes('Secret question'));
			assert.false((await viewQueue(regularUser)).includes('Secret question'));
		} finally {
			destroyUser(regularUser);
		}
	});
});
