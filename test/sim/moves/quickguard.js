'use strict';

const assert = require('../../assert');
const common = require('../../common');

let battle;

describe('Quick Guard', () => {
	afterEach(() => {
		battle.destroy();
	});

	it('should block priority moves before Psychic Terrain', () => {
		battle = common.createBattle({ gameType: 'doubles' }, [[
			{ species: 'Dragonite', moves: ['extremespeed'] },
			{ species: 'Magikarp', moves: ['sleeptalk'] },
		], [
			{ species: 'Indeedee-F', ability: 'psychicsurge', moves: ['sleeptalk'] },
			{ species: 'Gallade', moves: ['quickguard'] },
		]]);

		battle.makeChoices('move extremespeed 1, move sleeptalk', 'move sleeptalk, move quickguard');

		assert.log(battle, '|-activate|p2a: Indeedee|move: Quick Guard');
		assert.false.log(battle, '|-activate|p2a: Indeedee|move: Psychic Terrain');
	});
});
