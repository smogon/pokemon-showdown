'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('Room FAQs', () => {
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
		room = Rooms.createChatRoom('roomfaqtest');
		user = makeUser('FAQ Tester');
		user.setGroup('~');
		user.joinRoom(room);
	});

	after(() => {
		destroyUser(user);
		room.destroy();
	});

	it('should not crash when adding an alias in a room with no FAQs', () => {
		assert(run('/addalias alias, topic').includes('The topic topic was not found'));
	});
});
