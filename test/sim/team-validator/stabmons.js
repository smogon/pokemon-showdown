'use strict';

const assert = require('../../assert');

describe('STABmons Move Legality', () => {
	const format = 'gen6ou@@@STABmons Move Legality';

	for (const species of ['Rotom', 'Rotom-Heat', 'Rotom-Wash', 'Rotom-Frost', 'Rotom-Fan', 'Rotom-Mow']) {
		it(`should grant ${species} moves from all Rotom forme types in Gen 6`, () => {
			for (const move of [
				'Electrify', 'Shadow Force', 'Blue Flare', 'Steam Eruption', 'Freeze-Dry', 'Oblivion Wing', 'Seed Flare',
			]) {
				assert.legalTeam([{ species, ability: 'Levitate', moves: [move], evs: { hp: 1 } }], format);
			}
		});

		it(`should not grant ${species} moves from unrelated types in Gen 6`, () => {
			for (const move of ['Moonblast', 'Secret Sword', 'Thousand Arrows']) {
				assert.false.legalTeam([{ species, ability: 'Levitate', moves: [move], evs: { hp: 1 } }], format);
			}
		});
	}
});
