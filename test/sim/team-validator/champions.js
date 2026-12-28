'use strict';

const assert = require('../../assert');
const { TeamValidator } = require('../../../dist/sim/team-validator');
const { Dex } = require('../../../dist/sim/dex');

describe('Champions National Dex move legality', () => {
	const format = 'gen9championsnationaldex';
	const set = moves => ({ species: 'Charizard', ability: 'Blaze', moves, evs: { hp: 1 } });

	it('should combine STABmons gains with native and historical learnsets', () => {
		assert.legalTeam([set(['V-create', 'Flamethrower', 'Hidden Power'])], `${format}@@@STABmons Move Legality`);
		assert.false.legalTeam([set(['Spore'])], `${format}@@@STABmons Move Legality`);
	});

	it('should restrict and ban moves while allowing restricted native moves', () => {
		const restricted = `${format}@@@STABmons Move Legality,*V-create,*Flamethrower`;
		assert.false.legalTeam([set(['V-create'])], restricted);
		assert.legalTeam([set(['Flamethrower', 'Hidden Power'])], restricted);
		assert.false.legalTeam([set(['Flamethrower'])], `${format}@@@STABmons Move Legality,-Flamethrower`);
	});

	it('should preserve native and historical legality without STABmons', () => {
		assert.legalTeam([set(['Flamethrower', 'Hidden Power'])], format);
		assert.false.legalTeam([set(['V-create'])], format);
		assert.false.legalTeam([set(['Hidden Power'])], 'gen9championsou@@@!! Min Team Size = 1');
	});

	it('should support either rule order and repeated validation', () => {
		for (const rules of ['NatDex Mod,STABmons Move Legality', 'STABmons Move Legality,NatDex Mod']) {
			const validator = TeamValidator.get(Dex.formats.validate(`gen9championsou@@@!! Min Team Size = 1,${rules}`));
			for (let i = 0; i < 2; i++) {
				assert.equal(validator.validateTeam([set(['V-create', 'Hidden Power'])]), null);
				assert(validator.validateTeam([set(['Spore'])]));
			}
		}
	});
});
