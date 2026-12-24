'use strict';

const assert = require('../../assert');
const common = require('../../common');

let battle;

describe('Copycat', () => {
	afterEach(() => {
		battle.destroy();
	});

	it('should be able to copy called moves', () => {
		battle = common.createBattle([[
			{ species: 'riolu', ability: 'steadfast', moves: ['copycat'] },
		], [
			{ species: 'luxray', moves: ['eerieimpulse', 'roar'] },
		]]);

		battle.makeChoices();
		battle.makeChoices('auto', 'move roar');
		assert.statStage(battle.p2.active[0], 'spa', -4);
	});

	describe('[Gen 4]', () => {
		it('should not be able to copy called moves', () => {
			battle = common.gen(4).createBattle([[
				{ species: 'bonsly', ability: 'sturdy', moves: ['copycat'] },
			], [
				{ species: 'ampharos', ability: 'static', moves: ['growl', 'counter'] },
			]]);
			battle.makeChoices();
			battle.makeChoices('auto', 'move counter');
			assert.statStage(battle.p2.active[0], 'atk', -1);
		});

		it('should copy a move attempted after Spite drained its PP', () => {
			battle = common.gen(4).createBattle({ gameType: 'doubles' }, [[
				{ species: 'Deoxys', moves: ['sleeptalk', 'spite'] },
				{ species: 'Bonsly', moves: ['sleeptalk', 'copycat'] },
			], [
				{ species: 'Arbok', moves: ['leer', 'sleeptalk'] },
				{ species: 'Shuckle', moves: ['sleeptalk'] },
			]]);
			const arbok = battle.p2.active[0];
			arbok.getMoveData('leer').pp = 2;
			battle.makeChoices('move sleeptalk, move sleeptalk', 'move leer, move sleeptalk');
			battle.makeChoices('move spite 1, move copycat', 'move leer, move sleeptalk');

			assert.logOrder(battle, ['|cant|p2a: Arbok|nopp|Leer', '|move|p1b: Bonsly|Copycat']);
			assert.statStage(arbok, 'def', -1);
		});
	});
});
