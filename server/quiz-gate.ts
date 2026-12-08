import * as fs from 'fs';
import * as path from 'path';

/**
 * Quiz Gate (AMC edition)
 *
 * Every time a player picks a move, they must answer a real AMC 8/10/12 problem first.
 *  - Correct: the move they picked goes through.
 *  - Wrong:   the move is replaced with a random legal one, and the OPPONENT
 *             gets a random +1 to Atk/Def/SpA/SpD.
 *  - Blank (/skip, empty /answer) or timeout: random legal move, no boost.
 *
 * Problems are images (so math/diagrams are exactly as published) in data/amc/:
 *   problems.idx  (JSON) {problems: [{ id, level, exam, year, num, ans, sol }]   ans = accepted letter(s), sol = AoPS solution link }]}
 *   images/<id>.png
 * Each player picks a difficulty with /quizlevel 8|10|12|mix, and gets a review (with solution links) after the battle.
 */

export const QUIZ_SECONDS = 45;
export const BOOST_STATS = ['atk', 'def', 'spa', 'spd'] as const;
export type BoostStat = typeof BOOST_STATS[number];
export const STAT_NAMES: Record<BoostStat, string> = {
	atk: 'Attack', def: 'Defense', spa: 'Sp. Atk', spd: 'Sp. Def',
};
export const LETTERS = ['A', 'B', 'C', 'D', 'E'];

export type Level = '8' | '10' | '12' | 'mix';
export const LEVELS: Level[] = ['8', '10', '12', 'mix'];

export interface QuizQuestion {
	id: string;
	level: number;
	exam: string;
	year: number;
	num: number;
	/** accepted answer letter(s); almost always one, e.g. "C" (or "DE" when two were accepted) */
	ans: string;
	/** link to the worked solutions on the AoPS Wiki */
	sol: string;
}

export interface PendingQuiz {
	/** the move choice the player originally wanted, e.g. "move 2" */
	choice: string;
	rqid: number;
	question: QuizQuestion;
	timeout: NodeJS.Timeout | null;
}

export interface QuizLogEntry {
	q: QuizQuestion;
	picked: string;
	outcome: 'correct' | 'wrong' | 'blank';
}

// ---- difficulty preference (per user, in memory) --------------------------

const prefs = new Map<string, Level>();

export function parseLevel(text: string): Level | null {
	const t = text.trim().toLowerCase().replace(/^amc\s*/, '');
	if (t === 'mix' || t === 'mixed' || t === 'all' || t === 'random') return 'mix';
	return (t === '8' || t === '10' || t === '12') ? t : null;
}
export function getLevel(userid: string): Level {
	const def = parseLevel(String((globalThis as any).Config?.quizlevel ?? '10')) || '10';
	return prefs.get(userid) || def;
}
export function setLevel(userid: string, level: Level) {
	prefs.set(userid, level);
}
export function levelName(level: Level): string {
	return level === 'mix' ? 'a mix of AMC 8, 10 and 12' : `AMC ${level}`;
}

// ---- question bank ----------------------------------------------------------

let bank: QuizQuestion[] | null = null;

export function dataDir(): string {
	const configured = (globalThis as any).Config?.quizdata;
	if (configured) return configured;
	// the server may run from dist/server or straight from source; find data/amc relative to either
	for (const rel of ['../../data/amc', '../data/amc']) {
		const dir = path.resolve(__dirname, rel);
		if (fs.existsSync(path.join(dir, 'problems.idx'))) return dir;
	}
	return path.resolve(__dirname, '../../data/amc');
}

export function loadQuestions(dir = dataDir()): QuizQuestion[] {
	const raw = JSON.parse(fs.readFileSync(path.join(dir, 'problems.idx'), 'utf8')).problems as QuizQuestion[];
	return raw.filter(q => typeof q.id === 'string' && /^[A-E]{1,2}$/.test(q.ans) &&
		fs.existsSync(path.join(dir, 'images', `${q.id}.png`)));
}

export function questionCount(level: Level): number {
	if (!bank) bank = loadQuestions();
	return bank.filter(q => level === 'mix' || String(q.level) === level).length;
}

/** Random question at the player's level that they haven't seen this battle (resets once they've seen them all). */
export function pickQuestion(userid: string, asked: Set<string>, rng: () => number = Math.random): QuizQuestion {
	if (!bank) bank = loadQuestions();
	const level = getLevel(userid);
	const pool = bank.filter(q => level === 'mix' || String(q.level) === level);
	if (!pool.length) throw new Error(`No questions for level ${level} in ${dataDir()}`);
	let fresh = pool.filter(q => !asked.has(q.id));
	if (!fresh.length) {
		asked.clear();
		fresh = pool;
	}
	const q = fresh[Math.floor(rng() * fresh.length)];
	asked.add(q.id);
	return q;
}

export function pickBoostStat(rng: () => number = Math.random): BoostStat {
	return BOOST_STATS[Math.floor(rng() * BOOST_STATS.length)];
}

export function isCorrect(question: QuizQuestion, letter: string): boolean {
	return !!letter && question.ans.includes(letter.toUpperCase());
}

/**
 * Parse a user's answer. Returns the letter A-E, '' for blank, or null if invalid.
 * Accepts "C", "c", "(C)", "C)".
 */
export function parseAnswer(text: string): string | null {
	const t = text.trim().replace(/[()\s.]/g, '').toUpperCase();
	if (!t) return '';
	return LETTERS.includes(t) && t.length === 1 ? t : null;
}

/** Is this request JSON a "pick your moves" request (as opposed to forced switch / team preview / wait)? */
export function isMoveRequest(requestJSON: string): boolean {
	if (!requestJSON) return false;
	try {
		const r = JSON.parse(requestJSON);
		return !!r.active && !r.forceSwitch && !r.teamPreview && !r.wait;
	} catch {
		return false;
	}
}

/** Does this choice string contain at least one actual move (as opposed to only switches/passes)? */
export function choiceHasMove(choice: string): boolean {
	return choice.split(',').some(part => /^\s*move\b/i.test(part));
}

/**
 * Build a random legal choice from a request. Handles singles and doubles.
 * Returns null if the request can't be parsed.
 */
export function randomMoveChoice(requestJSON: string, rng: () => number = Math.random): string | null {
	let r;
	try {
		r = JSON.parse(requestJSON);
	} catch {
		return null;
	}
	if (!r?.active || !r.side?.pokemon) return null;
	const doubles = r.active.length > 1;
	const parts: string[] = [];
	for (let i = 0; i < r.active.length; i++) {
		const mon = r.side.pokemon[i];
		if (!mon || /\bfnt\b/.test(mon.condition || '')) {
			parts.push('pass');
			continue;
		}
		const moves: any[] = r.active[i].moves || [];
		const legal: number[] = [];
		moves.forEach((m, idx) => {
			if (!m.disabled) legal.push(idx);
		});
		if (!legal.length) {
			// Struggle / locked into something; "move 1" is always accepted in these cases
			parts.push('move 1');
			continue;
		}
		const idx = legal[Math.floor(rng() * legal.length)];
		let part = `move ${idx + 1}`;
		if (doubles) {
			const target = moves[idx].target;
			if (target === 'normal' || target === 'any' || target === 'adjacentFoe') {
				part += ' 1';
			} else if (target === 'adjacentAlly') {
				part += ` -${i === 0 ? 2 : 1}`;
			} else if (target === 'adjacentAllyOrSelf') {
				part += ` -${i + 1}`;
			}
		}
		parts.push(part);
	}
	return parts.join(', ');
}

function esc(str: string) {
	return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function imageDataUri(q: QuizQuestion): string {
	const buf = fs.readFileSync(path.join(dataDir(), 'images', `${q.id}.png`));
	return `data:image/png;base64,${buf.toString('base64')}`;
}

const IMG_STYLE = 'max-width:100%;background:#fff;border-radius:3px';

export function renderQuestion(q: QuizQuestion, seconds = QUIZ_SECONDS, level: Level = '10'): string {
	return `<div class="infobox"><b>📐 Answer to move!</b> <small>${esc(q.exam)} #${q.num} &middot; ` +
		`${level === 'mix' ? 'mixed levels' : 'AMC ' + level} &middot; ${seconds}s</small>` +
		`<div style="margin:6px 0"><img src="${imageDataUri(q)}" style="${IMG_STYLE}"></div>` +
		`<small>Right: your move goes through. Wrong: random move + the opponent gets a boost. ` +
		`<code>/skip</code> or timeout: random move, no boost.<br>Reply with <code>/answer C</code> &middot; change difficulty with <code>/quizlevel 8|10|12|mix</code></small></div>`;
}

/** End-of-battle (or /quizreview) summary: every problem asked, what you answered, and a worked-solution link. */
export function renderReview(log: QuizLogEntry[], maxImages = 6): string {
	if (!log.length) return `<div class="infobox">No quiz questions yet.</div>`;
	const right = log.filter(e => e.outcome === 'correct').length;
	let images = 0;
	const rows = log.map((e, i) => {
		const icon = e.outcome === 'correct' ? '✅' : e.outcome === 'wrong' ? '❌' : '⏭️';
		const you = e.picked || 'no answer';
		let row = `<div style="margin-top:6px">${icon} <b>${i + 1}.</b> ${esc(e.q.exam)} #${e.q.num} &mdash; you: <b>${you}</b>, answer: <b>${esc(e.q.ans.split('').join(' or '))}</b> ` +
			`&mdash; <a href="${esc(e.q.sol)}" target="_blank" rel="noopener">worked solutions</a>`;
		if (e.outcome !== 'correct' && images < maxImages) {
			images++;
			row += `<div><img src="${imageDataUri(e.q)}" style="${IMG_STYLE};max-width:90%"></div>`;
		}
		return row + `</div>`;
	});
	return `<div class="infobox"><b>📚 Quiz review: ${right}/${log.length} correct</b>` +
		`<div><small>Problems you missed are shown below; every entry links to the AoPS solutions.</small></div>${rows.join('')}</div>`;
}
