import pymupdf, re
LINE = re.compile(r'^\s*(\S{1,3})\.\s*([A-E])(?:\s*(?:or|,|/)\s*([A-E]))?\b', re.M)
def exam_id(text):
    flat = text.replace('\n', '')
    m = re.search(r'index\.php[/?](?:title=)?(.+?)_Answer_Key', flat)
    if m: return m.group(1).replace('_', ' ')
    m = re.search(r'AMC\s?(10|12)\s?([AB])\s+(\d{4})(?:\s+(Fall))?', flat)                 # "AMC12A 2020 Soluciones"
    if m: return f"{m.group(3)}{' Fall' if m.group(4) else ''} AMC {m.group(1)}{m.group(2)}"
    m = re.search(r'(\d{4})(?:\s+(Fall))?\s+AMC\s?(10|12)\s?([AB])', flat)
    if m: return f"{m.group(1)}{' Fall' if m.group(2) else ''} AMC {m.group(3)}{m.group(4)}"
    return None
def parse_keys(path):
    d = pymupdf.open(path); keys = {}; notes = []
    for i, p in enumerate(d):
        t = p.get_text()
        if len(t) > 2500: continue                    # key pages are short
        items = LINE.findall(t)
        if len(items) < 24 or len(items) > 26: continue
        ex = exam_id(t)
        if not ex: notes.append((i + 1, 'no exam id')); continue
        k = {n + 1: (a + (b or '')) for n, (_, a, b) in enumerate(items[:25])}
        if ex in keys and keys[ex] != k: notes.append((i + 1, ex, 'CONFLICT with earlier page'))
        if len(k) == 25 or ex not in keys: keys[ex] = k
        if len(items) != 25: notes.append((i + 1, ex, f'{len(items)} items'))
    return keys, notes
if __name__ == '__main__':
    import pickle
    meta = pickle.load(open('meta.pkl', 'rb'))
    for n in (12, 10):
        keys, notes = parse_keys(f'ALLAMC{n}.pdf')
        exams = [x[0] for x in meta[n][1]]
        print(f'AMC{n}: keys={len(keys)}; cropped exams without key: {[e for e in exams if e not in keys]}')
        print('   notes:', notes[:8])
