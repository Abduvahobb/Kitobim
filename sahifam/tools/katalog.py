# Skaner natijasidan (tanlov.json) ilova katalogini yasaydi: public/catalog.json + public/covers/
# Foydalanish: python3 tools/katalog.py <skan/out papkasi>
import json, re, os, shutil, sys, time

src = sys.argv[1]
d = json.load(open(os.path.join(src, 'tanlov.json')))['books']
zi = {x['id']: x for x in json.load(open(os.path.join(src, 'ziyouz.json')))}

# Muallifsiz (to'plam, xalq ijodi) kitoblar
NOAUTH = {'13729', '13730', '2840', '10798', '4322', '5948', '2841', '9426', '11919', '13468', '10902', '2842', '13682',
          '1816', '6045', '6046', '1856', '9427', '6047', '1777', '1592', '12827', '10799', '4290', '13278', '10958',
          '5267', '5264', '2416', '9373'}
FIX = {
    '1790': ('Fozil Yo‘ldosh o‘g‘li', 'Alpomish. 1-qism'),
    '1791': ('Fozil Yo‘ldosh o‘g‘li', 'Alpomish. 2-qism'),
    '13729': ('Anton Chexov, Vladimir Korolenko', 'Chinovnikning o‘limi. Ko‘r muzikachi'),
    '13730': ('Yuriy Olesha', 'Uch baqaloq'),
    '2416': ('Kaykovus', 'Qobusnoma'),
    '1810': ('', 'O‘zbek topishmoqlari'),
    '10799': ('', 'Chittigul: aytishuv, o‘yinlar, topishmoqlar'),
    '4024': ('Nikolay Gogol', 'Rojdestvo arafasidagi tun'),
    '4022': ('Nikolay Gogol', 'Dikanka qishlog‘i oqshomlari'),
}

def typo(s):
    s = re.sub(r"([OoGg])['`’ʼ]", lambda m: m.group(1) + '‘', s)
    return s.replace("'", '’')

def clean(t):
    t = re.sub(r'\s*\((\d{4})\)\s*$', '', t)
    t = re.sub(r"\s*\((qissa|roman|hikoya|ertak|qissalar|hikoyalar|ertaklar|doston|qissa va hikoya|she'rlar)\)\s*$", '', t, flags=re.I)
    return t.strip()

books = []
seen = set()
for x in d:
    if x.get('magic') != '%PDF-' or x['id'] in seen:
        continue
    seen.add(x['id'])
    t = x['title']; a = ''
    m = re.match(r"^([A-ZÀ-ŽА-Я][^.]{2,40}?)\. (.+)$", t)
    if m and x['id'] not in NOAUTH and len(m.group(1).split()) <= 4:
        a, t = m.group(1), m.group(2)
    t = clean(t)
    if x['id'] in FIX:
        a, t = FIX[x['id']]
    b = {
        'id': 'z' + x['id'], 'g': x['g'], 'title': typo(t), 'author': typo(a),
        'pages': x.get('pages') or 0, 'mb': round(x['size'] / 1048576, 1),
        'src': x['final'], 'file': x['url'],
        'dl': (zi.get(x['id']) or {}).get('dl', 0),
        'cover': bool(x.get('cover'))
    }
    books.append(b)

# Faqat rangli (haqiqiy) muqovalar olinadi; oq-qora skaner sahifalari o'rniga ilova o'zi muqova chizadi
from PIL import Image, ImageStat
shutil.rmtree('public/covers', ignore_errors=True)
os.makedirs('public/covers', exist_ok=True)
for b in books:
    f = os.path.join(src, 'covers', b['id'][1:] + '.jpg')
    if b['cover'] and os.path.exists(f):
        im = Image.open(f).convert('RGB').resize((60, 84))
        sat = ImageStat.Stat(im.convert('HSV')).mean[1]
        b['cover'] = sat >= 40
        if b['cover']:
            shutil.copy(f, 'public/covers/' + b['id'] + '.jpg')
    else:
        b['cover'] = False

order = {'k35': 0, 'e57': 1, 'h710': 2, 's1014': 3}
books.sort(key=lambda b: (order[b['g']], -b['dl']))
json.dump({'version': int(time.time()), 'source': 'Ziyouz.com kutubxonasi', 'books': books},
          open('public/catalog.json', 'w'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print(len(books), Counter(b['g'] for b in books))
