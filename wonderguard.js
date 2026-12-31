'use strict';

const assert = require('./test/assert');
const common = require('./test/common');

let battle;

describe('Wonder Guard', () => {
	afterEach(() => {
		battle.destroy();
	});

	it('Should not take crash damage after Wonder Guard catches Hi-Jump-Kick', () => {
		battle = common.gen(3).createBattle(
			{ forceRandomChance: true },
			[
				[
					{ species: 'Shedinja', ability: 'Wonder Guard', moves: ['Harden'] },
					{ species: 'Medicham', ability: 'Pure Power', moves: ['High Jump Kick'] },
				],
				[
					{ species: 'Gardevoir', ability: 'Trace', moves: ['Double Team'] },
				],
			]
		);
		battle.makeChoices('switch 2', 'move Double Team');
		battle.makeChoices('move High Jump Kick', 'move Double Team');
		const Medicham = battle.p1.active[0];
		const damage = Medicham.maxhp - Medicham.hp;
		console.log('Damage Taken: ', damage);
		assert.equal(damage, 0);
	});

	it('Should not take crash damage after Wonder Guard catches Recoil', () => {
		battle = common.gen(3).createBattle(
			{ forceRandomChance: true },
			[
				[
					{ species: 'Shedinja', ability: 'Wonder Guard', moves: ['Harden'] },
					{ species: 'Medicham', ability: 'Pure Power', moves: ['Take Down'] },
				],
				[
					{ species: 'Gardevoir', ability: 'Trace', moves: ['Double Team'] },
				],
			]
		);
		battle.makeChoices('switch 2', 'move Double Team');
		battle.makeChoices('move Take Down', 'move Double Team');
		const Medicham = battle.p1.active[0];
		const damage = Medicham.maxhp - Medicham.hp;
		console.log('Damage Taken: ', damage);
		assert.equal(damage, 0);
	});

	it('Should not take crash damage after Wonder Guard catches Jump-Kick', () => {
		battle = common.gen(3).createBattle(
			{ forceRandomChance: true },
			[
				[
					{ species: 'Shedinja', ability: 'Wonder Guard', moves: ['Harden'] },
					{ species: 'Medicham', ability: 'Pure Power', moves: ['Jump Kick'] },
				],
				[
					{ species: 'Gardevoir', ability: 'Trace', moves: ['Double Team'] },
				],
			]
		);
		battle.makeChoices('switch 2', 'move Double Team');
		battle.makeChoices('move Jump Kick', 'move Double Team');
		const Medicham = battle.p1.active[0];
		const damage = Medicham.maxhp - Medicham.hp;
		console.log('Damage Taken: ', damage);
		assert.equal(damage, 0);
	});

	it('Should not take crash damage after paralyzed interacting with Wonder Guard target', () => {
		battle = common.gen(3).createBattle(
			{ forceRandomChance: true },
			[
				[
					{ species: 'Shedinja', ability: 'Wonder Guard', moves: ['Harden'] },
					{ species: 'Medicham', ability: 'Pure Power', moves: ['High Jump Kick'] },
				],
				[
					{ species: 'Gardevoir', ability: 'Trace', moves: ['Thunder Wave'] },
				],
			]
		);
		battle.makeChoices('switch 2', 'move Thunder Wave');
		assert.equal(battle.p1.active[0].status, 'par');
		battle.makeChoices('move High Jump Kick', 'move Thunder Wave');
		const Medicham = battle.p1.active[0];
		const damage = Medicham.maxhp - Medicham.hp;
		console.log('Damage Taken: ', damage);
		assert.equal(damage, 0);
	});
});
