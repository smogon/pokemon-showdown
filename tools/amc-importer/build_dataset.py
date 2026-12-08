"""Build the AMC dataset (problems.idx + images/<id>.png) from the three Toomates compendium PDFs.

Usage:  AMC_PDF_DIR=/path/to/pdfs python3 build_dataset.py OUTDIR [levels]      e.g. ... build_dataset.py out 8   (then 10, then 12)
Then merge OUTDIR/part-*.json into OUTDIR/problems.idx (see merge.py).  Needs: pip install pymupdf pillow
"""
import json, os, re, sys, shutil, pymupdf
from PIL import Image
import aops_crop as A, resolve as R, answers8, answers_all as AK, typeset10 as T, answers10_typeset as AT

SRC = os.path.join(os.environ.get('AMC_PDF_DIR', '.'), 'ALLAMC{}.pdf')   # folder holding ALLAMC8.pdf / ALLAMC10.pdf / ALLAMC12.pdf
OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
LEVELS = {int(x) for x in sys.argv[2].split(',')} if len(sys.argv) > 2 else {8, 10, 12}
LINE = AK.LINE
log = []

def save_png(im, path):
    g = im.convert('L')
    if g.width > 1000: g = g.resize((1000, round(g.height * 1000 / g.width)), Image.LANCZOS)
    g.quantize(16, dither=Image.NONE).save(path, optimize=True)

def sol_url(exam, num, uri=None):
    if uri and uri.startswith('http'): return uri
    return f"https://artofproblemsolving.com/wiki/index.php/{exam.replace(' ', '_')}_Problems/Problem_{num}"

def key_from_page(path, page_no):
    t = pymupdf.open(path)[page_no - 1].get_text()
    items = LINE.findall(t)
    return {n + 1: a + (b or '') for n, (_, a, b) in enumerate(items[:25])} if len(items) >= 24 else {}

problems = []
def add(level, exam, num, img, ans, uri=None):
    year = int(re.match(r'\d{4}', exam).group(0))
    if not ans or not re.fullmatch(r'[A-E]{1,2}', ans):
        log.append(f'skip {exam} #{num}: no valid key ({ans!r})'); return
    pid = f"{level}-{exam.replace(' ', '')}-{num:02d}"
    save_png(img, f'{OUT}/images/{pid}.png')
    problems.append({'id': pid, 'level': level, 'exam': exam, 'year': year, 'num': num, 'ans': ans, 'sol': sol_url(exam, num, uri)})

os.makedirs(f'{OUT}/images', exist_ok=True)

# ---------- AMC 8 ----------
if 8 in LEVELS:
    k8 = answers8.parse_amc8_key(SRC.format(8))
    res, rep = R.resolve(list(A.extract(SRC.format(8), log=lambda *a: None)))
    for r in res:
        year = int(r['exam'][:4])
        add(8, r['exam'], r['num'], r['image'], k8.get(year, {}).get(r['num']), r.get('uri'))
    print('AMC8 done', len([p for p in problems if p['level'] == 8]), flush=True)

# ---------- AMC 12 ----------
if 12 in LEVELS:
    keys12, _ = AK.parse_keys(SRC.format(12))
    keys12['2022 AMC 12A'] = key_from_page(SRC.format(12), 364)
    keys12['2022 AMC 12B'] = key_from_page(SRC.format(12), 376)
    res, rep = R.resolve(list(A.extract(SRC.format(12), log=lambda *a: None)))
    for r in res:
        ans = keys12.get(r['exam'], {}).get(r['num'])
        if r['exam'] == '2025 AMC 12A' and r['num'] == 25: ans = None          # "none of the official choices were correct"
        add(12, r['exam'], r['num'], r['image'], ans, r.get('uri'))
    print('AMC12 done', len([p for p in problems if p['level'] == 12]), flush=True)

# ---------- AMC 10 ----------
if 10 in LEVELS:
    keys10, _ = AK.parse_keys(SRC.format(10))
    keys10['2020 AMC 10A'] = key_from_page(SRC.format(10), 651)
    keys10['2020 AMC 10B'] = key_from_page(SRC.format(10), 662)
    res, rep = R.resolve(list(A.extract(SRC.format(10), log=lambda *a: None)))
    for r in res:
        add(10, r['exam'], r['num'], r['image'], keys10.get(r['exam'], {}).get(r['num']), r.get('uri'))
    doc = pymupdf.open(SRC.format(10))
    ranges = [e for e in T.exam_ranges(T.parse_index(SRC.format(10))) if int(e[0][:4]) < 2020]
    tkeys = AT.solution_keys(doc, ranges)
    for name, p0, p1, s0, s1 in ranges:
        if len(tkeys.get(name, {})) < 25: log.append(f'typeset {name}: no full key, skipped'); continue
        for num, im in sorted(T.crop_exam(doc, p0, p1).items()):
            add(10, name, num, im, tkeys[name].get(num))
    print('AMC10 done', len([p for p in problems if p['level'] == 10]), flush=True)

problems.sort(key=lambda p: (p['level'], p['year'], p['exam'], p['num']))
tag = '-'.join(str(l) for l in sorted(LEVELS))
json.dump({'source': 'Toomates Coleccion compendiums (G. Romo Garrido), CC BY-NC 4.0; problems (c) MAA AMC. Solutions: AoPS Wiki.',
           'problems': problems}, open(f'{OUT}/part-{tag}.json', 'w'))
open(f'{OUT}/build-log-{tag}.txt', 'w').write('\n'.join(log))
from collections import Counter
print('TOTAL', len(problems), dict(Counter(p['level'] for p in problems)), '| skipped notes:', len(log))
