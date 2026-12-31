'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('Polls', () => {
	let room, user, Poll;

	/** Runs a command and returns everything it replied with */
	const run = message => {
		const replies = [];
		const context = new Chat.CommandContext({ message, room, user, connection: user.connections[0] });
		context.sendReply = context.errorReply = reply => replies.push(reply);
		context.parse();
		return replies.join('\n');
	};

	const startPoll = () => {
		const poll = new Poll(room, { question: 'Best starter?', supportHTML: false, multiPoll: false, answers: ['Snivy', 'Froakie'] });
		room.setMinorActivity(poll);
		return poll;
	};

	before(() => {
		Poll = require('../../../dist/server/chat-plugins/poll').Poll;
		room = Rooms.createChatRoom('polltest');
		user = makeUser('Poll Tester');
		user.setGroup('~');
		user.joinRoom(room);
	});

	after(() => {
		destroyUser(user);
		room.destroy();
	});

	afterEach(() => {
		room.setMinorActivity(null);
	});

	it('should keep running when the vote cap is removed', () => {
		const poll = startPoll();
		run('/poll maxvotes 5');
		poll.select(user, 1);

		run('/poll maxvotes off');
		assert.equal(room.minorActivity, poll);
		assert.equal(poll.maxVotes, 0);
	});

	it('should end when the vote cap is set below the number of votes', () => {
		const poll = startPoll();
		poll.select(user, 1);
		poll.totalVotes = 3;

		run('/poll maxvotes 2');
		assert.equal(room.minorActivity, null);
	});

	it('should keep the vote cap when restored from room settings', () => {
		startPoll();
		run('/poll maxvotes 5');

		const restored = new Poll(room, room.settings.minorActivity);
		assert.equal(restored.maxVotes, 5);
	});
});
