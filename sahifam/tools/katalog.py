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

# Muqovalar: rangli asl muqova bo'lsa — o'zi; oq-qora skaner bo'lsa — bo'lim rangida bo'yalgan (duotone) nusxasi
from PIL import Image, ImageStat, ImageOps
TONES = {'k35': ((120, 40, 0), (255, 240, 225)), 'e57': ((110, 15, 60), (255, 232, 242)),
         'h710': ((8, 60, 110), (228, 244, 255)), 's1014': ((40, 20, 110), (236, 232, 255))}
shutil.rmtree('public/covers', ignore_errors=True)
os.makedirs('public/covers', exist_ok=True)
for b in books:
    f = os.path.join(src, 'covers', b['id'][1:] + '.jpg')
    if not os.path.exists(f):
        b['cover'] = False; continue
    im = Image.open(f).convert('RGB')
    sat = ImageStat.Stat(im.resize((60, 84)).convert('HSV')).mean[1]
    # Matnli bet yoki deyarli bo'sh bet muqova bo'lmaydi — ilova o'zi chiroyli muqova chizadi
    gg = im.convert('L').resize((200, 280)); px = gg.load()
    rows = [sum(1 for xx in range(200) if px[xx, yy] < 120) / 200 for yy in range(280)]
    runs = sum(1 for k in range(280) if rows[k] > .03 and (k == 0 or rows[k - 1] <= .03))
    if sat < 40 and (runs >= 18 or sum(rows) / 280 < .012):
        b['cover'] = False; continue
    if sat < 40:
        g = ImageOps.autocontrast(im.convert('L'), cutoff=1)
        dark, light = TONES[b['g']]
        im = ImageOps.colorize(g, dark, light)
    w = 300; h = int(im.height * w / im.width)
    im.resize((w, h), Image.LANCZOS).save('public/covers/' + b['id'] + '.jpg', quality=78, optimize=True, progressive=True)
    b['cover'] = True

# Yozuv (kirill/lotin) va lotincha matn bor-yo'qligi (tools/lotin.py natijasi)
yoz = json.load(open('texts/yozuv.json')) if os.path.exists('texts/yozuv.json') else {}
for b in books:
    sc = yoz.get(b['id'][1:], '')
    b['script'] = sc if sc in ('kirill', 'lotin') else ''
    b['latin'] = os.path.exists('texts/' + b['id'] + '.txt')
    if b['latin']:
        b['tx'] = 'lat' if b['script'] == 'lotin' else 'tr'
    b['kind'] = 'pdf'

# EPUB'dan olingan toza matnlar va yangi (EPUB, audio) kitoblar
ex = json.load(open('texts/extra.json')) if os.path.exists('texts/extra.json') else {'match': {}, 'books': []}
for b in books:
    if b['id'][1:] in ex['match']:
        b['latin'] = True; b['tx'] = ex['match'][b['id'][1:]]
books += ex['books']
# Faqat lotin yozuvida o'qib bo'ladigan kitoblar (5 yoshli bola kirillni bilmaydi)
hidden = [b for b in books if b.get('kind') == 'pdf' and not b.get('latin') and b.get('script') != 'lotin']
books = [b for b in books if b not in hidden]
print('yashirildi (lotinchasi hali yo\'q):', len(hidden))

order = {'k35': 0, 'e57': 1, 'h710': 2, 's1014': 3}
books.sort(key=lambda b: (order[b['g']], b.get('kind') == 'audio', b.get('n', 0) if b.get('kind') == 'audio' else -b['dl']))
json.dump({'version': int(time.time()), 'source': 'Ziyouz.com kutubxonasi', 'books': books},
          open('public/catalog.json', 'w'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print(len(books), Counter(b['g'] for b in books))
