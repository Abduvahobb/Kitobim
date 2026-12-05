# Kitob matnini (pdftotext) tozalab, kirill yozuvidan lotin yozuviga o'giradi.
# Foydalanish: python3 tools/lotin.py <skan/out papkasi>  ->  texts/<id>.txt
import json, os, re, sys


M = {'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'ғ': 'g‘', 'д': 'd', 'ё': 'yo', 'ж': 'j', 'з': 'z', 'и': 'i', 'й': 'y',
     'к': 'k', 'қ': 'q', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u',
     'ў': 'o‘', 'ф': 'f', 'х': 'x', 'ҳ': 'h', 'ц': 's', 'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': '’', 'ы': 'i', 'ь': '',
     'э': 'e', 'ю': 'yu', 'я': 'ya'}
VOW = set('аеёиоуўэюяaeiou')

def cyr2lat(t):
    out = []
    n = len(t)
    for i, ch in enumerate(t):
        lo = ch.lower()
        if lo == 'е':
            prev = t[i - 1].lower() if i else ' '
            r = 'ye' if (not prev.isalpha() or prev in VOW or prev in 'ъь') else 'e'
        elif lo == 'ц':
            prev = t[i - 1].lower() if i else ' '
            r = 'ts' if prev in VOW else 's'
        elif lo in M:
            r = M[lo]
        else:
            out.append(ch); continue
        if ch != lo and r:
            nxt = t[i + 1] if i + 1 < n else ''
            r = r.upper() if (nxt.isupper() or (i and t[i - 1].isupper() and nxt and not nxt.islower())) else r[0].upper() + r[1:]
        out.append(r)
    return ''.join(out)

JUNK = re.compile(r'^\s*(www\.)?ziyouz\.com.*$|^\s*\d{1,4}\s*$|^\s*[-–—]?\s*\d{1,4}\s*[-–—]?\s*$', re.I)

def clean(t):
    pages = t.split('\f')
    paras = []
    for p in pages:
        lines = [l.rstrip() for l in p.split('\n')]
        lines = [l for l in lines if not JUNK.match(l)]
        buf = ''
        for l in lines:
            s = l.strip()
            if not s:
                if buf: paras.append(buf); buf = ''
                continue
            if buf.endswith('-') and s[:1].islower():
                buf = buf[:-1] + s
            elif buf and not re.search(r'[.!?:;»”"…]$', buf) and (s[:1].islower() or len(buf) > 55):
                buf += ' ' + s
            elif buf:
                paras.append(buf); buf = s
            else:
                buf = s
        if buf: paras.append(buf)
    paras = [re.sub(r'\s+', ' ', p).strip() for p in paras]
    return '\n\n'.join(p for p in paras if p)

def main():
    src = sys.argv[1]
    info = {x['id']: x for x in json.load(open(os.path.join(src, 'tanlov.json')))['books']}
    os.makedirs('texts', exist_ok=True)
    res = {}
    for bid, x in info.items():
        f = os.path.join(src, 'text', bid + '.txt')
        if not os.path.exists(f):
            continue
        t = open(f, encoding='utf-8', errors='ignore').read()
        cyr, lat = x.get('cyr', 0), x.get('lat', 0)
        if len(t) < 4000 or (cyr + lat) < 3000:
            res[bid] = 'skaner'; continue           # matni yo'q (rasm-skaner)
        script = 'kirill' if cyr > lat else 'lotin'
        res[bid] = script
        body = clean(t)
        if script == 'kirill':
            body = cyr2lat(body)
        # o'qib bo'lmaydigan (buzuq) matnni tashlab yuboramiz
        words = re.findall(r'[A-Za-zʻʼ]+', body)
        if len(words) < 500:
            res[bid] = script + '-buzuq'; continue
        open(os.path.join('texts', 'z' + bid + '.txt'), 'w', encoding='utf-8').write(body)
    json.dump(res, open('texts/yozuv.json', 'w'), ensure_ascii=False)
    from collections import Counter
    print(Counter(res.values()))


if __name__ == '__main__':
    main()
