'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('Daily spotlights', () => {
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
		room = Rooms.createChatRoom('spotlighttest');
		user = makeUser('Spotlight Tester');
		user.setGroup('~');
		user.joinRoom(room);
	});

	after(() => {
		destroyUser(user);
		room.destroy();
	});

	it('should not crash when removing a spotlight in a room with none', () => {
		assert(run('/removedaily pokemon').includes(`Cannot find a daily spotlight with name 'pokemon'`));
	});
});
