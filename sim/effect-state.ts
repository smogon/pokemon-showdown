/**
 * Simulator Effect State
 * Pokemon Showdown - http://pokemonshowdown.com/
 *
 * @license MIT
 */

import { Utils } from '../lib/utils';
import type { Battle } from './battle';
import type { Field } from './field';
import type { Pokemon } from './pokemon';

export interface EffectState {
	id: string;
	effectOrder: number;
	duration?: number;
	[k: string]: any;
}

/** Effect states keyed by condition ID. Entry changes notify the battle's event handler index */
export class EffectStateMap {
	readonly battle: Battle;
	readonly owner: Pokemon | Field | EffectStateMap;
	private readonly states: Map<string, EffectState>;

	constructor(
		battle: Battle, entries: Iterable<readonly [string, EffectState]> = [], owner: Pokemon | Field | null = null
	) {
		this.battle = battle;
		this.owner = owner ?? this;
		this.states = new Map(entries);
	}

	get size() {
		return this.states.size;
	}

	get(id: string) {
		return this.states.get(id);
	}

	has(id: string) {
		return this.states.has(id);
	}

	set(id: string, state: EffectState) {
		if (this.states.get(id) === state) return this;
		this.states.set(id, state);
		this.battle.eventHandlers.updateCondition(this, id);
		return this;
	}

	delete(id: string) {
		if (!this.states.delete(id)) return false;
		this.battle.eventHandlers.updateCondition(this, id);
		return true;
	}

	clear() {
		if (!this.states.size) return;
		this.states.clear();
		this.battle.eventHandlers.updateCondition(this);
	}

	keys() {
		return this.states.keys();
	}

	values() {
		return this.states.values();
	}

	entries() {
		return this.states.entries();
	}

	[Symbol.iterator]() {
		return this.entries();
	}

	debug(id?: string): string {
		if (id !== undefined) {
			const state = this.states.get(id);
			return state ? `${id} - ${Utils.visualize(state)}` : '';
		}
		return Array.from(this.states.keys(), key => this.debug(key)).join('\n') + '\n';
	}
}
