'use strict';

const assert = require('../../assert');
const common = require('../../common');

let battle;

// tests are derived from the following post and related quotes:
// https://www.smogon.com/forums/threads/scarlet-violet-battle-mechanics-research.3709545/post-9417627
describe('Stone Axe', () => {
	afterEach(() => {
		battle.destroy();
	});

	it(`should set up Stealth Rock on the side of the opponent`, () => {
		battle = common.createBattle([[
			{ species: 'kleavor', ability: 'noguard', moves: ['stoneaxe'] },
		], [
			{ species: 'registeel', moves: ['splash'] },
		]]);

		battle.makeChoices();
		assert(battle.p2.sideConditions.has('stealthrock'));
	});

	it(`should set up Stealth Rock on the side of the opponent, not necessarily the target, in a double battle`, () => {
		battle = common.createBattle({ gameType: 'doubles' }, [[
			{ species: 'kleavor', ability: 'noguard', moves: ['stoneaxe'] },
			{ species: 'pikachu', moves: ['splash'] },
		], [
			{ species: 'squirtle', moves: ['splash'] },
			{ species: 'bulbasaur', moves: ['splash'] },
		]]);

		battle.makeChoices('move stoneaxe -2, move splash', 'move splash, move splash');

		assert.false(battle.p1.sideConditions.has('stealthrock'));
		assert(battle.p2.sideConditions.has('stealthrock'));
	});

	it(`should still set up Stealth Rock on the side of the opponent that is behind a Substitute`, () => {
		battle = common.createBattle([[
			{ species: 'kleavor', ability: 'noguard', moves: ['stoneaxe'] },
		], [
			{ species: 'regieleki', moves: ['substitute'] },
		]]);

		battle.makeChoices();
		assert(battle.p2.sideConditions.has('stealthrock'));
	});

	it(`should not set up Stealth Rock if the move does not hit opponent or its Substitute`, () => {
		battle = common.createBattle([[
			{ species: 'kleavor', moves: ['stoneaxe'] },
		], [
			{ species: 'regieleki', moves: ['protect'] },
		]]);

		battle.makeChoices();
		assert.false(battle.p2.sideConditions.has('stealthrock'));
	});

	it('should not be bounced back by Magic Bounce', () => {
		battle = common.createBattle([[
			{ species: 'kleavor', ability: 'noguard', moves: ['stoneaxe'] },
		], [
			{ species: 'registeel', ability: 'magicbounce', moves: ['splash'] },
		]]);

		battle.makeChoices();
		assert.false(battle.p1.sideConditions.has('stealthrock'));
		assert(battle.p2.sideConditions.has('stealthrock'));
	});

	it('should have its Stealth Rock prevented by Sheer Force', () => {
		battle = common.createBattle([[
			{ species: 'kleavor', ability: 'sheerforce', moves: ['stoneaxe'] },
		], [
			{ species: 'registeel', ability: 'noguard', moves: ['splash'] },
		]]);

		battle.makeChoices();
		assert.false(battle.p2.sideConditions.has('stealthrock'));
	});

	it(`should not set Stealth Rock when the user faints from Rocky Helmet`, () => {
		battle = common.createBattle([[
			{ species: 'kleavor', ability: 'noguard', item: 'focussash', moves: ['stoneaxe'] },
			{ species: 'wynaut', moves: ['sleeptalk'] },
		], [
			{ species: 'regieleki', item: 'rockyhelmet', moves: ['sheercold'] },
		]]);

		battle.makeChoices(); // Kleavor will faint to the Rocky Helmet
		assert.false(battle.p2.sideConditions.has('stealthrock'));
	});
});
