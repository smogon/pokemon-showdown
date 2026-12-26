'use strict';

const assert = require('./../../assert');
const common = require('./../../common');

let battle;

describe(`Baton Pass`, () => {
	afterEach(() => {
		battle.destroy();
	});

	it(`should switch the user out, passing with it a variety of effects`, () => {
		battle = common.createBattle([[
			{ species: 'wynaut', moves: ['focusenergy', 'substitute', 'swordsdance', 'batonpass'] },
			{ species: 'wingull', moves: ['sleeptalk'] },
		], [
			{ species: 'pichu', ability: 'noguard', moves: ['leechseed'] },
		]]);
		for (let i = 1; i < 5; i++) battle.makeChoices('move ' + i, 'auto');
		battle.makeChoices('switch wingull');
		const wingull = battle.p1.active[0];
		assert.species(wingull, 'Wingull');
		assert.statStage(wingull, 'atk', 2);
		assert(wingull.volatiles.has('focusenergy'));
		assert(wingull.volatiles.has('substitute'));
		assert(wingull.volatiles.has('leechseed'));
	});

	it(`should fail to switch the user out if no Pokemon can be switched in`, () => {
		battle = common.createBattle([[
			{ species: 'wynaut', moves: ['batonpass'] },
		], [
			{ species: 'pichu', moves: ['swordsdance'] },
		]]);
		battle.makeChoices();
		assert.log(battle, '|-fail');

		battle = common.createBattle({ gameType: 'doubles' }, [[
			{ species: 'wynaut', moves: ['batonpass'] },
			{ species: 'pichu', moves: ['swordsdance'] },
		], [
			{ species: 'pichu', moves: ['swordsdance'] },
			{ species: 'pichu', moves: ['swordsdance'] },
		]]);
		battle.makeChoices();
		assert.log(battle, '|-fail');
	});
});
