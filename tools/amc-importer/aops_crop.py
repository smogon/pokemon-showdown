"""
Crop individual problems out of AoPS-wiki PDF printouts.

Each problem on those pages looks like:
    [Problem N]  <- 13.5pt heading
    ...text/images...
    [Solution]   <- link to the AoPS solution page for exactly this problem

So a problem = everything between its heading and its Solution link, which may
span a page break (we stitch the pieces).
"""
import io
import collections
import re
import sys
import pymupdf
from PIL import Image, ImageChops

DPI = 130
TOP, BOTTOM = 30, 763        # content band (header/footer excluded)
LEFT, RIGHT = 30, 584
PAD = 6

URI_RE = re.compile(r'(?:index\.php/|title=)(.+?)(?:_Problems)?[/_]Problem_(\d+)$')


def parse_uri(uri):
    m = URI_RE.search(uri or '')
    if not m:
        return None
    exam = m.group(1).replace('_', ' ').strip()
    return exam, int(m.group(2))


def page_events(page):
    """Heading and Solution-link events on a page, in reading order."""
    ev = []
    sizes = collections.Counter()
    for b in page.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            for sp in l['spans']:
                sizes[round(sp['size'], 1)] += len(sp['text'])
    body = sizes.most_common(1)[0][0] if sizes else 9.0
    for b in page.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            t = re.sub(r'\s+', ' ', ''.join(s['text'] for s in l['spans'])).strip()
            m = re.fullmatch(r'Problem (\d+)(?: ?\[edit\])?', t)
            if m and l['spans'][0]['size'] > min(body * 1.2, 10.5):
                ev.append(('H', int(m.group(1)), l['bbox'][1], l['bbox'][3], None))
    for b in page.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            t = re.sub(r'\s+', ' ', ''.join(s['text'] for s in l['spans'])).strip()
            if re.fullmatch(r'See [Aa]lso', t) or t.startswith(('The problems on this page are copyrighted', 'Link back to original', 'Retrieved from')) \
                    or re.fullmatch(r'[A-E]\.\s?\S{0,10}', t):   # stray inline answer line (2000 AMC 8 #3)
                ev.append(('E', 0, l['bbox'][1], l['bbox'][3], None))
    for lk in page.get_links():
        p = parse_uri(lk.get('uri'))
        if p:
            r = lk['from']
            # only the real "Solution" labels; the footer nav row ("1 • 2 • 3 ...") links to the same URLs
            if not re.sub(r'\s+', ' ', page.get_textbox(pymupdf.Rect(r))).strip().lower().startswith('solution'):
                continue
            ev.append(('S', p[1], r[1], r[3], lk['uri']))
    if not any(e[0] == 'S' for e in ev):      # no real links on this page: a bare "Solution" label also ends a problem
        for b in page.get_text('dict')['blocks']:
            for l in b.get('lines', []):
                t = re.sub(r'\s+', ' ', ''.join(sp['text'] for sp in l['spans'])).strip()
                if re.fullmatch(r'\(?Solution\)?', t):
                    ev.append(('E', 0, l['bbox'][1], l['bbox'][3], None))
    ev.sort(key=lambda e: e[2])
    return ev


FOOT_RE = re.compile(r'(?:index\.php/|title=)(.+?)_Problems')


def footer_exam(page):
    t = page.get_textbox(pymupdf.Rect(0, 760, 612, 792))
    m = FOOT_RE.search(t.replace('\n', ''))
    return m.group(1).replace('_', ' ') if m else None


TITLE_RE = re.compile(r'^(\d{4}(?: Fall| Spring)? (?:AJHSME|AMC ?(?:8|10[AB]?|12[AB]?|10|12))) Problems', re.M)


def title_exam(page):
    m = TITLE_RE.search(page.get_text())
    return re.sub(r'\s+', ' ', m.group(1)) if m else None


def page_band(page):
    """(top, bottom) of the usable content area; excludes banner/footer on ivyleague-style pages."""
    top, bottom = TOP, page.rect.height - 29
    if 'ivyleaguecenter.org' in page.get_text():
        for b in page.get_text('dict')['blocks']:
            for l in b.get('lines', []):
                if 'ivyleaguecenter.org' in ''.join(sp['text'] for sp in l['spans']):
                    bottom = min(bottom, l['bbox'][1] - 8)
        for im in page.get_image_info():
            x0, y0, x1, y1 = im['bbox']
            if y0 < 60 and x1 - x0 > 300:
                top = max(top, y1 + 2)
    return top, bottom


def render(page, y0, y1):
    clip = pymupdf.Rect(LEFT, y0, page.rect.width - 28, y1)
    pix = page.get_pixmap(clip=clip, dpi=DPI)
    return Image.frombytes('RGB', (pix.width, pix.height), pix.samples)


def trim(im):
    bg = Image.new('RGB', im.size, (255, 255, 255))
    box = ImageChops.difference(im, bg).getbbox()
    if not box:
        return None
    x0, y0, x1, y1 = box
    return im.crop((max(0, x0 - PAD), max(0, y0 - PAD), min(im.width, x1 + PAD), min(im.height, y1 + PAD)))


def stitch(parts):
    w = max(p.width for p in parts)
    h = sum(p.height for p in parts)
    out = Image.new('RGB', (w, h), (255, 255, 255))
    y = 0
    for p in parts:
        out.paste(p, (0, y))
        y += p.height
    return out


def extract(pdf_path, first=1, last=None, log=print):
    """Yield dicts: exam, num, uri, image (PIL), pages"""
    doc = pymupdf.open(pdf_path)
    last = last or len(doc)
    cur = None            # {'num', 'parts', 'start_page', 'foot'}
    last_title = None
    seg_start = None

    def finish(page, pno, y_end, exam, num, uri):
        nonlocal cur, seg_start
        if seg_start is None:
            seg_start = top
        if y_end - seg_start > 3:
            cur['parts'].append(render(page, seg_start, y_end))
        parts = [t for t in (trim(p) for p in cur['parts']) if t]
        out = None
        if parts:
            out = {'exam': exam, 'num': num, 'uri': uri, 'image': stitch(parts), 'pages': (cur['start_page'], pno + 1)}
        else:
            log(f'  ! empty crop {exam} #{num} (p{cur["start_page"]}-{pno+1})')
        cur = None
        seg_start = None
        return out

    for pno in range(first - 1, last):
        page = doc[pno]
        ev = page_events(page)
        if not ev:
            if cur and cur['parts'] and cur['foot']:
                parts = [t for t in (trim(p) for p in cur['parts']) if t]
                if parts:
                    log(f'  ~ problem {cur["num"]} (p{cur["start_page"]}) closed at end of its pages (no Solution label)')
                    yield {'exam': cur['foot'], 'num': cur['num'], 'uri': None, 'image': stitch(parts),
                           'pages': (cur['start_page'], pno), 'nolink': True, 'cands': [cur['foot']]}
            elif cur:
                log(f'  ! problem {cur["num"]} (p{cur["start_page"]}) never closed; dropped')
            cur = None
            continue
        top, bottom = page_band(page)
        title = title_exam(page)
        if title:
            last_title = title
        foot = footer_exam(page) or title or last_title
        prev_s_y1 = None
        for kind, num, y0, y1, uri in ev:
            if kind == 'H':
                if cur:  # previous problem had no Solution link: it ends where this one starts
                    if cur['foot']:
                        cur_foot0 = cur['foot']
                        r = finish(page, pno, y0, cur['foot'], cur['num'], None)
                        if r:
                            r['nolink'] = True
                            r['cands'] = [cur_foot0]
                            yield r
                    else:
                        log(f'  ! problem {cur["num"]} (p{cur["start_page"]}) no link/footer; dropped')
                cur = {'num': num, 'parts': [], 'start_page': pno + 1, 'foot': foot}
                seg_start = y1 + 1
            elif kind == 'E':
                if cur and cur['foot']:
                    cur_foot0 = cur['foot']
                    r = finish(page, pno, y0, cur['foot'], cur['num'], None)
                    if r:
                        r['nolink'] = True
                        r['cands'] = [cur_foot0]
                        yield r
                else:
                    cur = None
                    seg_start = None
            else:  # real Solution link ends the current problem
                link_exam, n = parse_uri(uri)
                if cur is None:
                    cur = {'num': n, 'parts': [], 'start_page': pno + 1, 'foot': foot}
                    seg_start = (prev_s_y1 + 1) if prev_s_y1 else top
                if n == cur['num']:
                    exam = link_exam                      # link is this exam's own problem
                else:
                    exam = cur['foot'] or foot or link_exam   # cross-listed: link points at another exam
                    log(f'  ~ heading {cur["num"]} / link {n} ({link_exam}); using {exam} #{cur["num"]}')
                cands = [c for c in (cur['foot'], link_exam if n == cur['num'] else None) if c]
                r = finish(page, pno, y0, exam, cur['num'], uri)
                prev_s_y1 = y1
                if r:
                    r['cands'] = cands
                    yield r
        if cur is not None:
            if bottom - seg_start > 3:
                cur['parts'].append(render(page, seg_start, bottom))
            seg_start = top


if __name__ == '__main__':
    path = sys.argv[1]
    n = 0
    for p in extract(path, last=int(sys.argv[2]) if len(sys.argv) > 2 else None):
        n += 1
    print('problems:', n)
