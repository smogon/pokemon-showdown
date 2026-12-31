'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('Room events', () => {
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
		room = Rooms.createChatRoom('roomeventstest');
		user = makeUser('Event Tester');
		user.setGroup('~');
		user.joinRoom(room);
	});

	after(() => {
		destroyUser(user);
		room.destroy();
	});

	beforeEach(() => {
		delete room.settings.events;
		run('/roomevents add Movie Night | tomorrow | Watching a movie');
		run('/roomevents addalias mn | movienight');
		run('/roomevents addcategory fun');
		run('/roomevents addtocategory movienight | fun');
	});

	it('should keep aliases and categories when an event is renamed', () => {
		run('/roomevents rename Movie Night | Film Night');
		assert.equal(room.settings.events.mn.eventID, 'filmnight');
		assert.deepEqual(room.settings.events.fun.events, ['filmnight']);
		assert(run('/roomevents view mn').includes('Film Night'));
	});

	it('should allow removing an event from a category by alias', () => {
		run('/roomevents removefromcategory mn | fun');
		assert.deepEqual(room.settings.events.fun.events, []);
	});

	it('should show categories no matter which one the event is in', () => {
		delete room.settings.events.fun;
		run('/roomevents addcategory empty');
		run('/roomevents addcategory fun');
		run('/roomevents addtocategory movienight | fun');
		assert(run('/roomevents view movienight').includes('Event Categories:'));
	});
});
