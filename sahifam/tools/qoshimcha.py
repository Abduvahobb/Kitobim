# EPUB (toza matn) va ovozli ertaklarni katalogga qo'shish uchun tayyorlaydi -> texts/extra.json
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
src = sys.argv[1]
from lotin import cyr2lat  # noqa
m = json.load(open(os.path.join(src, 'boyit/epub/meta.json')))
aud = json.load(open(os.path.join(src, 'boyit/audio.json')))

# EPUB -> mavjud PDF kitob (lotincha toza matn sifatida)
MATCH = {'8458': '207', '8625': '253', '8626': '254', '8627': '255', '8628': '256', '8635': '258', '8662': '3982',
         '8665': '3983', '8667': '3984', '8669': '3985', '8671': '3986', '8674': '3988', '8676': '3989', '8682': '3993',
         '8684': '3994', '8696': '262', '8701': '4003', '8759': '4052', '8762': '4060', '8767': '283', '8768': '284',
         '8471': '351'}
# Faqat EPUB bo'lgan yangi kitoblar: id -> (bo'lim, muallif, nom)
NEW = {
    '8798': ('e57', '', 'O‘zbek xalq ertaklari'),
    '8510': ('h710', 'Abulqosim Mamarasulov', 'Alibek va qirq do‘stining sarguzashtlari'),
    '8514': ('h710', 'Abulqosim Mamarasulov', 'Barlos qishlog‘ining zumrad tonglari'),
    '8512': ('h710', 'Abulqosim Mamarasulov', 'Barlos qishlog‘ining oydin kechalari'),
    '8624': ('h710', 'Anvar Obidjon', 'Bezgakshamol-2'),
    '8697': ('h710', 'Erkin A’zam', 'Chapaklar yoki chalpaklar mamlakati'),
    '8472': ('s1014', 'Abdulla Qodiriy', 'Uloqda (hikoyalar)'),
    '8469': ('s1014', 'Abdulla Qodiriy', 'Mehrobdan chayon'),
    '8452': ('s1014', 'Abdulhamid Cho‘lpon', 'Kecha va kunduz'),
    '8455': ('s1014', 'Abdulhamid Cho‘lpon', 'Yana oldim sozimni (she’rlar)'),
    '8535': ('s1014', 'Aleksandr Pushkin', 'Tanlangan asarlar'),
    '8617': ('s1014', 'Anvar Javlonov', 'Tog‘ burguti'),
    '8672': ('s1014', 'Chingiz Aytmatov', 'Hikoyalar'),
    '8680': ('s1014', 'Chingiz Aytmatov', 'Sarvqomat dilbarim'),
    '8706': ('s1014', 'Hamid Olimjon', 'Tanlangan asarlar'),
    '8719': ('s1014', 'Anton Chexov', 'Hikoyalar'),
    '8727': ('s1014', 'Jek London', 'Hikoyalar'),
    '8728': ('s1014', 'Konstantin Paustovskiy', 'Hikoyalar'),
    '8729': ('s1014', 'Mark Tven', 'Hikoyalar'),
    '8732': ('s1014', 'Nodar Dumbadze', 'Hikoyalar'),
    '8733': ('s1014', 'O. Genri', 'Hikoyalar'),
    '8742': ('s1014', 'Umar Sayfiddin', 'Hikoyalar'),
    '8807': ('s1014', 'Pirimqul Qodirov', 'Erk'),
    '8836': ('s1014', 'Sadriddin Ayniy', 'Sudxo‘rning o‘limi'),
    '8842': ('s1014', 'Saida Zunnunova', 'Hikoyalar'),
    '8849': ('s1014', 'Sobir O‘nar', 'Bibisora'),
    '8837': ('s1014', 'Said Ahmad', 'G‘ildirak'),
}

def text_of(eid):
    t = open(os.path.join(src, 'boyit/epub', eid + '.txt'), encoding='utf-8').read()
    x = m[eid]
    if x['cyr'] > x['lat']:
        return cyr2lat(t), 'tr2'
    return t.replace("'", '‘').replace('`', '‘'), 'lat'

os.makedirs('texts', exist_ok=True)
extra = {'match': {}, 'books': []}
for eid, pid in MATCH.items():
    if eid in m and m[eid].get('chars', 0) > 2000:
        t, tx = text_of(eid)
        open(f'texts/z{pid}.txt', 'w', encoding='utf-8').write(t)
        extra['match'][pid] = tx
for eid, (g, a, title) in NEW.items():
    if eid not in m or m[eid].get('chars', 0) < 2000:
        continue
    t, tx = text_of(eid)
    open(f'texts/e{eid}.txt', 'w', encoding='utf-8').write(t)
    extra['books'].append({'id': 'e' + eid, 'g': g, 'title': title, 'author': a, 'kind': 'text', 'tx': tx,
                           'latin': True, 'dl': m[eid].get('dl', 0), 'pages': 0, 'mb': 0, 'cover': False,
                           'chars': len(t)})
# Ovozli ertaklar
for aid, x in aud.items():
    if x.get('ct') != 'audio/mpeg':
        continue
    t = x['title']
    num = re.match(r'^(\d+)\.\s*', t)
    t2 = re.sub(r'^\d+\.\s*', '', t)
    age = re.search(r'\((\d+)\+\)', t2)
    t2 = re.sub(r'\s*\(\d+\+\)', '', t2).replace("'", '‘')
    g = 'k35' if x['cat'] == 51 else ('s1014' if age and int(age.group(1)) >= 12 else 'h710' if age else 'e57')
    extra['books'].append({'id': 'a' + aid, 'g': g, 'title': t2, 'author': '', 'kind': 'audio', 'audio': x['final'],
                           'mb': round(x.get('len', 0) / 1048576, 1), 'dl': x.get('dl', 0), 'cover': False,
                           'n': int(num.group(1)) if num else 9999})
# Ingliz va rus tilidagi kitoblar (mualliflik huquqidan chiqqan)
JUNKRU = re.compile(r'редакци|Википроект|Википеди|Фото, аудио|^ ?Данные|Цитаты и|См\.\s*также|Энциклопеди|Лаборатория|дореформенной')
tm = os.path.join(src, 'tillar/meta.json')
if os.path.exists(tm):
    for x in json.load(open(tm)):
        if x['id'] in ('en17396', 'en2142'):
            continue
        fid = x['id']
        if x['lang'] == 'ru':
            # Vikiteka qidiruvi ba'zan boshqa sahifani topadi: muallif familiyasi mos kelmasa tashlaymiz
            pg = x.get('page', '')
            if x['author'].split()[-1] not in pg or re.search(r'Примечан|Помета|/|Басни', pg):
                continue
            import hashlib
            x = dict(x, id='rw' + hashlib.md5(pg.encode()).hexdigest()[:6])
        t = open(os.path.join(src, 'tillar', fid + '.txt'), encoding='utf-8').read()
        paras = [p for p in t.split('\n\n') if not re.match(r'^\s*\[Illustration', p) and not p.startswith('Produced by') and not JUNKRU.search(p)]
        t = '\n\n'.join(paras)
        open(f"texts/{x['id']}.txt", 'w', encoding='utf-8').write(t)
        title = x['title'].replace(' (illustrated)', '')
        extra['books'].append({'id': x['id'], 'g': x['g'], 'title': title, 'author': x['author'], 'kind': 'text', 'tx': 'lat',
                               'lang': x['lang'], 'latin': True, 'dl': 0, 'pages': 0, 'mb': 0, 'cover': False, 'chars': len(t)})
json.dump(extra, open('texts/extra.json', 'w'), ensure_ascii=False)
from collections import Counter
print('match', len(extra['match']), 'new', Counter((b['kind'], b['g']) for b in extra['books']))
