'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('UNO', () => {
	let UNO, room, users, game;

	before(() => {
		UNO = require('../../../dist/server/chat-plugins/uno').UNO;
		room = Rooms.createChatRoom('unotest');
		users = ['Uno One', 'Uno Two', 'Uno Three', 'Uno Four'].map(name => makeUser(name));
	});

	after(() => {
		if (room.game) room.game.destroy();
		for (const user of users) destroyUser(user);
		room.destroy();
	});

	it('should still skip the player who drew 4 if the Wild +4 player is disqualified', () => {
		game = room.game = new UNO(room, 4, true);
		for (const user of users) game.joinGame(user);
		game.onStart();

		const [player, nextPlayer, playerAfter] = game.players;
		game.direction = 1;
		game.state = 'play';
		game.currentPlayer = player;
		game.topCard = { value: '1', color: 'Red', name: 'Red 1' };
		game.lastColor = 'Red';
		player.cardLock = null;
		player.hand = ['Wild +4', 'Blue 1', 'Blue 2'].map(name => ({
			name, color: name.startsWith('Wild') ? 'Black' : 'Blue', value: name.split(' ')[1],
		}));
		const handSize = nextPlayer.hand.length;

		game.onPlay(player, 'Wild +4');
		assert.equal(nextPlayer.hand.length, handSize + 4);

		game.eliminate(player);
		assert.equal(game.currentPlayer, playerAfter);
		assert.false(game.isPlusFour);
	});

	it('should not start another turn after the game ends', async () => {
		game = room.game = new UNO(room, 4, true);
		for (const user of users) game.joinGame(user);
		game.onStart();

		game.nextTurn();
		game.destroy();
		const messages = [];
		game.sendToRoom = message => messages.push(message);
		await new Promise(resolve => { setImmediate(resolve); });

		assert.deepEqual(messages, []);
	});
});
