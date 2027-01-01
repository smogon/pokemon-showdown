'use strict';

const assert = require('./../../assert');
const common = require('./../../common');

let battle;

describe('Booster Energy', () => {
	afterEach(() => {
		battle.destroy();
	});

	it(`should not activate before Sticky Web when switching in`, () => {
		battle = common.createBattle([[
			{ species: 'Abra', ability: 'synchronize', moves: ['teleport'] },
			{ species: 'Iron Bundle', ability: 'quarkdrive', item: 'boosterenergy', moves: ['sleeptalk'] },
		], [
			{ species: 'Ribombee', ability: 'shielddust', moves: ['stickyweb'] },
		]]);

		battle.makeChoices();
		battle.makeChoices('switch 2');
		const bundle = battle.p1.active[0];
		assert.equal(bundle.abilityState.bestStat, 'spa',
			`Iron Bundle's Speed should have been lowered before Booster Energy activated, boosting its SpA instead.`);
	});

	it(`should activate right after weather changes`, () => {
		battle = common.createBattle({ gameType: 'doubles' }, [[
			{ species: 'Ninetales-Alola', ability: 'snowwarning', moves: ['sleeptalk'] },
			{ species: 'Roaring Moon', item: 'boosterenergy', ability: 'protosynthesis', moves: ['sleeptalk'] },
		], [
			{ species: 'Incineroar', ability: 'intimidate', moves: ['sleeptalk'] },
			{ species: 'Torkoal', ability: 'drought', moves: ['sleeptalk'] },
		]]);

		const roaringMoon = battle.p1.active[1];
		assert.equal(roaringMoon.abilityState.bestStat, 'atk');
		assert.equal(battle.field.weather, 'sunnyday');
	});

	it(`should activate when Magic Room expires if sunlight ended while the item was suppressed`, () => {
		battle = common.createBattle([[
			{ species: 'Scream Tail', ability: 'protosynthesis', item: 'boosterenergy', moves: ['sleeptalk', 'magicroom'] },
		], [
			{ species: 'Torkoal', ability: 'drought', moves: ['sleeptalk', 'raindance'] },
		]]);

		const tail = battle.p1.active[0];
		assert.equal(tail.abilityState.bestStat, 'spd');
		battle.makeChoices('move magicroom', 'auto');
		battle.makeChoices('auto', 'move raindance');
		assert.holdsItem(tail);
		assert(!tail.abilityState.bestStat);

		for (let i = 0; i < 3; i++) battle.makeChoices(); // Magic Room expires
		assert.false.holdsItem(tail);
		assert(tail.abilityState.fromBooster);
		assert.equal(tail.abilityState.bestStat, 'spd');
	});

	it(`should activate Quark Drive when Magic Room ends after switching in`, () => {
		battle = common.createBattle([[
			{ species: 'Abra', moves: ['sleeptalk'] },
			{ species: 'Iron Bundle', ability: 'quarkdrive', item: 'boosterenergy', moves: ['sleeptalk'] },
		], [
			{ species: 'Alakazam', moves: ['sleeptalk', 'magicroom'] },
		]]);

		battle.makeChoices('auto', 'move magicroom');
		battle.makeChoices('switch 2', 'auto');
		const bundle = battle.p1.active[0];
		assert.holdsItem(bundle);
		assert(!bundle.abilityState.bestStat);

		battle.makeChoices('auto', 'move magicroom');
		assert.false.holdsItem(bundle);
		assert(bundle.abilityState.fromBooster);
		assert.equal(bundle.abilityState.bestStat, 'spe');
	});
});
