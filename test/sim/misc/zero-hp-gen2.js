'use strict';

const assert = require('./../../assert');
const common = require('./../../common');

let battle;

/**
 * In Gen 2, Perish Song's faint check is the last one of the turn, so a Pokemon that was sent out by it
 * and faints to Spikes starts the next turn with 0 HP. See `CheckFaint_PlayerThenEnemy` in pret/pokecrystal:
 * https://github.com/pret/pokecrystal/blob/master/engine/battle/core.asm
 */
describe('[Gen 2] Pokemon with 0 HP that have not fainted', () => {
	afterEach(() => {
		battle.destroy();
	});

	/** Sets up Spikes on both sides, then KOs the lead of Player 1 (and of Player 2, if `bothFaint`) with Perish Song. */
	function setUp(p1Team, p2Team, { bothFaint = false } = {}) {
		battle = common.gen(2).createBattle([
			[{ species: 'Misdreavus', moves: ['perishsong', 'spikes', 'sleeptalk'] }, ...p1Team],
			[{ species: 'Forretress', moves: ['spikes', 'sleeptalk'] }, ...p2Team],
		]);
		battle.makeChoices('move spikes', 'move spikes');
		battle.makeChoices('move perishsong', 'auto');
		battle.makeChoices('move sleeptalk', bothFaint ? 'move sleeptalk' : 'switch 2');
		battle.makeChoices('move sleeptalk', 'auto');
		battle.makeChoices('move sleeptalk', 'auto');
		assert.fainted(battle.p1.active[0]);
	}
	const zeroHP = pokemon => !!pokemon.volatiles['zerohp'];

	it(`should be able to move if it goes first, and faint afterwards`, () => {
		setUp([
			{ species: 'Shedinja', moves: ['agility'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Snorlax', moves: ['tackle'] },
		]);
		const shedinja = battle.p1.pokemon[1];
		battle.makeChoices('switch 2', '');
		assert.equal(battle.requestState, 'move');
		assert(zeroHP(shedinja));
		assert.false.fainted(shedinja);
		assert(battle.p1.activeRequest.side.pokemon[0].condition.startsWith('0/'), `The client needs to know it can still move`);

		battle.makeChoices('move agility', 'move tackle');
		assert.fainted(shedinja);
		assert.logOrder(battle, [
			'|move|p1a: Shedinja|Agility',
			'|faint|p1a: Shedinja',
		]);
		assert.false.log(battle, '|move|p2a: Snorlax|Tackle|p1a: Shedinja', `Fainting should end the turn in Gen 2`);
		assert.equal(battle.requestState, 'switch');
		assert.equal(battle.p1.pokemonLeft, 1);
	});

	it(`should faint without moving if the opponent goes first, even if the opponent does no damage`, () => {
		setUp([
			{ species: 'Shedinja', moves: ['tackle'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Crobat', moves: ['agility'] },
		]);
		const shedinja = battle.p1.pokemon[1];
		battle.makeChoices('switch 2', '');
		battle.makeChoices('move tackle', 'move agility');
		assert.fainted(shedinja);
		assert.false.log(battle, '|move|p1a: Shedinja|Tackle');
	});

	it(`should faint after the opponent switches`, () => {
		setUp([
			{ species: 'Shedinja', moves: ['tackle'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Snorlax', moves: ['tackle'] },
		]);
		const shedinja = battle.p1.pokemon[1];
		battle.makeChoices('switch 2', '');
		battle.makeChoices('move tackle', 'switch 2');
		assert.fainted(shedinja);
		assert.false.log(battle, '|move|p1a: Shedinja|Tackle');
	});

	it(`should faint after the opponent's Baton Pass finishes`, () => {
		setUp([
			{ species: 'Shedinja', moves: ['tackle'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Jolteon', moves: ['sleeptalk', 'batonpass'] },
		]);
		const shedinja = battle.p1.pokemon[1];
		battle.makeChoices('switch 2', '');
		battle.makeChoices('move tackle', 'move batonpass');
		assert.equal(battle.p2.requestState, 'switch');
		assert.false.fainted(shedinja);
		battle.makeChoices('', 'switch 2');
		assert.fainted(shedinja);
		assert.false.log(battle, '|move|p1a: Shedinja|Tackle');
		assert.equal(battle.p1.requestState, 'switch');
	});

	it(`should be able to pass its boosts with Baton Pass`, () => {
		setUp([
			{ species: 'Shedinja', moves: ['batonpass'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Shuckle', moves: ['sleeptalk'] },
		]);
		const [, shedinja, ditto] = battle.p1.pokemon;
		battle.makeChoices('switch 2', '');
		battle.boost({ atk: 2 }, shedinja);
		battle.makeChoices('move batonpass', 'auto');
		battle.makeChoices('switch 3', '');
		assert.equal(battle.p1.active[0], ditto);
		assert.statStage(ditto, 'atk', 2);
		assert.equal(battle.p1.pokemonLeft, 1);
		assert.equal(battle.requestState, 'move');
	});

	it(`should be able to switch out, but not come back`, () => {
		setUp([
			{ species: 'Shedinja', moves: ['tackle'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Snorlax', moves: ['tackle'] },
		]);
		const [, shedinja, ditto] = battle.p1.pokemon;
		battle.makeChoices('switch 2', '');
		battle.makeChoices('switch 3', 'move tackle');
		assert.equal(battle.p1.active[0], ditto);
		assert.log(battle, '|move|p2a: Snorlax|Tackle|p1a: Ditto', `Snorlax should still get to move`);
		assert.fainted(shedinja);
		assert.equal(shedinja.hp, 0);
		assert.equal(battle.p1.pokemonLeft, 1);
		assert.cantMove(() => battle.choose('p1', 'switch 3'));
	});

	it(`should not lose the battle until it faints`, () => {
		setUp([
			{ species: 'Shedinja', moves: ['tackle'] },
		], [
			{ species: 'Snorlax', moves: ['sleeptalk'] },
		]);
		battle.makeChoices('switch 2', '');
		assert.false(battle.ended);
		battle.makeChoices('move tackle', 'auto');
		assert(battle.ended);
		assert.equal(battle.winner, 'Player 2');
	});

	it(`should not faint if it recovers HP`, () => {
		setUp([
			{ species: 'Shedinja', moves: ['recover'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Shuckle', moves: ['sleeptalk'] },
		]);
		const shedinja = battle.p1.pokemon[1];
		battle.makeChoices('switch 2', '');
		battle.makeChoices('move recover', 'auto');
		assert.false.fainted(shedinja);
		assert.false(zeroHP(shedinja));
		assert.equal(battle.requestState, 'move');
	});

	it(`should be healed by Leftovers at the end of the same turn`, () => {
		setUp([
			{ species: 'Magikarp', item: 'leftovers', moves: ['sleeptalk'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Snorlax', moves: ['sleeptalk'] },
		]);
		const magikarp = battle.p1.pokemon[1];
		magikarp.sethp(1);
		battle.makeChoices('switch 2', '');
		assert.false(zeroHP(magikarp));
		assert.equal(magikarp.hp, Math.floor(magikarp.maxhp / 16));
		battle.makeChoices('auto', 'auto');
		assert.false.fainted(magikarp);
	});

	it(`should be healed by a Berry at the end of the same turn`, () => {
		setUp([
			{ species: 'Magikarp', item: 'goldberry', moves: ['sleeptalk'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Snorlax', moves: ['sleeptalk'] },
		]);
		const magikarp = battle.p1.pokemon[1];
		magikarp.sethp(1);
		battle.makeChoices('switch 2', '');
		assert.equal(magikarp.hp, 30);
		assert.false.holdsItem(magikarp);
	});

	it(`should not faint if it gains HP from Pain Split`, () => {
		setUp([
			{ species: 'Magikarp', moves: ['painsplit'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Shuckle', moves: ['sleeptalk'] },
		]);
		const magikarp = battle.p1.pokemon[1];
		const shuckle = battle.p2.active[0];
		magikarp.sethp(1);
		battle.makeChoices('switch 2', '');
		assert(zeroHP(magikarp));
		// 101 HP rounds differently if 0 HP is counted as 1 HP
		shuckle.sethp(101);
		battle.makeChoices('move painsplit', 'auto');
		assert.false.fainted(magikarp);
		assert.false(zeroHP(magikarp));
		assert.equal(magikarp.hp, 50);
		assert.equal(shuckle.hp, 50);
	});

	it(`should not faint if the opponent's Pain Split gives it HP`, () => {
		setUp([
			{ species: 'Magikarp', moves: ['sleeptalk'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Misdreavus', moves: ['painsplit'] },
		]);
		const magikarp = battle.p1.pokemon[1];
		const misdreavus = battle.p2.active[0];
		magikarp.sethp(1);
		battle.makeChoices('switch 2', '');
		misdreavus.sethp(101);
		battle.makeChoices('auto', 'move painsplit');
		assert.false.fainted(magikarp);
		assert.equal(magikarp.hp, 50);
		assert.equal(misdreavus.hp, 50);
	});

	it(`should not be shown as fainted to the client before it faints`, () => {
		setUp([
			{ species: 'Magikarp', item: 'leftovers', moves: ['sleeptalk'] },
			{ species: 'Shedinja', moves: ['sleeptalk'] },
		], [
			{ species: 'Snorlax', moves: ['tackle'] },
		]);
		const [, magikarp, shedinja] = battle.p1.pokemon;
		magikarp.sethp(1);
		battle.makeChoices('switch 2', '');
		// The client never unmarks a Pokemon that it has seen with `0 fnt`
		assert.false.log(battle, '|-damage|p1a: Magikarp|0 fnt');
		assert.logOrder(battle, [
			`|-damage|p1a: Magikarp|0/${magikarp.maxhp}|[from] Spikes`,
			`|-heal|p1a: Magikarp|${Math.floor(magikarp.maxhp / 16)}/${magikarp.maxhp}|[from] item: Leftovers`,
		]);
		battle.makeChoices('switch 3', 'auto');
		assert.fainted(shedinja);
	});

	it(`should let Player 2 replace its Pokemon again if both Pokemon fainted to Perish Song`, () => {
		const team = [
			{ species: 'Shedinja', moves: ['sleeptalk'] },
			{ species: 'Shedinja', name: 'Second', moves: ['sleeptalk'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		];
		setUp(team, team, { bothFaint: true });
		// Player 2's faint check replaces both
		battle.makeChoices('switch 2', 'switch 2');
		assert.equal(battle.requestState, 'switch');
		assert.fainted(battle.p1.active[0]);
		assert.fainted(battle.p2.active[0]);
		battle.makeChoices('switch 3', 'switch 3');
		assert.equal(battle.requestState, 'move');
		assert(zeroHP(battle.p1.active[0]));
		assert(zeroHP(battle.p2.active[0]));
	});

	it(`should not let Player 1 replace its Pokemon again if only that Pokemon fainted to Spikes`, () => {
		const team = [
			{ species: 'Shedinja', moves: ['sleeptalk'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		];
		setUp(team, team, { bothFaint: true });
		battle.makeChoices('switch 2', 'switch 3');
		assert.equal(battle.requestState, 'move');
		assert(zeroHP(battle.p1.active[0]));
		assert.false(zeroHP(battle.p2.active[0]));
	});

	it(`should faint immediately if it replaced a Pokemon that fainted during the turn`, () => {
		battle = common.gen(2).createBattle([[
			{ species: 'Misdreavus', moves: ['sleeptalk', 'destinybond'] },
			{ species: 'Shedinja', moves: ['sleeptalk'] },
			{ species: 'Ditto', moves: ['sleeptalk'] },
		], [
			{ species: 'Forretress', moves: ['spikes'] },
			{ species: 'Houndoom', moves: ['crunch'] },
		]]);
		battle.p1.active[0].sethp(1);
		battle.makeChoices('auto', 'move spikes');
		battle.makeChoices('auto', 'switch 2');
		battle.makeChoices('auto', 'move crunch');
		battle.makeChoices('switch 2', '');
		assert.fainted(battle.p1.active[0]);
		assert.equal(battle.requestState, 'switch');
	});
});
