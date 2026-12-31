'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('Ladder tracker', () => {
	let trackers, room, user, forcedPrefixes;

	const run = message => {
		new Chat.CommandContext({ message, room, user, connection: user.connections[0] }).parse();
	};
	const createTracker = command => {
		const deadline = new Date(Date.now() + 60 * 60 * 1000).toISOString();
		run(`${command} rating=1500, prefix=laddertest, format=gen9ou, deadline=${deadline}`);
		return trackers[room.roomid];
	};
	const assertStopped = tracker => {
		assert.false(tracker.started, `The leaderboard should no longer be checked`);
		assert.false(tracker.final, `The final leaderboard should no longer be scheduled`);
	};

	before(() => {
		Chat.loadPlugins();
		trackers = require('../../../dist/server/chat-plugins/laddertours').trackers;
		forcedPrefixes = Config.forcedprefixes;
		Config.forcedprefixes = [];
		room = Rooms.createChatRoom('laddertrackertest');
		user = makeUser('Ladder Tester');
		user.setGroup('~');
		user.joinRoom(room);
	});

	afterEach(() => {
		if (trackers[room.roomid]) run('/laddertrack end');
	});

	after(() => {
		Config.forcedprefixes = forcedPrefixes;
		destroyUser(user);
		room.destroy();
	});

	it('should stop the old tracker when it is overridden', () => {
		const oldTracker = createTracker('/laddertrack');
		assert(oldTracker.started && oldTracker.final);

		const newTracker = createTracker('/laddertrack override');
		assert.notEqual(newTracker, oldTracker);
		assertStopped(oldTracker);
		assert(newTracker.started && newTracker.final);
	});

	it('should not post a final leaderboard after the tracker is ended', () => {
		const tracker = createTracker('/laddertrack');
		run('/laddertrack end');
		assertStopped(tracker);
	});
});
