'use strict';

const assert = require('../../assert');

describe('Convergence Legality', () => {
	const format = 'gen9anythinggoes@@@Convergence Legality,!Obtainable Abilities';

	it('should allow an egg move from another species on a Pokemon that cannot breed', () => {
		const team = [{ species: 'Meloetta', level: 24, ability: 'serenegrace', moves: ['followme'], evs: { hp: 1 } }];
		assert.legalTeam(team, format);
	});

	it('should allow an event move from another species without requiring its event', () => {
		const team = [{ species: 'Registeel', ability: 'clearbody', moves: ['headbutt'], evs: { hp: 1 } }];
		assert.legalTeam(team, format);
	});

	it('should require an event-only Pokemon to match its own event with a move from another species', () => {
		const team = [{ species: 'Brute Bonnet', level: 20, ability: 'protosynthesis', moves: ['suckerpunch'], evs: { hp: 1 } }];
		assert.false.legalTeam(team, format);
	});

	it('should require an event-only Pokemon to match its own event with a move of its own', () => {
		const team = [{ species: 'Registeel', level: 20, ability: 'clearbody', moves: ['zapcannon'], evs: { hp: 1 } }];
		assert.false.legalTeam(team, format);
	});

	it('should not allow a move that no species of the same typing can learn', () => {
		const team = [{ species: 'Registeel', ability: 'clearbody', moves: ['spore'], evs: { hp: 1 } }];
		assert.false.legalTeam(team, format);
	});
});
