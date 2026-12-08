"""AMC 10 (2000-2018 era): typeset booklet pages. Crop problems between left-margin number anchors."""
import pymupdf, re
from PIL import Image
from aops_crop import trim, stitch
DPI = 150
HEADER_BOTTOM = 42

def parse_index(path='ALLAMC10.pdf'):
    """Token-stream parse of the index table: year [Fall] then page numbers (A prob, A sol, B prob, B sol)."""
    d = pymupdf.open(path); toks = d[2].get_text().split()
    rows = {}; cur = None
    for i, t in enumerate(toks):
        if re.fullmatch(r'20\d\d', t):
            if i + 1 < len(toks) and toks[i + 1] == 'Fall':
                cur = None            # "2021 Fall" is AoPS-format; not part of the typeset ranges
            else:
                cur = int(t); rows[cur] = []
        elif re.fullmatch(r'\d{1,3}', t) and cur:
            rows[cur].append(int(t))
    return rows

def exam_ranges(rows, total_pages=757):
    """-> [(exam, prob_start, prob_end(excl), sol_start, sol_end(excl))] (1-based pages)"""
    out = []; years = sorted(rows)
    for i, y in enumerate(years):
        r = rows[y]
        nxt = rows[years[i + 1]][0] if i + 1 < len(years) else total_pages + 1
        if len(r) == 4:
            a_p, a_s, b_p, b_s = r
            out += [(f'{y} AMC 10A', a_p, a_s, a_s, b_p), (f'{y} AMC 10B', b_p, b_s, b_s, nxt)]
        elif len(r) == 2:
            a_p, a_s = r
            out += [(f'{y} AMC 10A', a_p, a_s, a_s, nxt)]
    return out

ANCHOR = re.compile(r'^(\d{1,2})\.\s')

def views(page):
    """Booklet pages; a wide (2-up landscape) sheet becomes two views."""
    W = page.rect.width
    if W > 600 and page.rect.height < 650:
        return [(0, W / 2), (W / 2, W)]
    return [(0, W)]

def view_anchors(page, xlo, xhi, expected):
    sc = (xhi - xlo) / 396.0
    cands = []
    for blk in page.get_text('dict')['blocks']:
        for l in blk.get('lines', []):
            x0 = l['bbox'][0]
            if not (xlo - 1 <= x0 < xhi): continue
            t = ''.join(x['text'] for x in l['spans']).strip()
            m = ANCHOR.match(t)
            if m and (x0 - xlo) < 62 * sc and l['bbox'][1] > (HEADER_BOTTOM - 4) * sc:
                cands.append((int(m.group(1)), l['bbox'][1]))
    out = []
    for num, y in sorted(cands, key=lambda c: c[1]):
        if num == expected:
            out.append((num, y)); expected += 1
    return out, expected

def has_text(page, xlo, xhi):
    return any(xlo - 1 <= w[0] < xhi for w in page.get_text('words'))

def crop_exam(doc, p0, p1):
    """Return {num: PIL image} for problem pages [p0, p1) (1-based)."""
    probs = {}; cur = None; parts = []; expected = 1
    def flush():
        nonlocal parts, cur
        if cur is not None:
            ims = [t for t in (trim(x) for x in parts) if t]
            if ims: probs[cur] = stitch(ims)
        parts = []
    for pno in range(p0 - 1, p1 - 1):
        page = doc[pno]; H = page.rect.height
        for xlo, xhi in views(page):
            if not has_text(page, xlo, xhi): continue
            HB = HEADER_BOTTOM * (xhi - xlo) / 396.0
            anchors, expected = view_anchors(page, xlo, xhi, expected)
            def rend(y0, y1):
                pix = page.get_pixmap(clip=pymupdf.Rect(xlo + 10, y0, xhi - 10, y1), dpi=DPI)
                return Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
            if not anchors:
                if cur is not None: parts.append(rend(HB, H - 8))
                continue
            if cur is not None and anchors[0][1] - HB > 6:
                parts.append(rend(HB, anchors[0][1] - 2))
            for i, (num, y) in enumerate(anchors):
                flush()
                cur = num
                y_end = anchors[i + 1][1] - 2 if i + 1 < len(anchors) else H - 8
                parts.append(rend(y - 2, y_end))
    flush()
    return probs

if __name__ == '__main__':
    d = pymupdf.open('ALLAMC10.pdf')
    ex = exam_ranges(parse_index())
    print(len(ex), 'exams in index; first/last:', ex[0], ex[-1])
    good = bad = 0
    for name, p0, p1, s0, s1 in ex:
        if int(name[:4]) >= 2020: continue
        pr = crop_exam(d, p0, p1)
        ok = sorted(pr) == list(range(1, 26))
        good += ok; bad += (not ok)
        if not ok: print('  INCOMPLETE', name, f'pages {p0}-{p1-1}', 'got', sorted(pr))
    print('typeset exams complete:', good, 'incomplete:', bad)
