"""Merge OUTDIR/part-*.json into OUTDIR/problems.idx.   usage: python3 merge.py OUTDIR"""
import glob, json, sys
d = sys.argv[1]
parts = [json.load(open(f)) for f in sorted(glob.glob(f'{d}/part-*.json'))]
probs = sorted([p for x in parts for p in x['problems']], key=lambda p: (p['level'], p['year'], p['exam'], p['num']))
json.dump({'source': parts[0]['source'], 'problems': probs}, open(f'{d}/problems.idx', 'w'))
print('wrote', len(probs), 'problems to', f'{d}/problems.idx')
