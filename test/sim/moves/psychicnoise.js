'use strict';

const assert = require('./../../assert');
const common = require('./../../common');

let battle;

describe('Psychic Noise', () => {
	afterEach(() => {
		battle.destroy();
	});

	it(`should prevent the target from healing, like Heal Block`, () => {
		battle = common.createBattle([[
			{ species: 'Wynaut', ability: 'battlearmor', moves: ['softboiled', 'sleeptalk'] },
		], [
			{ species: 'Regieleki', moves: ['psychicnoise'] },
		]]);
		const wynaut = battle.p1.active[0];
		battle.makeChoices();
		assert.false.fullHP(wynaut);
		assert.cantMove(() => battle.choose('p1', 'move softboiled'));
	});

	it(`should prevent the target's ally from healing it with Life Dew`, () => {
		battle = common.createBattle({ gameType: 'doubles' }, [[
			{ species: 'Wynaut', ability: 'battlearmor', moves: ['sleeptalk'] },
			{ species: 'Blissey', ability: 'battlearmor', moves: ['lifedew'] },
		], [
			{ species: 'Regieleki', moves: ['psychicnoise'] },
			{ species: 'Mew', moves: ['watergun'] },
		]]);
		const wynaut = battle.p1.active[0];
		const blissey = battle.p1.active[1];
		battle.makeChoices('auto', 'move psychicnoise 1, move watergun 2');
		assert.false.fullHP(wynaut, `Wynaut should not be healed, because it is affected by Psychic Noise`);
		assert.fullHP(blissey, `Blissey should be healed, because it is not affected by Psychic Noise`);
	});

	it('should report blocked Heal Pulse recovery only once', () => {
		battle = common.createBattle({ gameType: 'doubles' }, [[
			{ species: 'Mew', moves: ['healpulse'] },
			{ species: 'Squirtle', moves: ['splash'] },
		], [
			{ species: 'Regieleki', moves: ['psychicnoise'] },
			{ species: 'Magikarp', moves: ['splash'] },
		]]);
		battle.makeChoices('move healpulse -2, move splash', 'move psychicnoise 2, move splash');
		assert.log(battle, '|-block|p1b: Squirtle|move: Heal Block|Heal Pulse');
		assert.false.log(battle, '|-fail|');
	});

	it('should only report the overall failure when Lunar Blessing cannot heal anyone', () => {
		battle = common.createBattle({ gameType: 'doubles' }, [[
			{ species: 'Cresselia', moves: ['lunarblessing'] },
			{ species: 'Squirtle', moves: ['splash'] },
		], [
			{ species: 'Regieleki', moves: ['psychicnoise'] },
			{ species: 'Magikarp', moves: ['splash'] },
		]]);
		battle.makeChoices('move lunarblessing, move splash', 'move psychicnoise 2, move splash');
		assert.false.fullHP(battle.p1.active[1]);
		assert.false.log(battle, '|cant|');
		assert.log(battle, '|-fail|p1a: Cresselia');
	});
});
