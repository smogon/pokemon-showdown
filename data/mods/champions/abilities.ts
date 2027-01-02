export const Abilities: import('../../../sim/dex-abilities').ModdedAbilityDataTable = {
	angershell: {
		inherit: true,
		isNonstandard: "Unobtainable",
		onDamage(damage, target, source, effect) {
			this.effectState.checkedAngerShell = !(effect.effectType === "Move" && !effect.multihit);
		},
	},
	airlock: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	arenatrap: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	asoneglastrier: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	asonespectrier: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	aurabreak: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	auraguard: {
		inherit: true,
		isNonstandard: null,
	},
	baddreams: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	ballfetch: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	battery: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	beadsofruin: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	beastboost: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	berserk: {
		inherit: true,
		onDamage(damage, target, source, effect) {
			this.effectState.checkedBerserk = !(effect.effectType === "Move" && !effect.multihit);
		},
	},
	chillingneigh: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	comatose: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	cottondown: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	dancer: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	darkaura: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	dauntlessshield: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	dazzling: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	defeatist: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	deltastream: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	desolateland: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	dragonize: {
		inherit: true,
		isNonstandard: null,
	},
	eelevate: {
		inherit: true,
		isNonstandard: null,
	},
	embodyaspectcornerstone: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	embodyaspecthearthflame: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	embodyaspectteal: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	embodyaspectwellspring: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	emergencyexit: {
		inherit: true,
		onEmergencyExit(originalHp, target) {
			if (!target.hp || target.hp > target.maxhp / 2 || originalHp <= target.maxhp / 2) return;
			if (!this.canSwitch(target.side) || target.forceSwitchFlag || target.switchFlag) return;
			target.switchFlag = true;
			this.add('-activate', target, 'ability: Emergency Exit');
		},
	},
	firemane: {
		inherit: true,
		isNonstandard: null,
	},
	flareboost: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	flashfire: {
		inherit: true,
		onEnd: undefined, // no inherit
		condition: {
			inherit: true,
			onModifyAtk(atk, attacker, defender, move) {
				if (move.type === 'Fire') {
					this.debug('Flash Fire boost');
					return this.chainModify(1.5);
				}
			},
			onModifySpA(atk, attacker, defender, move) {
				if (move.type === 'Fire') {
					this.debug('Flash Fire boost');
					return this.chainModify(1.5);
				}
			},
		},
	},
	flowergift: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	fullmetalbody: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	galvanize: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	gorillatactics: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	grimneigh: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	gulpmissile: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	hadronengine: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	healer: {
		inherit: true,
		onResidual(pokemon) {
			for (const allyActive of pokemon.adjacentAllies()) {
				if (allyActive.status && this.randomChance(1, 2)) {
					this.add('-activate', pokemon, 'ability: Healer');
					allyActive.cureStatus();
				}
			}
		},
	},
	honeygather: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	iceface: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	icescales: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	intrepidsword: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	ironbarbs: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	lightningrod: {
		inherit: true,
		onTryHit(target, source, move) {
			if (target !== source && move.type === 'Electric') {
				this.boost({ spa: 1 });
				return null;
			}
		},
	},
	lingeringaroma: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	magnetpull: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	megasol: {
		inherit: true,
		isNonstandard: null,
	},
	mindseye: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	mistysurge: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	motordrive: {
		inherit: true,
		onTryHit(target, source, move) {
			if (target !== source && move.type === 'Electric') {
				this.boost({ spe: 1 });
				return null;
			}
		},
	},
	multitype: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	myceliummight: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	naturalcure: {
		inherit: true,
		onCheckShow: undefined, // no inherit
		onSwitchOut(pokemon) {
			if (!pokemon.status || pokemon.status === 'fnt') return;

			this.add('-curestatus', pokemon, pokemon.status, '[from] ability: Natural Cure', '[silent]');
			pokemon.clearStatus();
		},
	},
	neuroforce: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	neutralizinggas: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	normalize: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	orichalcumpulse: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	pastelveil: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	perishbody: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	pickpocket: {
		inherit: true,
		onAfterMoveSecondaryLast(target, source, move) {
			if (source && source !== target && move?.flags['contact']) {
				if (target.item || target.switchFlag || target.forceSwitchFlag || source.switchFlag === true) {
					return;
				}
				const yourItem = source.takeItem(target);
				if (!yourItem) {
					return;
				}
				if (!target.setItem(yourItem)) {
					source.item = yourItem.id;
					return;
				}
				this.add('-enditem', source, yourItem, '[silent]', '[from] ability: Pickpocket', `[of] ${source}`);
				this.add('-item', target, yourItem, '[from] ability: Pickpocket', `[of] ${source}`);
			}
		},
	},
	piercingdrill: {
		inherit: true,
		isNonstandard: null,
	},
	poisonpuppeteer: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	powerconstruct: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	powerofalchemy: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	powerspot: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	primordialsea: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	prismarmor: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	propellertail: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	protosynthesis: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	quarkdrive: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	regenerator: {
		inherit: true,
		onSwitchOut(pokemon) {
			if (pokemon.heal(pokemon.baseMaxhp / 3)) {
				this.add('-heal', pokemon, pokemon.getHealth, '[from] ability: Regenerator', '[silent]');
			}
		},
	},
	rkssystem: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	rockypayload: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	runaway: {
		inherit: true,
		onTrapPokemonPriority: -10,
		onTrapPokemon(pokemon) {
			pokemon.trapped = false;
		},
		onMaybeTrapPokemonPriority: -10,
		onMaybeTrapPokemon(pokemon) {
			pokemon.maybeTrapped = false;
		},
	},
	sapsipper: {
		inherit: true,
		onTryHit(target, source, move) {
			if (target !== source && move.type === 'Grass') {
				this.boost({ atk: 1 });
				return null;
			}
		},
	},
	serenegrace: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	schooling: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	shadowshield: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	shieldsdown: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	soulheart: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	specialorder: {
		inherit: true,
		isNonstandard: null,
	},
	spicyspray: {
		inherit: true,
		isNonstandard: null,
	},
	stalwart: {
		inherit: true,
		onModifyMove(move) {
			// most of the implementation is in Battle#getTarget
			move.tracksTarget = move.target !== 'scripted';
			move.flags.bypasssub = 1;
		},
	},
	steamengine: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	steelworker: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	stormdrain: {
		inherit: true,
		onTryHit(target, source, move) {
			if (target !== source && move.type === 'Water') {
				this.boost({ spa: 1 });
				return null;
			}
		},
	},
	swordofruin: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	tabletsofruin: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	tanglinghair: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	teraformzero: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	terashell: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	terashift: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	teravolt: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	tintedlens: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	toxicboost: {
		inherit: true,
		onBasePower(basePower, attacker, defender, move) {
			if ((attacker.status === 'psn' || attacker.status === 'tox') && move.category === 'Physical') {
				return this.chainModify(2);
			}
		},
	},
	toxicchain: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	triage: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	truant: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	turboblaze: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	unseenfist: {
		inherit: true,
		onModifyMove: undefined, // no inherit
		onHitProtect(source, target, move) {
			if (move.flags['contact']) {
				target.getMoveHitData(move).bypassProtect = this.effect;
				return false;
			}
		},
	},
	vesselofruin: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	victorystar: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	wellbakedbody: {
		inherit: true,
		isNonstandard: "Unobtainable",
		onTryHit(target, source, move) {
			if (target !== source && move.type === 'Fire') {
				this.boost({ def: 2 });
				return null;
			}
		},
	},
	wimpout: {
		inherit: true,
		isNonstandard: "Unobtainable",
		onEmergencyExit(originalHp, target) {
			if (!target.hp || target.hp > target.maxhp / 2 || originalHp <= target.maxhp / 2) return;
			if (!this.canSwitch(target.side) || target.forceSwitchFlag || target.switchFlag) return;
			target.switchFlag = true;
			this.add('-activate', target, 'ability: Wimp Out');
		},
	},
	windpower: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	windrider: {
		inherit: true,
		isNonstandard: "Unobtainable",
		onTryHit(target, source, move) {
			if (target !== source && move.flags['wind']) {
				this.boost({ atk: 1 }, target, target);
				return null;
			}
		},
	},
	wonderguard: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	wonderskin: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
	zenmode: {
		inherit: true,
		isNonstandard: "Unobtainable",
	},
};
