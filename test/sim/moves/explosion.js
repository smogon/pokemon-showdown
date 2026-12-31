'use strict';

const assert = require('../../assert');
const common = require('../../common');

let battle;

describe('Explosion', () => {
	afterEach(() => {
		battle.destroy();
	});

	it('should not halve defense', () => {
		battle = common.createBattle([[
			{ species: "Metagross", nature: "Adamant", moves: ['explosion'] },
		], [
			{ species: "Hippowdon", nature: "Impish", evs: { hp: 252, def: 252 }, moves: ['splash'] },
		]]);
		battle.makeChoices('move explosion', 'move splash');
		const hippo = battle.p2.active[0];
		const damage = hippo.maxhp - hippo.hp;
		assert.bounded(damage, [164, 193]);
	});

	describe('[Gen 4]', () => {
		it('should halve defense', () => {
			battle = common.gen(4).createBattle([[
				{ species: "Metagross", nature: "Adamant", moves: ['explosion'] },
			], [
				{ species: "Hippowdon", nature: "Impish", evs: { hp: 252, def: 252 }, moves: ['splash'] },
			]]);
			battle.makeChoices('move explosion', 'move splash');
			const hippo = battle.p2.active[0];
			const damage = hippo.maxhp - hippo.hp;
			assert.bounded(damage, [327, 385]);
		});
	});

	describe('[Gen 1]', () => {
		it(`Explosion should build rage, even if it misses`, () => {
			// Explosion hits
			battle = common.gen(1).createBattle([[
				{ species: 'golem', moves: ['explosion'] },
			], [
				{ species: 'aerodactyl', moves: ['rage'] },
			]]);
			battle.makeChoices();
			assert.log(battle, '|-boost|');

			// Explosion misses
			battle = common.gen(1).createBattle([[
				{ species: 'golem', moves: ['explosion'] },
			], [
				{ species: 'aerodactyl', moves: ['rage'] },
			]]);
			// Modding accuracy so Explosion always misses
			battle.onEvent('Accuracy', battle.format, (accuracy, target, pokemon, move) => {
				return move.id === 'rage';
			});
			battle.makeChoices('move explosion', 'move rage');
			assert.log(battle, '|-boost|');

			// Explosion misses against a Ghost-type
			battle = common.gen(1).createBattle([[
				{ species: 'golem', moves: ['explosion'] },
			], [
				{ species: 'gastly', moves: ['rage'] },
			]]);
			battle.makeChoices();
			assert.log(battle, '|-boost|');
		});

		it(`Explosion should faint the user when the target is semi-invulnerable`, () => {
			// Explosion hits
			battle = common.gen(1).createBattle([[
				{ species: 'golem', moves: ['explosion'] },
			], [
				{ species: 'aerodactyl', moves: ['fly'] },
			]]);
			battle.makeChoices();
			assert.fainted(battle.p1.active[0]);
		});

		describe('Metronome after a Substitute breaks', () => {
			beforeEach(() => {
				battle = common.gen(1).createBattle({ seed: [1, 1, 1, 948] }, [[
					{ species: 'clefable', moves: ['splash', 'icebeam', 'metronome'] },
				], [
					{ species: 'rhydon', moves: ['substitute', 'tailwhip'] },
					{ species: 'golem', moves: ['splash'] },
				]]);
				battle.makeChoices('move splash', 'move substitute');
				battle.makeChoices('move icebeam', 'move tailwhip');
				assert.log(battle, '|-end|p2a: Rhydon|Substitute');
				battle.makeChoices('move splash', 'switch golem');
				battle.makeChoices('move splash', 'switch rhydon');
			});

			it('should faint the user when Explosion hits', () => {
				const rhydon = battle.p2.active[0];
				const hp = rhydon.hp;
				battle.makeChoices('move metronome', 'move tailwhip');
				assert.log(battle, '|move|p1a: Clefable|Explosion|p2a: Rhydon|[from] move: Metronome');
				assert.notEqual(rhydon.hp, hp);
				assert.fainted(battle.p1.active[0]);
			});

			it('should faint the user when Explosion misses', () => {
				battle.onEvent('Accuracy', battle.format, (accuracy, target, pokemon, move) => {
					if (move.id === 'explosion') return 0;
				});
				assert.hurtsBy(battle.p2.active[0], 0, () => battle.makeChoices('move metronome', 'move tailwhip'));
				assert.log(battle, '|move|p1a: Clefable|Explosion|p2a: Rhydon|[from] move: Metronome');
				assert.log(battle, '|-miss|p1a: Clefable');
				assert.fainted(battle.p1.active[0]);
			});
		});

		it(`Explosion should spare the user if Metronome calls it and it breaks a Substitute`, () => {
			battle = common.gen(1).createBattle({ seed: [1, 1, 1, 152], forceRandomChance: true }, [[
				{ species: 'clefable', moves: ['splash', 'metronome'] },
			], [
				{ species: 'rhydon', moves: ['substitute', 'splash'] },
			]]);
			battle.makeChoices('move splash', 'move substitute');
			battle.makeChoices('move metronome', 'move splash');
			assert.log(battle, '|move|p1a: Clefable|Explosion|p2a: Rhydon|[from] move: Metronome');
			assert.log(battle, '|-end|p2a: Rhydon|Substitute');
			assert.fullHP(battle.p1.active[0]);
		});
	});
});
