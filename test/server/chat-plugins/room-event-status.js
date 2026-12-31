'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('Room event status', () => {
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
		room = Rooms.createChatRoom('eventstatustest');
		user = makeUser('Status Tester');
		user.setGroup('~');
		user.joinRoom(room);
	});

	after(() => {
		destroyUser(user);
		room.destroy();
	});

	const DAY = 24 * 60 * 60 * 1000;

	it('should describe whether an event is upcoming, due, or started', () => {
		run(`/roomevents add Later | ${new Date(Date.now() + 2 * DAY).toISOString()} | desc`);
		assert(run('/roomevents view later').includes('This event will start in: '));

		run(`/roomevents add Due | ${new Date(Date.now() - DAY).toISOString()} | desc`);
		assert(run('/roomevents view due').includes('This event will start soon'));

		run(`/roomevents add Vague | next weekend | desc`);
		assert(run('/roomevents view vague').includes('The time remaining for this event is not available'));

		run('/roomevents start later');
		assert(run('/roomevents view later').includes('This event has started'));
	});
});
