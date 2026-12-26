'use strict';
const assert = require('assert').strict;
const { makeUser, destroyUser } = require('../users-utils');

const delay = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Async chat filters', () => {
	let room, user, connection;
	const filter = message => {
		if (message.startsWith('/')) return;
		if (message === 'error') return Promise.reject(new Error('classifier down'));
		return delay(message.startsWith('slow') ? 30 : 0).then(() => !message.includes('bad'));
	};
	const say = message => Chat.parseUserInput(message, room, user, connection);
	const chatLines = () => room.log.log.filter(l => l.startsWith('|c')).map(l => l.split('|').pop());

	before(() => {
		Chat.loadPlugins();
		Chat.asyncFilters.push(filter);
	});
	after(() => Chat.asyncFilters.splice(Chat.asyncFilters.indexOf(filter), 1));
	beforeEach(() => {
		room = Rooms.createChatRoom('asyncfilter', 'Async Filter');
		user = makeUser('Filtered User');
		connection = user.connections[0];
		user.joinRoom(room);
	});
	afterEach(() => {
		destroyUser(user);
		room.destroy();
	});

	it('blocks, and keeps checked messages in order', async () => {
		['slow bad', 'slow good', 'fast'].forEach(say);
		assert.deepEqual(chatLines(), []);
		await delay(100);
		assert.deepEqual(chatLines(), ['slow good', 'fast']);
		assert.equal(Chat.pendingInput.has(connection), false);
	});
	it('runs unchecked input immediately, even behind a pending check', () => {
		say('slow good');
		say('/leave asyncfilter');
		assert.equal(user.id in room.users, false);
	});
	it('applies permission checks after the wait', async () => {
		say('slow good');
		room.mute(user);
		await delay(60);
		assert.deepEqual(chatLines(), []);
	});
	it('allows the message if a check fails', async () => {
		const monitor = global.Monitor;
		const crashlog = monitor.crashlog;
		monitor.crashlog = () => {};
		try {
			say('error');
			await delay(20);
		} finally {
			monitor.crashlog = crashlog;
		}
		assert.deepEqual(chatLines(), ['error']);
	});
});
