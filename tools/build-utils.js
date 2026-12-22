"use strict";

const fs = require("fs");
const path = require("path");
const child_process = require("child_process");
const esbuild = require('esbuild');

const copyOverDataJSON = (file = 'data') => {
	const files = fs.readdirSync(file);
	for (const f of files) {
		if (fs.statSync(`${file}/${f}`).isDirectory()) {
			copyOverDataJSON(`${file}/${f}`);
		} else if (f.endsWith('.json')) {
			fs.copyFileSync(`${file}/${f}`, path.resolve('dist', `${file}/${f}`));
		}
	}
};

const shouldBeCompiled = file => {
	if (file.includes('node_modules/')) return false;
	if (file.endsWith('.tsx')) return true;
	if (file.endsWith('.ts')) return !(file.endsWith('.d.ts') || file.includes('global'));
	return false;
};

const findFilesForPath = path => {
	const out = [];
	const files = fs.readdirSync(path);
	for (const file of files) {
		const cur = `${path}/${file}`;
		// HACK: Logs and databases exclusions are a hack. Logs is too big to
		// traverse, databases adds/removes files which can lead to a filesystem
		// race between readdirSync and statSync. Please, at some point someone
		// fix this function to be more robust.
		if (cur.includes('node_modules') || cur.includes("/logs") || cur.includes("/databases")) continue;
		if (fs.statSync(cur).isDirectory()) {
			out.push(...findFilesForPath(cur));
		} else if (shouldBeCompiled(cur)) {
			out.push(cur);
		}
	}
	return out;
};

// Prunes anything in dist/ whose source was deleted since last build.
const removeStaleOutput = (sources, dir = 'dist') => {
	const outputs = ['.js', '.js.map', '.d.ts', '.d.ts.map'];
	const built = new Set();
	for (const source of sources) {
		if (source.endsWith('.d.ts')) continue;
		const stem = path.join(dir, source.replace(/\.tsx?$/, ''));
		for (const ext of outputs) built.add(stem + ext);
	}

	const shouldKeep = file => (
		built.has(file) ||
		fs.existsSync(path.relative(dir, file)) ||
		file.endsWith('.tsbuildinfo')
	);

	const prune = cur => {
		for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
			const file = path.join(cur, entry.name);
			if (entry.isDirectory()) {
				prune(file);
				if (!fs.readdirSync(file).length) fs.rmdirSync(file);
			} else if (!shouldKeep(file)) {
				fs.rmSync(file, { force: true });
			}
		}
	};
	if (fs.existsSync(dir)) prune(dir);
};

exports.transpile = decl => {
	const files = findFilesForPath('./');
	const saveDist = ['--save-dist', 'save-dest', '--savedist', 'savedist'].includes(process.argv[2]);
	if (!saveDist) removeStaleOutput(files);
	esbuild.buildSync({
		entryPoints: files,
		outdir: './dist',
		outbase: '.',
		format: 'cjs',
		tsconfig: './tsconfig.json',
		sourcemap: true,
	});
	fs.copyFileSync('./config/config-example.js', './dist/config/config-example.js');
	copyOverDataJSON();

	// NOTE: replace is asynchronous - add additional replacements for the same path in one call instead of making multiple calls.
	if (decl) {
		exports.buildDecls();
	}
};

exports.buildDecls = () => {
	try {
		child_process.execSync(`node ./node_modules/typescript/bin/tsc -p sim`, { stdio: 'inherit' });
	} catch {}
};
