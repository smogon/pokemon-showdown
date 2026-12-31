'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('Minor activity timers', () => {
	let room, user;

	/** Runs a command and returns everything it replied with */
	const run = message => {
		const replies = [];
		const context = new Chat.CommandContext({ message, room, user, connection: user.connections[0] });
		context.sendReply = context.errorReply = reply => replies.push(reply);
		context.parse();
		return replies.join('\n');
	};

	before(() => {
		room = Rooms.createChatRoom('timertest');
		user = makeUser('Timer Tester');
		user.setGroup('~');
		user.joinRoom(room);
	});

	after(() => {
		destroyUser(user);
		room.destroy();
	});

	const activities = [{
		command: 'poll', file: 'poll', className: 'Poll',
		options: { question: 'Best starter?', supportHTML: false, multiPoll: false, answers: ['Snivy', 'Froakie'] },
	}, {
		command: 'announcement', file: 'announcements', className: 'Announcement',
		options: { source: 'Hello' },
	}];
	for (const { command, file, className, options } of activities) {
		it(`should be fully removed by /${command} timer clear`, () => {
			const Activity = require(`../../../dist/server/chat-plugins/${file}`)[className];
			room.setMinorActivity(new Activity(room, options));
			try {
				run(`/${command} timer 10`);
				assert.equal(room.settings.minorActivity.timeoutMins, 10);

				run(`/${command} timer clear`);
				assert.equal(room.settings.minorActivity.timeoutMins, 0);
				assert(run(`/${command} timer`).includes('timer is off'));
				assert(run(`/${command} timer clear`).includes('no timer to clear'));
			} finally {
				room.setMinorActivity(null);
			}
		});
	}
});
