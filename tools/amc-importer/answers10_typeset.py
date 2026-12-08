import pymupdf, re, typeset10 as T
ANS = re.compile(r'(?:^|\n)\s*(\d{1,2})\s*\.\s*Answer\s*\(?\s*([A-E])\s*\)?', re.I)
ANS3 = re.compile(r'(?:^|\n)\s*(\d{1,2})\s*\.\s*\(\s*([A-E])\s*\)')
ANS2 = re.compile(r'\bAnswer\s*\(\s*([A-E])\s*\)', re.I)
def solution_keys(doc, ranges):
    out = {}
    for name, p0, p1, s0, s1 in ranges:
        txt = '\n'.join(doc[i - 1].get_text() for i in range(s0, min(s1, len(doc) + 1)))
        k = {}
        for rx in (ANS, ANS3):
            for n, a in rx.findall(txt):
                n = int(n)
                if 1 <= n <= 25 and n not in k: k[n] = a.upper()
            if len(k) == 25: break
        if len(k) < 25:                      # fallback: Nth "Answer (X)" in reading order
            seq = ANS2.findall(txt)
            if len(seq) == 25: k = {i + 1: a.upper() for i, a in enumerate(seq)}
        out[name] = k
    return out
if __name__ == '__main__':
    d = pymupdf.open('ALLAMC10.pdf')
    ex = [e for e in T.exam_ranges(T.parse_index()) if int(e[0][:4]) < 2020]
    ks = solution_keys(d, ex)
    ok = [n for n, k in ks.items() if len(k) == 25]
    print('exams with full 25-answer key:', len(ok), 'of', len(ex))
    print('partial/missing:', {n: len(k) for n, k in ks.items() if len(k) != 25})
