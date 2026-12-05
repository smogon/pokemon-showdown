'use strict';

const assert = require('./../../assert');
const common = require('./../../common');

let battle;

describe('Sketch', () => {
	afterEach(() => battle.destroy());

	describe('[Gen 4]', () => {
		it('should copy Baton Pass from the replacement', () => {
			battle = common.gen(4).createBattle([[
				{ species: 'Jolteon', moves: ['batonpass'] },
				{ species: 'Vaporeon', moves: ['splash'] },
			], [
				{ species: 'Smeargle', moves: ['sketch'] },
			]]);
			battle.makeChoices('move batonpass', 'move sketch');
			battle.makeChoices('switch 2');

			assert.equal(battle.p2.active[0].moves[0], 'batonpass');
		});

		it(`should copy Healing Wish from the Healing Wish replacement`, () => {
			battle = common.gen(4).createBattle([[
				{ species: 'Ninjask', moves: ['healingwish'] },
				{ species: 'Shuckle', moves: ['sleeptalk'] },
			], [
				{ species: 'Smeargle', moves: ['sketch'] },
			]]);
			battle.makeChoices();
			battle.makeChoices('switch 2');

			assert.equal(battle.p2.active[0].moves[0], 'healingwish');
		});

		it(`should copy Assist after calling Healing Wish`, () => {
			battle = common.gen(4).createBattle([[
				{ species: 'Ninjask', moves: ['assist'] },
				{ species: 'Shuckle', moves: ['healingwish'] },
			], [
				{ species: 'Smeargle', moves: ['sketch'] },
			]]);
			battle.makeChoices();
			battle.makeChoices('switch 2');

			assert.equal(battle.p2.active[0].moves[0], 'assist');
		});

		it('should copy U-turn from the replacement after a Pursuit interception', () => {
			battle = common.gen(4).createBattle({ gameType: 'doubles' }, [[
				{ species: 'Jolteon', moves: ['uturn'] },
				{ species: 'Linoone', moves: ['splash'] },
				{ species: 'Vaporeon', moves: ['splash'] },
			], [
				{ species: 'Furret', moves: ['pursuit'] },
				{ species: 'Smeargle', moves: ['sketch'] },
			]]);
			battle.makeChoices('move uturn 1, move splash', 'move pursuit 1, move sketch 1');
			battle.makeChoices('switch 3, pass');

			assert.log(battle, '|move|p2a: Furret|Pursuit|p1a: Jolteon|[from] Pursuit');
			assert.equal(battle.p2.active[1].moves[0], 'uturn');
		});
	});
});
