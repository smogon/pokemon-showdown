'use strict';

const assert = require('./../../assert');
const common = require('./../../common');

let battle;

describe('Illusion', () => {
	afterEach(() => {
		battle.destroy();
	});

	it('should not wear off when switching out', () => {
		battle = common.createBattle([[
			{ species: "Zoroark", ability: 'illusion', moves: ['sleeptalk'] },
			{ species: "Diglett", moves: ['sleeptalk'] },
		], [
			{ species: "Wynaut", moves: ['sleeptalk'] },
		]]);

		battle.makeChoices('move sleeptalk', 'auto');
		battle.makeChoices('switch 2', 'auto');
		assert.false.log(battle, '|-end|p1a: Zoroark|Illusion');
	});

	for (const format of ['[Gen 6] Custom Game', '[Gen 9 Champions] Custom Game']) {
		it(`should clear the disguise on switch-out after Mega Evolution in ${format}`, () => {
			battle = common.createBattle({ formatid: format + '@@@!Team Preview' }, [[
				{ species: 'Charizard', ability: 'illusion', item: 'charizarditex', moves: ['splash'] },
				{ species: 'Pikachu', moves: ['splash'] },
			], [
				{ species: 'Snorlax', moves: ['splash'] },
			]]);
			const charizard = battle.p1.active[0];
			battle.makeChoices('move splash mega', 'auto');
			assert.equal(charizard.ability, 'toughclaws');
			assert.equal(charizard.illusion, battle.p1.pokemon[1]);

			battle.makeChoices('switch 2', 'auto');
			battle.makeChoices('switch 2', 'auto');
			assert.log(battle, '|switch|p1a: Charizard|Charizard-Mega-X');
		});
	}

	for (const disguised of [true, false]) {
		it(`should ${disguised ? 'hide' : 'send'} Kyogre's forme regression after fainting ${disguised ? 'under Illusion' : 'undisguised'}`, () => {
			const ability = disguised ? 'illusion' : 'pressure';
			battle = common.gen(6).createBattle([[
				{ name: 'Secret', species: 'Kyogre', ability, item: 'blueorb', moves: ['splash'] },
				{ species: 'Carnivine', moves: ['splash'] },
			], [
				{ species: 'Deoxys-Speed', ability: 'noguard', moves: ['sheercold'] },
			]]);
			const pokemon = battle.p1.active[0];
			assert.equal(pokemon.species.name, 'Kyogre-Primal');
			assert.equal(!!pokemon.illusion, disguised);
			assert(pokemon.formeRegression);

			battle.makeChoices('move splash', 'move sheercold');
			assert(pokemon.fainted);
			assert.equal(pokemon.hp, 0);
			assert.equal(pokemon.species.name, 'Kyogre');
			assert.equal(pokemon.baseSpecies.name, 'Kyogre');
			assert.equal(pokemon.ability, ability);
			assert.equal(pokemon.details, 'Kyogre');
			assert.false(pokemon.formeRegression);
			if (disguised) {
				assert.log(battle, '|faint|p1a: Carnivine');
				assert.false.log(battle, 'Secret');
				assert(battle.log.every(line => !line.startsWith('|detailschange|') || !line.endsWith('|[silent]')));
			} else {
				assert.log(battle, '|detailschange|p1: Secret|Kyogre|[silent]');
			}
		});
	}

	it(`should not instantly wear off before Dynamaxing`, () => {
		battle = common.gen(8).createBattle([[
			{ species: "Zoroark", ability: 'illusion', moves: ['sleeptalk'] },
			{ species: "Diglett", moves: ['sleeptalk'] },
		], [
			{ species: "Wynaut", moves: ['sleeptalk'] },
		]]);

		battle.makeChoices('move sleeptalk dynamax', 'auto');
		assert.false.log(battle, '|-end|p1a: Zoroark|Illusion');
	});

	it(`should prevent the user from Dynamaxed when Illusioning as a Pokemon that cannot Dynamax`, () => {
		battle = common.gen(8).createBattle([[
			{ species: "Zoroark", ability: 'illusion', moves: ['sleeptalk'] },
			{ species: "Eternatus", moves: ['sleeptalk'] },
		], [
			{ species: "Wynaut", moves: ['sleeptalk'] },
		]]);

		assert.cantMove(() => battle.choose('p1', 'move sleeptalk dynamax'));
	});

	it(`should be able to wear off normally while Dynamaxed`, () => {
		battle = common.gen(8).createBattle([[
			{ species: "Zoroark", ability: 'illusion', moves: ['machpunch'] },
			{ species: "Diglett", moves: ['sleeptalk'] },
		], [
			{ species: "Wynaut", moves: ['thunderbolt'] },
		]]);

		battle.makeChoices('move machpunch dynamax', 'auto');
		assert.log(battle, '|-end|p1a: Zoroark|Illusion');
	});

	it(`should Illusion as the regular Dynamax version of G-Max Pokemon while Dynamaxed`, () => {
		battle = common.gen(8).createBattle([[
			{ species: "Zoroark", ability: 'illusion', moves: ['sleeptalk'] },
			{ species: "Charizard", gigantamax: true, moves: ['ember', 'sleeptalk'] },
		], [
			{ species: "Wynaut", moves: ['sleeptalk'] },
		]]);

		battle.makeChoices('move sleeptalk dynamax', 'auto');
		assert.false.log(battle, 'Gmax');
	});

	it(`should instantly wear off before using a Z-move`, () => {
		battle = common.gen(7).createBattle([[
			{ species: "Zoroark", ability: 'illusion', item: 'fightiniumz', moves: ['machpunch', 'sleeptalk'] },
			{ species: "Octillery", moves: ['sleeptalk'] },
		], [
			{ species: "Wynaut", moves: ['sleeptalk'] },
		]]);

		battle.makeChoices('move machpunch zmove', 'auto');
		assert.log(battle, '|-end|p1a: Zoroark|Illusion');
	});

	it('should send the real types when it breaks after disguising as a Terastallized Pokemon', () => {
		battle = common.createBattle([[
			{ species: 'Swanna', moves: ['sleeptalk'], teraType: 'Ground' },
			{ species: 'Zoroark', ability: 'illusion', moves: ['sleeptalk'] },
		], [
			{ species: 'Wynaut', moves: ['sleeptalk', 'tackle'] },
		]]);
		battle.makeChoices('move sleeptalk terastallize', 'move sleeptalk');
		battle.makeChoices('switch 2', 'move sleeptalk');
		assert.log(battle, '|-start|p1a: Swanna|typechange|Ground|[silent]');

		battle.makeChoices('move sleeptalk', 'move tackle');
		assert.logOrder(battle, ['|replace|p1a: Zoroark', '|-start|p1a: Zoroark|typechange|Dark|[silent]']);
	});

	it('should keep a type change made under the disguise when it breaks', () => {
		battle = common.createBattle([[
			{ species: 'Swanna', moves: ['sleeptalk'] },
			{ species: 'Zoroark', ability: 'illusion', moves: ['sleeptalk'] },
		], [
			{ species: 'Wynaut', moves: ['soak', 'tackle'] },
		]]);
		battle.makeChoices('switch 2', 'move soak');
		battle.makeChoices('move sleeptalk', 'move tackle');
		assert.logOrder(battle, ['|replace|p1a: Zoroark', '|-start|p1a: Zoroark|typechange|Water|[silent]']);
	});
});
