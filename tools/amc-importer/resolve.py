"""Segment cropped problems into exams by number-resets, name each segment by majority vote."""
import collections

def resolve(results):
    segs, cur, prev = [], [], 0
    for r in results:
        if cur and r['num'] <= prev:
            segs.append(cur); cur = []
        cur.append(r); prev = r['num']
    if cur: segs.append(cur)
    out, report = [], []
    for seg in segs:
        votes = collections.Counter()
        for r in seg:
            cs = r.get('cands', [])
            for i, c in enumerate(cs):
                votes[c] += 1 if i == 0 else 2     # cands = [footer, link]; consistent links count double
        name = votes.most_common(1)[0][0] if votes else None
        nums = [r['num'] for r in seg]
        ok = name and nums == list(range(1, 26))
        report.append((name, len(seg), ok, dict(votes.most_common(3))))
        for r in seg:
            r['exam'] = name
            r['complete'] = bool(ok)
            out.append(r)
    return out, report
