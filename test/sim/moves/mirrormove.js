'use strict';

const assert = require('./../../assert');
const common = require('./../../common');

let battle;

describe('Mirror Move', () => {
	afterEach(() => {
		battle.destroy();
	});

	describe('[Gen 2]', () => {
		it(`should fail when used by a Pokemon that has not seen the opponent use an attack`, () => {
			battle = common.gen(2).createBattle({ forceRandomChance: true }, [[
				{ species: 'slowbro', moves: ['glare'] },
				{ species: 'fearow', moves: ['mirrormove'] },
			], [
				{ species: 'chansey', moves: ['seismictoss'] },
			]]);
			battle.makeChoices();
			battle.makeChoices('switch 2', 'auto');
			// Chansey is fully paralysed
			assert.fullHP(battle.p1.active[0]);
			battle.makeChoices();
			assert.fullHP(battle.p2.active[0]);
		});
	});

	describe('[Gen 1]', () => {
		it(`Mirror Move'd Hyper Beam should force a recharge turn after not KOing a Pokemon`, () => {
			battle = common.gen(1).createBattle({ forceRandomChance: true }, [[
				{ species: 'golem', moves: ['mirrormove', 'tackle'] },
			], [
				{ species: 'aerodactyl', moves: ['hyperbeam'] },
			]]);
			battle.makeChoices();
			assert.cantMove(() => battle.choose('p1', 'move tackle'));
		});

		it(`Mirror Move'd Hyper Beam should not force a recharge turn after KOing a Pokemon`, () => {
			battle = common.gen(1).createBattle({ forceRandomChance: true }, [[
				{ species: 'fearow', moves: ['mirrormove', 'tackle'] },
			], [
				{ species: 'kadabra', moves: ['hyperbeam'] },
				{ species: 'exeggutor', moves: ['splash'] },
			]]);
			battle.makeChoices();
			battle.choose('p2', 'switch exeggutor');
			assert.false.cantMove(() => battle.choose('p1', 'move tackle'));
		});

		it(`should fail when used by a Pokemon that has not seen the opponent use an attack`, () => {
			battle = common.gen(1).createBattle({ forceRandomChance: true }, [[
				{ species: 'slowbro', moves: ['thunderwave'] },
				{ species: 'fearow', moves: ['mirrormove'] },
			], [
				{ species: 'chansey', moves: ['seismictoss'] },
			]]);
			battle.makeChoices();
			battle.makeChoices('switch 2', 'auto');
			// Chansey is fully paralysed
			assert.fullHP(battle.p1.active[0]);
			battle.makeChoices();
			assert.fullHP(battle.p2.active[0]);
		});

		it(`should not copy the charging turn of a two-turn attack`, () => {
			battle = common.gen(1).createBattle([[
				{ species: 'fearow', moves: ['mirrormove'] },
			], [
				{ species: 'dugtrio', moves: ['dig'] },
			]]);
			const fearow = battle.p1.active[0];
			battle.makeChoices();
			assert.false(fearow.volatiles.has('twoturnmove'));
			battle.makeChoices();
			assert(fearow.volatiles.has('twoturnmove'));
		});

		it(`should not copy Metronome if Metronome calls a regular move`, () => {
			battle = common.gen(1).createBattle({ seed: [0, 0, 0, 1] }, [[
				{ species: 'fearow', moves: ['mirrormove'] },
			], [
				{ species: 'alakazam', moves: ['metronome'] },
			]]);
			battle.makeChoices();
			assert.false.log(battle, '|move|p1a: Fearow|Metronome|p1a: Fearow|[from] move: Mirror Move');
		});

		it(`should copy Metronome if Metronome calls a two-turn move`, () => {
			battle = common.gen(1).createBattle({ seed: [0, 1, 0, 1] }, [[
				{ species: 'fearow', moves: ['mirrormove'] },
			], [
				{ species: 'alakazam', moves: ['metronome'] },
			]]);
			battle.makeChoices();
			assert(battle.p2.active[0].volatiles.has('twoturnmove'));
			assert.log(battle, '|move|p1a: Fearow|Metronome|p1a: Fearow|[from] move: Mirror Move');
		});
	});
});
