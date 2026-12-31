'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('Thing of the Day', () => {
	let otds, room, user;

	/** Runs a command and returns everything it replied with */
	const run = message => {
		const replies = [];
		const context = new Chat.CommandContext({ message, room, user, connection: user.connections[0] });
		context.sendReply = context.errorReply = reply => replies.push(reply);
		context.parse();
		return replies.join('\n');
	};

	before(() => {
		Chat.loadPlugins();
		otds = require('../../../dist/server/chat-plugins/thing-of-the-day').otds;
		room = Rooms.createChatRoom('otdtest');
		user = makeUser('Otd Tester');
		user.setGroup('~');
		user.joinRoom(room);
	});

	after(() => {
		otds.get('zotw')?.destroy();
		destroyUser(user);
		room.destroy();
	});

	it('should not replace an existing -OTD that has the same ID', () => {
		run('/otd create Zebra, week, Quote, Link');
		const otd = otds.get('zotw');
		assert.equal(otd.name, 'Zebra');

		assert(run('/otd create Zoo, week, Quote, Link').includes('That -OTD already exists'));
		assert.equal(otds.get('zotw'), otd);
	});
});
