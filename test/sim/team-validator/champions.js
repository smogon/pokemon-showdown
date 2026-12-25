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

	it('should grant moves from pre-evolution types only when NatDex is enabled', () => {
		for (const [species, ability, moves] of [
			['Scizor', 'Technician', ['Dragon Ascent', 'Oblivion Wing']],
			['Tyranitar', 'Sand Stream', ['Precipice Blades', 'Shore Up']],
		]) {
			const pokemon = { species, ability, moves, evs: { hp: 1 } };
			assert.legalTeam([pokemon], `${format}@@@STABmons Move Legality`);
			assert.legalTeam([pokemon], 'gen9nationaldexag@@@STABmons Move Legality');
			for (const rules of ['NatDex Mod,STABmons Move Legality', 'STABmons Move Legality,NatDex Mod']) {
				assert.legalTeam([pokemon], `gen9championsou@@@!! Min Team Size = 1,${rules}`);
			}
			assert.false.legalTeam([pokemon], 'gen9championsou@@@!! Min Team Size = 1,STABmons Move Legality');
			assert.false.legalTeam([pokemon], format);
			for (const move of moves) {
				assert.false.legalTeam([pokemon], `${format}@@@STABmons Move Legality,*${move}`);
				assert.false.legalTeam([pokemon], `${format}@@@STABmons Move Legality,-${move}`);
			}
		}
	});

	it('should retain historical types and reject unrelated type grants', () => {
		const rotom = { species: 'Rotom-Wash', ability: 'Levitate', moves: ['V-create'], evs: { hp: 1 } };
		assert.legalTeam([rotom], `${format}@@@STABmons Move Legality`);
		assert.false.legalTeam([rotom], 'gen9championsou@@@!! Min Team Size = 1,STABmons Move Legality');
		const togekiss = { species: 'Togekiss', ability: 'Serene Grace', moves: ['Shell Smash'], evs: { hp: 1 } };
		assert.legalTeam([togekiss], `${format}@@@STABmons Move Legality`);
		assert.false.legalTeam([togekiss], 'gen9championsou@@@!! Min Team Size = 1,STABmons Move Legality');
		assert.false.legalTeam([{ species: 'Scizor', ability: 'Technician', moves: ['Spore'], evs: { hp: 1 } }], `${format}@@@STABmons Move Legality`);
	});

	it('should allow historical Normal moves without granting newer Normal moves', () => {
		const clefable = moves => ({ species: 'Clefable', ability: 'Magic Guard', moves, evs: { hp: 1 } });
		assert.legalTeam([clefable(['Shell Smash', 'Extreme Speed', 'Rapid Spin'])], `${format}@@@STABmons Move Legality`);
		assert.false.legalTeam([clefable(['Boomburst'])], `${format}@@@STABmons Move Legality`);
	});

	it('should not grant types gained only during Mega Evolution', () => {
		assert.false.legalTeam([{
			species: 'Altaria', ability: 'Natural Cure', item: 'Altarianite', moves: ['Geomancy'], evs: { hp: 1 },
		}], `${format}@@@STABmons Move Legality`);
	});

	it('should retain SV move types for Pokemon introduced in Gen 9', () => {
		for (const [species, ability, move] of [
			['Maushold', 'Technician', 'Growth'],
			['Meowscarada', 'Overgrow', 'Snap Trap'],
		]) {
			const pokemon = { species, ability, moves: [move], evs: { hp: 1 } };
			assert.legalTeam([pokemon], 'gen9nationaldexag@@@STABmons Move Legality');
			assert.legalTeam([pokemon], `${format}@@@STABmons Move Legality`);
			assert.false.legalTeam([pokemon], 'gen9championsou@@@!! Min Team Size = 1,STABmons Move Legality');
			assert.false.legalTeam([pokemon], `${format}@@@STABmons Move Legality,*${move}`);
			assert.false.legalTeam([pokemon], `${format}@@@STABmons Move Legality,-${move}`);
		}
	});

	it('should also retain current Champions move types', () => {
		for (const [species, ability, move] of [
			['Meowscarada', 'Overgrow', 'Growth'],
			['Kingambit', 'Defiant', 'Snap Trap'],
		]) {
			const pokemon = { species, ability, moves: [move], evs: { hp: 1 } };
			assert.legalTeam([pokemon], `${format}@@@STABmons Move Legality`);
			assert.legalTeam([pokemon], 'gen9championsou@@@!! Min Team Size = 1,STABmons Move Legality');
		}
		assert.false.legalTeam([{
			species: 'Gholdengo', ability: 'Good as Gold', moves: ['Growth'], evs: { hp: 1 },
		}], `${format}@@@STABmons Move Legality`);
	});
});
