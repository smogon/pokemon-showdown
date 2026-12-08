import pymupdf, re, collections
def parse_amc8_key(path='ALLAMC8.pdf'):
    d = pymupdf.open(path); p = d[len(d) - 1]
    W = [(x0, y0, x1, y1, t) for x0, y0, x1, y1, t, *_ in p.get_text('words')]
    yrs = [w for w in W if re.fullmatch(r'(19|20)\d\d', w[4])]
    rows = collections.defaultdict(list)
    for w in yrs: rows[round(w[1] / 5)].append(w)
    hdrs = sorted(rows.values(), key=lambda r: r[0][1])
    nums = [w for w in W if re.fullmatch(r'\d{1,2}', w[4]) and w[0] < 70]
    key = collections.defaultdict(dict)
    for w in W:
        if not re.fullmatch(r'[A-E]', w[4]): continue
        cx, cy = (w[0] + w[2]) / 2, w[1]
        hdr = [h for h in hdrs if h[0][1] < cy][-1]
        col = min(hdr, key=lambda h: abs((h[0] + h[2]) / 2 - cx))
        if abs((col[0] + col[2]) / 2 - cx) > 8: continue
        row = min((n for n in nums if abs(n[1] - cy) < 6), key=lambda n: abs(n[1] - cy), default=None)
        if row is None: continue
        key[int(col[4])][int(row[4])] = w[4]
    return key
if __name__ == '__main__':
    k = parse_amc8_key()
    print('years:', len(k), 'letters:', sum(len(v) for v in k.values()), '| not 25:', {y: len(v) for y, v in k.items() if len(v) != 25})
    print('1985 #12,#15,#17 =', k[1985][12], k[1985][15], k[1985][17], '(expect B C D)')
