/**
 * Simulator Battle Event Handlers
 * Pokemon Showdown - http://pokemonshowdown.com/
 *
 * @license MIT
 */

import type { Battle } from './battle';
import { EffectStateMap, type EffectState } from './effect-state';
import { Field } from './field';
import { Pokemon } from './pokemon';
import { Side } from './side';

type EffectHolder = Pokemon | Side | Field | Battle;
type IndexOwner = Pokemon | Field | Battle | EffectStateMap;
export type EventCallback = object | boolean | string | number | null;

export interface EventListenerWithoutPriority {
	effect: Effect;
	target?: Pokemon;
	index?: number;
	callback?: EventCallback;
	state: EffectState | null;
	end: Function | null;
	endCallArgs?: any[];
	effectHolder: EffectHolder;
}

export interface EventListener extends EventListenerWithoutPriority {
	order: number | false;
	priority: number;
	subOrder: number;
	effectOrder?: number;
	speed?: number;
}

export interface CustomEventHandler {
	callback: EventCallback;
	target: Format;
	priority: number;
	order: number | false;
	subOrder: number;
}

interface RegisteredEffect {
	effect: Effect;
	state: EffectState | (() => EffectState);
	end: Function | null;
	callbacks?: EffectCallbacks;
}

interface SlotLocation {
	side: Side;
	position: number;
}

type PokemonEffectKey = 'status' | 'ability' | 'item' | 'species';
type FieldEffectKey = 'weather' | 'terrain';
type EffectKey = PokemonEffectKey | FieldEffectKey | 'format' | `condition:${string}`;
type RegisteredEffects = Map<EffectKey, RegisteredEffect>;

interface HandlerIndex {
	byCallback: Map<string, RegisteredEffects>;
	// Residual needs effects with durations even if they have no callback
	effects: RegisteredEffects;
	slot?: SlotLocation;
}

type CallbackBucket = Map<IndexOwner, HandlerIndex>;
type CallbackPrefix = 'Ally' | 'Foe' | 'Any' | 'Source';

interface EventBuckets extends Partial<Record<CallbackPrefix, CallbackBucket>> {
	on?: CallbackBucket;
	size: number;
}

interface EventCallbackNames {
	on: string;
	ally: string;
	foe: string;
	any: string;
	source: string;
}

type EffectCallbacks = Map<string, EventCallback>;

const UNPREFIXED_EVENTS = new Set(['BeforeTurn', 'Update', 'Weather', 'WeatherChange', 'TerrainChange']);

/** Indexes installed effects and updates their callbacks when they change */
export class BattleEventHandlers {
	/*
	 * indexes uses a WeakMap so an owner can be collected once its other references are gone
	 * An owner referenced by byEvent stays alive until its callback buckets are cleared
	 *
	 * effectCallbacks uses a WeakMap to reuse callback tables while their effects are still in use
	 * Temporary effects can be collected once their last reference is gone
	 * Reindexing a Trademarked Pokémon can leave its old generated ability object unused
	 *
	 * byEvent uses a regular Map because we iterate over its entries
	 */
	readonly battle: Battle;
	private indexes = new WeakMap<IndexOwner, HandlerIndex>();
	private readonly effectCallbacks = new WeakMap<Effect, EffectCallbacks>();
	private readonly byEvent = new Map<string, EventBuckets>();
	private initialized = false;

	constructor(battle: Battle) {
		this.battle = battle;
		if (battle.dex.data.Scripts.eventHandlers) Object.assign(this, battle.dex.data.Scripts.eventHandlers);
		if (battle.format.eventHandlers) Object.assign(this, battle.format.eventHandlers);
	}

	add(callbackName: string, handler: CustomEventHandler) {
		const events = this.battle.events ??= {};
		(events[callbackName] ??= []).push(handler);
	}

	addPokemon(pokemon: Pokemon) {
		if (this.initialized) this.registerPokemon(pokemon);
	}

	updatePokemon(pokemon: Pokemon, key: PokemonEffectKey) {
		const index = this.indexes.get(pokemon);
		if (index) this.updateEffect(pokemon, index, key, this.pokemonEffect(pokemon, key));
	}

	updateField(field: Field, key: FieldEffectKey) {
		const index = this.indexes.get(field);
		if (index) this.updateEffect(field, index, key, this.fieldEffect(field, key));
	}

	updateCondition(conditions: EffectStateMap, id?: string) {
		const owner = conditions.owner;
		const index = this.indexes.get(owner);
		if (!index) return;
		if (owner instanceof Pokemon && owner.volatiles !== conditions) return;
		if (owner instanceof Field && owner.pseudoWeather !== conditions) return;
		if (id === undefined) {
			for (const key of index.effects.keys()) {
				if (key.startsWith('condition:')) this.updateEffect(owner, index, key);
			}
			return;
		}
		const state = conditions.get(id);
		const end = owner instanceof Pokemon ? owner.removeVolatile : owner instanceof Field ? owner.removePseudoWeather : null;
		this.updateEffect(owner, index, `condition:${id}`, state && this.conditionEffect(id, state, end));
	}

	/** Replaces the index after a Pokémon or the field gets a new condition map */
	replace(owner: Pokemon | Field) {
		const index = this.indexes.get(owner);
		if (!index) return;
		if (this.initialized) {
			for (const name of index.byCallback.keys()) this.removeCallbackOwner(name, owner);
		}
		if (owner instanceof Pokemon) {
			this.registerPokemon(owner);
		} else {
			this.registerField(owner);
		}
	}

	reset() {
		this.indexes = new WeakMap();
		this.byEvent.clear();
		this.initialized = false;
	}

	initializeIndex() {
		this.reset();
		this.initialized = true;
		this.registerBattle();
		this.registerField(this.battle.field);
		for (const side of this.battle.sides) {
			if (!this.indexes.has(side.sideConditions)) this.registerConditions(side.sideConditions);
			for (const [position, conditions] of side.slotConditions.entries()) {
				this.registerConditions(conditions, { side, position });
			}
			for (const pokemon of side.pokemon) this.registerPokemon(pokemon);
		}
	}

	findAll(target: Pokemon | Pokemon[] | Side | Battle, eventName: string, source?: Pokemon | null) {
		// Rebuild the index on demand after a reset or when resuming an ongoing battle
		if (!this.initialized && this.battle.turn > 0) this.initializeIndex();
		const buckets = this.byEvent.get(eventName);
		const on = `on${eventName}`;
		if (this.initialized && !buckets && !this.battle.events?.[on]?.length) return [];

		const prefixed = !UNPREFIXED_EVENTS.has(eventName);
		const handlers: EventListener[] = [];
		const callbacks: EventCallbackNames = {
			on,
			ally: prefixed ? `onAlly${eventName}` : '',
			foe: prefixed ? `onFoe${eventName}` : '',
			any: prefixed ? `onAny${eventName}` : '',
			source: source && prefixed ? `onSource${eventName}` : '',
		};
		if (Array.isArray(target)) {
			for (const [index, pokemon] of target.entries()) {
				const start = handlers.length;
				this.appendForTarget(handlers, pokemon, callbacks, buckets, source);
				for (let i = start; i < handlers.length; i++) {
					handlers[i].target = pokemon;
					handlers[i].index = index;
				}
			}
		} else {
			this.appendForTarget(handlers, target, callbacks, buckets, source);
		}
		return handlers;
	}

	findForFieldEvent(eventName: string, targets?: Pokemon[]) {
		const handlers: EventListener[] = [];
		const callbackName = `on${eventName}`;
		this.appendField(handlers, `onField${eventName}`);
		for (const side of this.battle.sides) {
			if (side.n < 2 || !side.allySide) this.appendSide(handlers, side, `onSide${eventName}`);
			for (const active of side.active) {
				if (!active) continue;
				if (eventName === 'SwitchIn') this.appendPokemon(handlers, active, 'onAnySwitchIn');
				if (targets && !targets.includes(active)) continue;
				this.appendPokemon(handlers, active, callbackName);
				this.appendSide(handlers, side, callbackName, active);
				this.appendField(handlers, callbackName, active);
				this.appendBattle(handlers, callbackName, active);
			}
		}
		return handlers;
	}

	private appendForTarget(
		handlers: EventListener[], target: Pokemon | Side | Battle, callbacks: EventCallbackNames,
		buckets: EventBuckets | undefined, source?: Pokemon | null
	) {
		const { on, ally, foe, any, source: sourceCallback } = callbacks;
		const sideTarget = target instanceof Side;
		if (target instanceof Pokemon && (target.isActive || source?.isActive)) {
			this.appendPokemon(handlers, target, on);
			if (ally) this.appendRelatedPokemon(handlers, target, ally, foe, any, buckets);
			target = target.side;
		}
		if (source && sourceCallback && (!this.initialized || buckets?.Source)) {
			this.appendPokemon(handlers, source, sourceCallback);
		}
		if (target instanceof Side) {
			for (const side of this.battle.sides) {
				const relative = side === target || side === target.allySide ? on : foe;
				if (sideTarget) {
					for (const active of side.active) {
						if (!active) continue;
						if (relative) this.appendPokemon(handlers, active, relative);
						if (any) this.appendPokemon(handlers, active, any);
					}
				}
				if (side.n >= 2 && side.allySide) continue;
				if (relative) this.appendSide(handlers, side, relative);
				if (any) this.appendSide(handlers, side, any);
			}
		}
		this.appendField(handlers, on);
		this.appendBattle(handlers, on);
	}

	private appendRelatedPokemon(
		handlers: EventListener[], target: Pokemon, allyCallback: string, foeCallback: string, anyCallback: string,
		buckets: EventBuckets | undefined
	) {
		if (!this.initialized) {
			for (const ally of target.alliesAndSelf()) {
				this.appendPokemon(handlers, ally, allyCallback);
				this.appendPokemon(handlers, ally, anyCallback);
			}
			for (const foe of target.foes()) {
				this.appendPokemon(handlers, foe, foeCallback);
				this.appendPokemon(handlers, foe, anyCallback);
			}
			return;
		}
		const any = buckets?.Any;
		const ally = buckets?.Ally;
		const foe = buckets?.Foe;
		if (ally || any) this.appendFromBuckets(handlers, target.alliesAndSelf(), allyCallback, ally, anyCallback, any);
		if (foe || any) this.appendFromBuckets(handlers, target.foes(), foeCallback, foe, anyCallback, any);
	}

	private appendFromBuckets(
		handlers: EventListener[], nearby: Pokemon[],
		relativeCallback: string, relative: CallbackBucket | undefined, anyCallback: string, any: CallbackBucket | undefined
	) {
		const buckets = [[relativeCallback, relative], [anyCallback, any]] as const;
		// For each Pokémon, the relative callback runs before onAny and personal effects precede slot effects
		for (const pokemon of nearby) {
			const side = pokemon.side;
			const conditions = side.slotConditions[pokemon.position];
			for (const [callbackName, bucket] of buckets) {
				if (!bucket) continue;
				const index = bucket.get(pokemon);
				if (index) this.append(handlers, index, callbackName, pokemon);
				if (!conditions?.size) continue;
				const slotIndex = bucket.get(conditions);
				if (slotIndex) {
					this.append(handlers, slotIndex, callbackName, pokemon, side.removeSlotCondition, side);
				}
			}
		}
	}

	private appendPokemon(handlers: EventListener[], pokemon: Pokemon, callbackName: string) {
		this.append(handlers, this.indexes.get(pokemon) ?? this.registerPokemon(pokemon), callbackName, pokemon);
		const side = pokemon.side;
		const position = pokemon.position;
		const conditions = side.slotConditions[position];
		if (!conditions?.size) return;
		const index = this.indexes.get(conditions) ?? this.registerConditions(conditions, { side, position });
		this.append(handlers, index, callbackName, pokemon, side.removeSlotCondition, side);
	}

	private appendSide(handlers: EventListener[], side: Side, callbackName: string, holder?: Pokemon) {
		// Multi Battle allies share the condition record and therefore its index
		const conditions = side.sideConditions;
		const index = this.indexes.get(conditions) ?? this.registerConditions(conditions);
		const end = holder ? null : side.removeSideCondition;
		this.append(handlers, index, callbackName, side, end, undefined, holder);
	}

	private appendField(handlers: EventListener[], callbackName: string, holder?: Pokemon) {
		const field = this.battle.field;
		const index = this.indexes.get(field) ?? this.registerField(field);
		this.append(handlers, index, callbackName, field, holder ? null : undefined, undefined, holder);
	}

	private appendBattle(handlers: EventListener[], callbackName: string, holder?: Pokemon) {
		const battle = this.battle;
		const index = this.indexes.get(battle) ?? this.registerBattle();
		const effectHolder = holder ?? battle;
		this.append(handlers, index, callbackName, battle, null, undefined, holder);
		for (const handler of battle.events?.[callbackName] ?? []) {
			handlers.push({
				effect: handler.target, callback: handler.callback,
				state: battle.formatData, end: null, effectHolder,
				priority: handler.priority, order: handler.order, subOrder: handler.subOrder,
			});
		}
	}

	private append(
		handlers: EventListener[], index: HandlerIndex, callbackName: string, target: EffectHolder,
		end?: Function | null, slotSide?: Side, holder?: Pokemon
	) {
		// In Gen 3, on turn 0, Weather related abilities that usually activate right after entry hazards
		// need to be triggered during the SwitchIn event
		const initialGen3SwitchIn = this.battle.gen === 3 && this.battle.turn === 0 && target instanceof Pokemon &&
			callbackName === 'onSwitchIn';
		const checkDuration = end !== null && callbackName.endsWith('Residual');
		const entries = checkDuration || initialGen3SwitchIn ? index.effects : index.byCallback.get(callbackName);
		if (!entries) return;

		const effectHolder = holder ?? target;
		for (const entry of entries.values()) {
			const { effect } = entry;
			let callback = entry.callbacks?.get(callbackName);
			if (initialGen3SwitchIn && effect.effectType === 'Ability') {
				callback = (effect as any).onAfterEntryHazard || callback;
			}
			if (callback === undefined && !checkDuration) continue;
			const state = typeof entry.state === 'function' ? entry.state() : entry.state;
			if (callback === undefined && !state.duration) continue;
			const listener: EventListenerWithoutPriority = {
				effect, callback, state, effectHolder, end: end === undefined ? entry.end : end,
			};
			if (slotSide) listener.endCallArgs = [slotSide, effectHolder, effect.id];
			handlers.push(this.battle.resolvePriority(listener, callbackName));
		}
	}

	private registerPokemon(pokemon: Pokemon) {
		return this.register(pokemon, [
			['status', this.pokemonEffect(pokemon, 'status')],
			...this.conditionEffects(pokemon.volatiles, pokemon.removeVolatile),
			['ability', this.pokemonEffect(pokemon, 'ability')],
			['item', this.pokemonEffect(pokemon, 'item')],
			['species', this.pokemonEffect(pokemon, 'species')],
		]);
	}

	private registerConditions(conditions: EffectStateMap, slot?: SlotLocation) {
		return this.register(conditions, this.conditionEffects(conditions, null), slot);
	}

	private registerField(field: Field) {
		return this.register(field, [
			...this.conditionEffects(field.pseudoWeather, field.removePseudoWeather),
			['weather', this.fieldEffect(field, 'weather')],
			['terrain', this.fieldEffect(field, 'terrain')],
		]);
	}

	private registerBattle() {
		const battle = this.battle;
		return this.register(battle, [
			['format', { effect: battle.format, state: () => battle.formatData, end: null }],
		]);
	}

	private pokemonEffect(pokemon: Pokemon, key: PokemonEffectKey): RegisteredEffect {
		switch (key) {
		case 'status':
			return {
				effect: pokemon.getStatus(),
				state: () => pokemon.statusState, end: pokemon.clearStatus,
			};
		case 'ability':
			return {
				effect: pokemon.getAbility(),
				state: () => pokemon.abilityState, end: pokemon.clearAbility,
			};
		case 'item':
			return {
				effect: pokemon.getItem(),
				state: () => pokemon.itemState, end: pokemon.clearItem,
			};
		case 'species':
			return { effect: pokemon.baseSpecies, state: () => pokemon.speciesState, end: null };
		}
	}

	private fieldEffect(field: Field, key: FieldEffectKey): RegisteredEffect {
		switch (key) {
		case 'weather':
			return {
				effect: field.getWeather(),
				state: () => field.weatherState, end: field.clearWeather,
			};
		case 'terrain':
			return {
				effect: field.getTerrain(),
				state: () => field.terrainState, end: field.clearTerrain,
			};
		}
	}

	private conditionEffects(conditions: EffectStateMap, end: Function | null) {
		const effects: [EffectKey, RegisteredEffect][] = [];
		for (const [id, state] of conditions) {
			effects.push([`condition:${id}`, this.conditionEffect(id, state, end)]);
		}
		return effects;
	}

	private conditionEffect(id: string, state: EffectState, end: Function | null): RegisteredEffect {
		return { effect: this.battle.dex.conditions.getByID(id as ID), state, end };
	}

	private register(owner: IndexOwner, effects: [EffectKey, RegisteredEffect][], slot?: SlotLocation) {
		const index: HandlerIndex = { byCallback: new Map(), effects: new Map(effects), slot };
		for (const [key, entry] of effects) {
			this.addEffectCallbacks(owner, index, key, entry, this.getEffectCallbacks(entry.effect));
		}
		this.indexes.set(owner, index);
		return index;
	}

	private updateEffect(owner: IndexOwner, index: HandlerIndex, key: EffectKey, entry?: RegisteredEffect) {
		const previous = index.effects.get(key);
		const callbacks = entry && this.getEffectCallbacks(entry.effect);
		if (previous?.callbacks && previous.callbacks !== callbacks) {
			for (const name of previous.callbacks.keys()) {
				if (callbacks?.has(name)) continue;
				const entries = index.byCallback.get(name)!;
				entries.delete(key);
				if (entries.size) continue;
				index.byCallback.delete(name);
				this.removeCallbackOwner(name, owner);
			}
		}
		if (!callbacks) {
			index.effects.delete(key);
			return;
		}
		index.effects.set(key, entry);
		if (!previous && key.startsWith('condition:') && (owner instanceof Pokemon || owner instanceof Field)) {
			// Newly installed conditions precede the fixed effects at the end of the list
			const trailing: EffectKey[] = owner instanceof Pokemon ? ['ability', 'item', 'species'] : ['weather', 'terrain'];
			for (const trailingKey of trailing) {
				const trailingEffect = index.effects.get(trailingKey)!;
				index.effects.delete(trailingKey);
				index.effects.set(trailingKey, trailingEffect);
			}
		}
		this.addEffectCallbacks(owner, index, key, entry, callbacks);
	}

	private getEffectCallbacks(effect: Effect): EffectCallbacks {
		const cached = this.effectCallbacks.get(effect);
		if (cached) return cached;

		const callbacks: EffectCallbacks = new Map();
		const definition = effect as any;
		for (const name in effect) {
			if (!name.startsWith('on')) continue;
			const callback: EventCallback | undefined = definition[name];
			// resolvePriority reads numeric ordering fields directly from the effect
			if (typeof callback === 'number' && name !== 'onFractionalPriority' && (
				name.endsWith('Order') || name.endsWith('Priority')
			)) continue;
			if (callback !== undefined) callbacks.set(name, callback);
		}
		const ability = effect.effectType === 'Ability';
		const item = effect.effectType === 'Item';
		const onStart = callbacks.get('onStart');
		// Abilities and items Start at different times during the SwitchIn event, so we run their onStart handlers
		// during the SwitchIn event instead of running the Start event during switch-ins
		if (
			(ability || item) && onStart !== undefined && !callbacks.has('onSwitchIn') &&
			!definition.onAnySwitchIn &&
			!(this.battle.gen === 3 && ability && definition.onAfterEntryHazard)
		) {
			callbacks.set('onSwitchIn', onStart);
		}

		this.effectCallbacks.set(effect, callbacks);
		return callbacks;
	}

	private addEffectCallbacks(
		owner: IndexOwner, index: HandlerIndex, key: EffectKey, entry: RegisteredEffect, callbacks: EffectCallbacks
	) {
		entry.callbacks = callbacks;
		for (const name of callbacks.keys()) {
			const entries = index.byCallback.get(name);
			if (!entries) {
				index.byCallback.set(name, new Map([[key, entry]]));
				if (this.initialized) this.addCallbackOwner(name, owner, index);
				continue;
			}
			entries.set(key, entry);
		}
	}

	private addCallbackOwner(name: string, owner: IndexOwner, index: HandlerIndex) {
		const eventName = name.slice(2);
		const direct = this.eventBuckets(eventName);
		let bucket = direct.on;
		if (!bucket) {
			direct.on = bucket = new Map();
			direct.size++;
			// A prefixed callback can also be requested by its exact event name
			const prefix = /^(Ally|Foe|Any|Source)/.exec(eventName)?.[0] as CallbackPrefix | undefined;
			if (prefix) {
				const related = this.eventBuckets(eventName.slice(prefix.length));
				related[prefix] = bucket;
				related.size++;
			}
		}
		bucket.set(owner, index);
	}

	private removeCallbackOwner(name: string, owner: IndexOwner) {
		const eventName = name.slice(2);
		const direct = this.byEvent.get(eventName);
		if (!direct?.on) return;
		direct.on.delete(owner);
		if (direct.on.size) return;
		direct.on = undefined;
		if (!--direct.size) this.byEvent.delete(eventName);
		const prefix = /^(Ally|Foe|Any|Source)/.exec(eventName)?.[0] as CallbackPrefix | undefined;
		if (!prefix) return;
		const relatedName = eventName.slice(prefix.length);
		const related = this.byEvent.get(relatedName)!;
		related[prefix] = undefined;
		if (!--related.size) this.byEvent.delete(relatedName);
	}

	private eventBuckets(eventName: string) {
		let buckets = this.byEvent.get(eventName);
		if (!buckets) {
			buckets = {
				on: undefined, Ally: undefined, Foe: undefined, Any: undefined,
				Source: undefined, size: 0,
			};
			this.byEvent.set(eventName, buckets);
		}
		return buckets;
	}

	debug(callbackName?: string): string {
		const events = this.battle.events ?? {};
		const names = new Set<string>();
		if (callbackName === undefined) {
			for (const [eventName, buckets] of this.byEvent) {
				if (buckets.on) names.add(`on${eventName}`);
			}
			for (const name of Object.keys(events)) names.add(name);
		} else {
			names.add(callbackName);
		}
		const lines: string[] = [];
		if (!this.initialized) lines.push('Handler index has not been built');
		for (const name of names) {
			const bucket = name.startsWith('on') ? this.byEvent.get(name.slice(2))?.on : undefined;
			for (const [owner, index] of bucket ?? []) {
				let holder: string;
				if (index.slot) {
					holder = `${index.slot.side.id} slot ${index.slot.position + 1}`;
				} else if (owner instanceof EffectStateMap) {
					const side = this.battle.sides.find(s => s?.sideConditions === owner);
					holder = side ? `${side.id} side conditions` : 'side conditions';
				} else {
					holder = owner instanceof Field ? 'field' : `${owner}`;
				}
				for (const { effect } of index.byCallback.get(name)?.values() ?? []) {
					lines.push(`${name} - ${holder}: ${effect.id}`);
				}
			}
			for (const handler of events[name] ?? []) {
				lines.push(`${name} - ${handler.target.id}: custom handler (priority ${handler.priority})`);
			}
		}
		return lines.join('\n') + '\n';
	}
}
