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

type PokemonEffectKey = 'status' | 'ability' | 'item' | 'species';
type FieldEffectKey = 'weather' | 'terrain';
type EffectKey = PokemonEffectKey | FieldEffectKey | 'format' | `condition:${string}`;
type RegisteredEffects = Map<EffectKey, RegisteredEffect>;

type CallbackBucket = Map<IndexOwner, RegisteredEffects>;
const CALLBACK_BUCKET_KEYS = ['on', 'Ally', 'Foe', 'Any', 'Source'] as const;
type CallbackBucketKey = typeof CALLBACK_BUCKET_KEYS[number];

interface EventBuckets extends Partial<Record<CallbackBucketKey, CallbackBucket>> {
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

function parseCallbackName(name: string) {
	const prefix = /^on(Ally|Foe|Any|Source)/.exec(name)?.[1] as CallbackBucketKey | undefined;
	return { eventName: name.slice(2 + (prefix?.length ?? 0)), bucketKey: prefix ?? 'on' };
}

/** Indexes installed effects and updates their callbacks when they change */
export class BattleEventHandlers {
	/*
	 * indexes maps each owner to its installed effects
	 * Residual needs effects with durations even if they have no callback
	 * The battle owns these keys, and reset clears indexes alongside byEvent
	 *
	 * byEvent maps event names to matching effects by callback prefix and owner
	 * It uses a regular Map because event names are strings
	 * 
	 * effectCallbackCache stores each effect's callback table for reuse across owners
	 * The WeakMap lets temporary effects be collected once their last reference is gone
	 * Reindexing a Trademarked Pokémon can leave its old generated ability object unused
	 */
	readonly battle: Battle;
	private readonly indexes = new Map<IndexOwner, RegisteredEffects>();
	private readonly byEvent = new Map<string, EventBuckets>();
	private readonly effectCallbackCache = new WeakMap<Effect, EffectCallbacks>();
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
		const effects = this.indexes.get(pokemon);
		if (effects) this.updateEffect(pokemon, effects, key, this.pokemonEffect(pokemon, key));
	}

	updateField(field: Field, key: FieldEffectKey) {
		const effects = this.indexes.get(field);
		if (effects) this.updateEffect(field, effects, key, this.fieldEffect(field, key));
	}

	updateCondition(conditions: EffectStateMap, id?: string) {
		const owner = conditions.owner;
		const effects = this.indexes.get(owner);
		if (!effects) return;
		if (owner instanceof Pokemon && owner.volatiles !== conditions) return;
		if (owner instanceof Field && owner.pseudoWeather !== conditions) return;
		if (id === undefined) {
			for (const key of effects.keys()) {
				if (key.startsWith('condition:')) this.updateEffect(owner, effects, key);
			}
			return;
		}
		const state = conditions.get(id);
		const end = owner instanceof Pokemon ? owner.removeVolatile : owner instanceof Field ? owner.removePseudoWeather : null;
		this.updateEffect(owner, effects, `condition:${id}`, state && this.conditionEffect(id, state, end));
	}

	/** Updates the condition handlers after a Pokémon or the field gets a new condition map */
	reindexConditions(owner: Pokemon | Field) {
		const conditions = owner instanceof Pokemon ? owner.volatiles : owner.pseudoWeather;
		this.updateCondition(conditions);
		for (const id of conditions.keys()) {
			this.updateCondition(conditions, id);
		}
	}

	reset() {
		this.indexes.clear();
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
			for (const conditions of side.slotConditions) this.registerConditions(conditions);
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
		const buckets = this.byEvent.get(eventName);
		// A missing bucket is final only once all owners have been registered
		const directBucket = this.initialized ? buckets?.on ?? null : undefined;
		const anyBucket = this.initialized ? buckets?.Any ?? null : undefined;
		this.appendField(handlers, `onField${eventName}`);
		for (const side of this.battle.sides) {
			if (side.n < 2 || !side.allySide) this.appendSide(handlers, side, `onSide${eventName}`);
			for (const active of side.active) {
				if (!active) continue;
				if (eventName === 'SwitchIn') this.appendPokemon(handlers, active, 'onAnySwitchIn', anyBucket);
				if (targets && !targets.includes(active)) continue;
				this.appendPokemon(handlers, active, callbackName, directBucket);
				this.appendSide(handlers, side, callbackName, active, directBucket);
				this.appendField(handlers, callbackName, active, directBucket);
				this.appendBattle(handlers, callbackName, active, directBucket);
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
		const directBucket = this.initialized ? buckets?.on ?? null : undefined;
		if (target instanceof Pokemon && (target.isActive || source?.isActive)) {
			this.appendPokemon(handlers, target, on, directBucket);
			if (ally) this.appendRelatedPokemon(handlers, target, ally, foe, any, buckets);
			target = target.side;
		}
		if (source && sourceCallback && (!this.initialized || buckets?.Source)) {
			this.appendPokemon(handlers, source, sourceCallback, this.initialized ? buckets?.Source : undefined);
		}
		if (target instanceof Side) {
			const foeBucket = this.initialized ? buckets?.Foe ?? null : undefined;
			const anyBucket = this.initialized ? buckets?.Any ?? null : undefined;
			for (const side of this.battle.sides) {
				const allied = side === target || side === target.allySide;
				const relative = allied ? on : foe;
				const relativeBucket = allied ? directBucket : foeBucket;
				if (sideTarget) {
					for (const active of side.active) {
						if (!active) continue;
						if (relative) this.appendPokemon(handlers, active, relative, relativeBucket);
						if (any) this.appendPokemon(handlers, active, any, anyBucket);
					}
				}
				if (side.n >= 2 && side.allySide) continue;
				if (relative) this.appendSide(handlers, side, relative, undefined, relativeBucket);
				if (any) this.appendSide(handlers, side, any, undefined, anyBucket);
			}
		}
		this.appendField(handlers, on, undefined, directBucket);
		this.appendBattle(handlers, on, undefined, directBucket);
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
				const effects = bucket.get(pokemon);
				if (effects) this.append(handlers, pokemon, effects, callbackName, pokemon);
				if (!conditions?.size) continue;
				const slotEffects = bucket.get(conditions);
				if (slotEffects) {
					this.append(handlers, conditions, slotEffects, callbackName, pokemon, side.removeSlotCondition, side);
				}
			}
		}
	}

	private appendPokemon(
		handlers: EventListener[], pokemon: Pokemon, callbackName: string, bucket?: CallbackBucket | null
	) {
		const side = pokemon.side;
		const conditions = side.slotConditions[pokemon.position];
		if (!this.initialized) {
			if (!this.indexes.has(pokemon)) this.registerPokemon(pokemon);
			if (conditions?.size && !this.indexes.has(conditions)) this.registerConditions(conditions);
		}
		if (bucket === undefined) bucket = this.getCallbackBucket(callbackName);
		this.append(handlers, pokemon, bucket?.get(pokemon), callbackName, pokemon);
		if (!conditions?.size) return;
		this.append(handlers, conditions, bucket?.get(conditions), callbackName, pokemon, side.removeSlotCondition, side);
	}

	private appendSide(
		handlers: EventListener[], side: Side, callbackName: string, holder?: Pokemon, bucket?: CallbackBucket | null
	) {
		// Multi Battle allies share the condition record and therefore its index
		const conditions = side.sideConditions;
		if (!this.initialized && !this.indexes.has(conditions)) this.registerConditions(conditions);
		if (bucket === undefined) bucket = this.getCallbackBucket(callbackName);
		const end = holder ? null : side.removeSideCondition;
		this.append(handlers, conditions, bucket?.get(conditions), callbackName, side, end, undefined, holder);
	}

	private appendField(
		handlers: EventListener[], callbackName: string, holder?: Pokemon, bucket?: CallbackBucket | null
	) {
		const field = this.battle.field;
		if (!this.initialized && !this.indexes.has(field)) this.registerField(field);
		if (bucket === undefined) bucket = this.getCallbackBucket(callbackName);
		this.append(handlers, field, bucket?.get(field), callbackName, field, holder ? null : undefined, undefined, holder);
	}

	private appendBattle(
		handlers: EventListener[], callbackName: string, holder?: Pokemon, bucket?: CallbackBucket | null
	) {
		const battle = this.battle;
		if (!this.initialized && !this.indexes.has(battle)) this.registerBattle();
		if (bucket === undefined) bucket = this.getCallbackBucket(callbackName);
		const effectHolder = holder ?? battle;
		this.append(handlers, battle, bucket?.get(battle), callbackName, battle, null, undefined, holder);
		for (const handler of battle.events?.[callbackName] ?? []) {
			handlers.push({
				effect: handler.target, callback: handler.callback,
				state: battle.formatData, end: null, effectHolder,
				priority: handler.priority, order: handler.order, subOrder: handler.subOrder,
			});
		}
	}

	private append(
		handlers: EventListener[], owner: IndexOwner, effects: RegisteredEffects | undefined, callbackName: string,
		target: EffectHolder, end?: Function | null, slotSide?: Side, holder?: Pokemon
	) {
		// In Gen 3, on turn 0, Weather related abilities that usually activate right after entry hazards
		// need to be triggered during the SwitchIn event
		const initialGen3SwitchIn = this.battle.gen === 3 && this.battle.turn === 0 && target instanceof Pokemon &&
			callbackName === 'onSwitchIn';
		const checkDuration = end !== null && callbackName.endsWith('Residual');
		const entries = checkDuration || initialGen3SwitchIn ? this.indexes.get(owner) : effects;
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
		this.register(pokemon, [
			['status', this.pokemonEffect(pokemon, 'status')],
			...this.conditionEffects(pokemon.volatiles, pokemon.removeVolatile),
			['ability', this.pokemonEffect(pokemon, 'ability')],
			['item', this.pokemonEffect(pokemon, 'item')],
			['species', this.pokemonEffect(pokemon, 'species')],
		]);
	}

	private registerConditions(conditions: EffectStateMap) {
		this.register(conditions, this.conditionEffects(conditions, null));
	}

	private registerField(field: Field) {
		this.register(field, [
			...this.conditionEffects(field.pseudoWeather, field.removePseudoWeather),
			['weather', this.fieldEffect(field, 'weather')],
			['terrain', this.fieldEffect(field, 'terrain')],
		]);
	}

	private registerBattle() {
		const battle = this.battle;
		this.register(battle, [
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

	private register(owner: IndexOwner, effects: [EffectKey, RegisteredEffect][]) {
		this.indexes.set(owner, new Map(effects));
		for (const [key, entry] of effects) {
			this.addEffectCallbacks(owner, key, entry, this.getEffectCallbacks(entry.effect));
		}
	}

	private updateEffect(owner: IndexOwner, effects: RegisteredEffects, key: EffectKey, entry?: RegisteredEffect) {
		const previous = effects.get(key);
		const callbacks = entry && this.getEffectCallbacks(entry.effect);
		if (previous?.callbacks && previous.callbacks !== callbacks) {
			for (const name of previous.callbacks.keys()) {
				if (callbacks?.has(name)) continue;
				this.removeEffectCallback(name, owner, key);
			}
		}
		if (!callbacks) {
			effects.delete(key);
			return;
		}
		effects.set(key, entry);
		if (!previous && key.startsWith('condition:') && (owner instanceof Pokemon || owner instanceof Field)) {
			// Newly installed conditions precede the fixed effects at the end of the list
			const trailing: EffectKey[] = owner instanceof Pokemon ? ['ability', 'item', 'species'] : ['weather', 'terrain'];
			for (const trailingKey of trailing) {
				const trailingEffect = effects.get(trailingKey)!;
				effects.delete(trailingKey);
				effects.set(trailingKey, trailingEffect);
			}
		}
		this.addEffectCallbacks(owner, key, entry, callbacks);
	}

	private getEffectCallbacks(effect: Effect): EffectCallbacks {
		const cached = this.effectCallbackCache.get(effect);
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

		this.effectCallbackCache.set(effect, callbacks);
		return callbacks;
	}

	private addEffectCallbacks(owner: IndexOwner, key: EffectKey, entry: RegisteredEffect, callbacks: EffectCallbacks) {
		entry.callbacks = callbacks;
		for (const name of callbacks.keys()) {
			const { eventName, bucketKey } = parseCallbackName(name);
			const buckets = this.eventBuckets(eventName);
			let bucket = buckets[bucketKey];
			if (!bucket) {
				buckets[bucketKey] = bucket = new Map();
				buckets.size++;
			}
			let entries = bucket.get(owner);
			if (!entries) {
				entries = new Map();
				bucket.set(owner, entries);
			}
			entries.set(key, entry);
		}
	}

	private removeEffectCallback(name: string, owner: IndexOwner, key: EffectKey) {
		const { eventName, bucketKey } = parseCallbackName(name);
		const buckets = this.byEvent.get(eventName);
		if (!buckets) return;
		const bucket = buckets[bucketKey];
		if (!bucket) return;
		const entries = bucket.get(owner);
		if (!entries) return;
		entries.delete(key);
		if (entries.size) return;
		bucket.delete(owner);
		if (bucket.size) return;
		buckets[bucketKey] = undefined;
		if (!--buckets.size) this.byEvent.delete(eventName);
	}

	private getCallbackBucket(name: string) {
		const { eventName, bucketKey } = parseCallbackName(name);
		return this.byEvent.get(eventName)?.[bucketKey];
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
			if (this.initialized) {
				for (const [eventName, buckets] of this.byEvent) {
					for (const bucketKey of CALLBACK_BUCKET_KEYS) {
						if (!buckets[bucketKey]) continue;
						names.add(`on${bucketKey === 'on' ? '' : bucketKey}${eventName}`);
					}
				}
			}
			for (const name of Object.keys(events)) names.add(name);
		} else {
			names.add(callbackName);
		}
		const lines: string[] = [];
		if (!this.initialized) lines.push('Handler index has not been built');
		for (const name of names) {
			const bucket = this.initialized && name.startsWith('on') ? this.getCallbackBucket(name) : undefined;
			for (const [owner, entries] of bucket ?? []) {
				let holder: string;
				if (owner instanceof EffectStateMap) {
					const side = this.battle.sides.find(s => s?.sideConditions === owner || s?.slotConditions.includes(owner));
					const position = side?.slotConditions.indexOf(owner) ?? -1;
					holder = side ? `${side.id} ${position >= 0 ? `slot ${position + 1}` : 'side conditions'}` : 'side conditions';
				} else {
					holder = owner instanceof Field ? 'field' : `${owner}`;
				}
				for (const { effect } of entries.values()) {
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
