'use strict';

const assert = require('./../assert');
const common = require('./../common');

let battle;

describe('Battle#onEvent', () => {
	afterEach(() => {
		battle.destroy();
	});

	it('should allow the addition of one or more event handlers to the battle engine', () => {
		battle = common.createBattle([[
			{ species: 'Pidgeot', ability: 'keeneye', moves: ['bulkup'] },
		], [
			{ species: 'Talonflame', ability: 'galewings', moves: ['peck'] },
		]]);
		let eventCount = 0;
		let eventCount2 = 0;
		battle.onEvent('Hit', battle.format, () => {
			eventCount++;
		});
		battle.onEvent('Hit', battle.format, () => {
			eventCount++;
			eventCount2++;
		});
		battle.onEvent('ModifyDamage', battle.format, () => {
			return 5;
		});
		battle.makeChoices('move bulkup', 'move peck');
		assert.equal(eventCount, 4);
		assert.equal(eventCount2, 2);
		assert.equal(battle.p1.active[0].maxhp - battle.p1.active[0].hp, 5);
	});

	it('should support and resolve priorities correctly', () => {
		battle = common.createBattle([[
			{ species: 'Pidgeot', ability: 'keeneye', moves: ['bulkup'] },
		], [
			{ species: 'Talonflame', ability: 'galewings', moves: ['peck'] },
		]]);
		let eventCount = 0;
		const modHandler = function (count) {
			return function () {
				assert.equal(eventCount, count);
				eventCount++;
			};
		};
		for (let i = 0; i < 9; i++) {
			battle.onEvent('ModifyDamage', battle.format, -i, modHandler(i));
		}
		battle.makeChoices('move bulkup', 'move peck');
		assert.equal(eventCount, 9);
	});

	it('should throw if a callback is not given for the event handler', () => {
		battle = common.createBattle([[
			{ species: 'Pidgeot', ability: 'keeneye', moves: ['bulkup'] },
		], [
			{ species: 'Talonflame', ability: 'galewings', moves: ['peck'] },
		]]);
		assert.throws(() => battle.onEvent(), TypeError);
		assert.throws(() => { battle.onEvent('Hit'); }, TypeError);
		assert.throws(() => { battle.onEvent('Hit', battle.format); }, TypeError);
	});
});

describe('Battle event handlers', () => {
	afterEach(() => {
		battle.destroy();
	});

	it('should preserve relay values and move callbacks when no registered handler matches', () => {
		battle = common.createBattle([[
			{ species: 'Pidgeot', moves: ['peck'] },
		], [
			{ species: 'Talonflame', moves: ['peck'] },
		]]);
		const pokemon = battle.p1.active[0];
		const targets = [pokemon, battle.p2.active[0]];
		const relay = [false, 0];
		assert.equal(battle.runEvent('TestEvent', pokemon), true);
		assert.equal(battle.runEvent('TestEvent', pokemon, null, null, false), false);
		assert.equal(battle.runEvent('TestEvent', pokemon, null, null, 2 ** 20), battle.modify(2 ** 20, 1));
		assert.equal(battle.runEvent('TestEvent', targets, null, null, relay), relay);
		assert.deepEqual(battle.runEvent('TestEvent', targets), [true, true]);

		const move = { ...battle.dex.moves.get('peck'), onTestEvent: value => value + 1 };
		assert.equal(battle.runEvent('TestEvent', pokemon, null, move, 100, true), 101);
	});

	it('should pick up direct item changes and use the current item state', () => {
		battle = common.createBattle([[
			{ species: 'Pidgeot', item: 'Choice Band', moves: ['peck'] },
		], [
			{ species: 'Talonflame', moves: ['peck'] },
		]]);
		const pokemon = battle.p1.active[0];
		assert.equal(battle.runEvent('ModifyAtk', pokemon, null, null, 100), 150);

		pokemon.item = '';
		assert.equal(battle.runEvent('ModifyAtk', pokemon, null, null, 100), 100);
		pokemon.item = 'choiceband';
		assert.equal(battle.runEvent('ModifyAtk', pokemon, null, null, 100), 150);

		pokemon.itemState = battle.initEffectState({ id: pokemon.item, target: pokemon });
		const handler = battle.eventHandlers.findAll(pokemon, 'ModifyAtk')
			.find(h => h.effect.id === 'choiceband');
		assert.equal(handler.state, pokemon.itemState);
	});

	it('should update the handler index after setting, deleting, and clearing volatile states', () => {
		battle = common.createBattle([[
			{ species: 'Pidgeot', moves: ['peck'] },
		], [
			{ species: 'Talonflame', moves: ['peck'] },
		]]);
		const pokemon = battle.p1.active[0];
		const flinch = () => battle.eventHandlers.findAll(pokemon, 'BeforeMove').find(h => h.effect.id === 'flinch');
		assert.equal(flinch(), undefined);
		const state = battle.initEffectState({ id: 'flinch', target: pokemon });
		pokemon.volatiles.set('flinch', state);
		assert.equal(flinch().state, state);
		pokemon.volatiles.delete('flinch');
		assert.equal(flinch(), undefined);

		pokemon.volatiles.set('flinch', state);
		assert.equal(flinch().state, state);
		pokemon.volatiles.clear();
		assert.equal(flinch(), undefined);
	});

	it('should expire a duration-only side condition after deserializing', () => {
		battle = common.createBattle([[
			{ species: 'Pidgeot', moves: ['reflect'] },
		], [
			{ species: 'Talonflame', moves: ['peck'] },
		]]);
		battle.p1.addSideCondition('reflect', battle.p1.active[0]);
		battle.fieldEvent('Residual');
		assert.equal(battle.p1.sideConditions.get('reflect').duration, 4);
		battle.p1.sideConditions.get('reflect').duration = 1;

		const restored = battle.constructor.fromJSON(JSON.stringify(battle));
		battle.destroy();
		battle = restored;
		assert.equal(battle.p1.sideConditions.get('reflect')?.duration, 1);
		battle.fieldEvent('Residual');
		assert.equal(battle.p1.getSideCondition('reflect'), null);
	});

	it('should update handlers when a shared side condition changes in a Multi Battle', () => {
		battle = common.createBattle({ gameType: 'multi' }, [
			[{ species: 'Pidgeot', moves: ['peck'] }],
			[{ species: 'Talonflame', moves: ['peck'] }],
			[{ species: 'Corviknight', moves: ['reflect'] }],
			[{ species: 'Staraptor', moves: ['peck'] }],
		]);
		const reflectHandlers = () => battle.eventHandlers.findAll(battle.p1.active[0], 'ModifyDamage')
			.filter(handler => handler.effect.id === 'reflect');
		assert.equal(reflectHandlers().length, 0);
		battle.p3.addSideCondition('reflect', battle.p3.active[0]);
		assert.equal(reflectHandlers().length, 1);
		battle.p3.removeSideCondition('reflect');
		assert.equal(reflectHandlers().length, 0);
	});
});
