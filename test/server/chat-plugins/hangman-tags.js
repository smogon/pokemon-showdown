'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('Hangman tags', () => {
	let room, user, hangmanData;

	/** Runs a command and returns everything it replied with */
	const run = message => {
		const replies = [];
		const context = new Chat.CommandContext({ message, room, user, connection: user.connections[0] });
		context.sendReply = context.errorReply = reply => replies.push(reply);
		context.parse();
		return replies.join('\n');
	};

	before(() => {
		hangmanData = require('../../../dist/server/chat-plugins/hangman').hangmanData;
		room = Rooms.createChatRoom('hangmantagtest');
		user = makeUser('Tag Tester');
		user.setGroup('~');
		user.joinRoom(room);
	});

	after(() => {
		destroyUser(user);
		delete hangmanData[room.roomid];
		room.destroy();
	});

	it('should not be added twice', () => {
		run('/hangman addrandom Wynaut, hint');
		run('/hangman addtag Wynaut, psychic, baby');
		run('/hangman addtag Wynaut, psychic, baby, blue, blue');
		assert.deepEqual(hangmanData[room.roomid]['Wynaut'].tags, ['psychic', 'baby', 'blue']);
	});
});
