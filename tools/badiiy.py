# Badiiy adabiyot katalogini (public/fiction.json) yasaydi.
# Faqat O'zbekistonda jamoat mulki bo'lgan asarlar (muallif vafotidan 50 yil o'tgan):
#  - o'zbekcha: wikisource.org dagi "Author-PD-Uzbekistan" mualliflari (tools/badiiy-manba.json — ularning sahifalaridan olingan ro'yxat)
#  - ruscha: ru.wikisource.org dagi klassik asarlar
#  - inglizcha: Project Gutenberg
# Matnlar ilovaga joylanmaydi: o'quvchi kitobni ochganda telefoni manbadan oladi va o'zida saqlaydi.
import json, re, datetime
S = json.load(open('tools/badiiy-manba.json'))
COL = {'roman': '#7B2D26', 'drama': '#1F4E79', 'hikoya': '#2E6B4F', 'sher': '#6B3E7B', 'axloq': '#8A5A1F', 'tarjima': '#4A5A6A', 'ru': '#8B1E3F', 'en': '#22577A'}
books = []
def add(**b):
    b.setdefault('color', COL.get(b.get('genre'), '#555'))
    books.append(b)

def uz(author, died, short, sec, genre, title=None, limit=None, one=False):
    pages = S[author].get(sec, [])
    if limit: pages = pages[:limit]
    if one:
        for p in pages:
            add(id='uz-' + re.sub(r'[^a-z0-9]+', '-', p.lower()).strip('-'), title=p, author=author, authorShort=short, died=died,
                lang='uz', genre=genre, src='ws', page=p)
    else:
        add(id='uz-' + re.sub(r'[^a-z0-9]+', '-', (short + '-' + (title or sec)).lower()).strip('-'), title=title or sec, author=author, authorShort=short,
            died=died, lang='uz', genre=genre, src='ws', pages=pages)

Q, CH = 'Abdulla Qodiriy', 'Abdulhamid Choʻlpon'
uz(Q, 1938, 'Qodiriy', 'Romanlari', 'roman', one=True)
uz(CH, 1938, 'Choʻlpon', 'Romanlari', 'roman', one=True)
uz(Q, 1938, 'Qodiriy', 'Dramalari', 'drama', one=True)
uz(CH, 1938, 'Choʻlpon', 'Dramalari', 'drama', one=True)
uz(Q, 1938, 'Qodiriy', 'Hikoyalari', 'hikoya', title='Hikoyalar')
uz(CH, 1938, 'Choʻlpon', 'Hikoyalari', 'hikoya', title='Hikoyalar')
uz('Abdurauf Fitrat', 1938, 'Fitrat', 'Hikoyalari', 'hikoya', one=True)
uz('Botu', 1938, 'Botu', 'Hikoyalari', 'hikoya', title='Hikoyalar')
uz('Abdulla Avloniy', 1934, 'Avloniy', 'Asarlari', 'axloq', one=True)
# Tarjimalar: asl muallif ham, tarjimon ham jamoat mulki
tr = S[CH]['Tarjimasi']
chexov = [p for p in tr if p in ('Eski qo‘ra', 'Bitayotgan avlodning so‘nggi qizi', 'Eger', 'Vanka', 'Bo‘yinga osilgan Anna', 'Xunuk ish', 'G‘am', 'Xotin')]
add(id='uz-chexov-cholpon', title='Chexov hikoyalari', author='Anton Chexov (Choʻlpon tarjimasi)', authorShort='Chexov', died=1938, lang='uz', genre='tarjima', src='ws', pages=chexov)
tagor = [p for p in tr if p in ('Hoy yo‘lovchi qiz', 'Chiroqlar', 'Qog‘ozdan qayiqchalar', 'Oq bulutlar bilan to‘lqinlar', 'Ko‘ngilchanglik')]
add(id='uz-tagor-cholpon', title='Tagor sheʼrlari', author='Robindranat Tagor (Choʻlpon tarjimasi)', authorShort='Tagor', died=1941, lang='uz', genre='tarjima', src='ws', pages=tagor)
for p in S['Usmon Nosir'].get('Tajimasi', []):
    add(id='uz-' + re.sub(r'[^a-z0-9]+', '-', p.lower()).strip('-'), title=p, author=('Aleksandr Pushkin' if 'fontani' in p else 'Mixail Lermontov') + ' (Usmon Nosir tarjimasi)',
        authorShort='Pushkin' if 'fontani' in p else 'Lermontov', died=1944, lang='uz', genre='tarjima', src='ws', page=p)
# She'riy to'plamlar
for a, d, sh, sec, lim in [(CH, 1938, 'Choʻlpon', 'Sheʼrlari', 60), ('Hamid Olimjon', 1944, 'Hamid Olimjon', "Sher'lari", None),
                           ('Usmon Nosir', 1944, 'Usmon Nosir', "She'rlari", None), ('Elbek', 1939, 'Elbek', 'Sheʼrlari', None),
                           ('Abdurauf Fitrat', 1938, 'Fitrat', 'Sheʼrlari', None), ('Hamza Hakimzoda Niyoziy', 1929, 'Hamza', "She'rlari", None),
                           ('Abdulla Avloniy', 1934, 'Avloniy', "She'rlari", None), ('Isʼhoqxon Ibrat', 1937, 'Ibrat', "She'rlari", None),
                           ('Muhammadsharif Soʻfizoda', 1937, 'Soʻfizoda', "She'rlari", None)]:
    uz(a, d, sh, sec, 'sher', title='Sheʼrlar', limit=lim)
hz = S['Haziniy Xoʻqandiy']
add(id='uz-haziniy-sherlar', title='Gʻazallar va muxammaslar', author='Haziniy Xoʻqandiy', authorShort='Haziniy', died=1923, lang='uz', genre='sher', src='ws',
    pages=sum([hz.get(k, []) for k in ("G'azallari", "Murabba'lari", 'Muxammaslari', 'Musaddaslari')], []))

RU = [('Капитанская дочка (Пушкин)', 'Капитанская дочка', 'Пушкин', 1837, 'roman'), ('Дубровский (Пушкин)', 'Дубровский', 'Пушкин', 1837, 'roman'),
      ('Евгений Онегин (Пушкин)', 'Евгений Онегин', 'Пушкин', 1837, 'sher'), ('Повести покойного Ивана Петровича Белкина (Пушкин)', 'Повести Белкина', 'Пушкин', 1837, 'hikoya'),
      ('Сказка о рыбаке и рыбке (Пушкин)', 'Сказка о рыбаке и рыбке', 'Пушкин', 1837, 'sher'),
      ('Герой нашего времени (Лермонтов)', 'Герой нашего времени', 'Лермонтов', 1841, 'roman'), ('Мцыри (Лермонтов)', 'Мцыри', 'Лермонтов', 1841, 'sher'),
      ('Бородино (Лермонтов)', 'Бородино', 'Лермонтов', 1841, 'sher'), ('Тарас Бульба (Гоголь)', 'Тарас Бульба', 'Гоголь', 1852, 'roman'),
      ('Ревизор (Гоголь)', 'Ревизор', 'Гоголь', 1852, 'drama'), ('Мёртвые души (Гоголь)', 'Мёртвые души', 'Гоголь', 1852, 'roman'), ('Шинель (Гоголь)', 'Шинель', 'Гоголь', 1852, 'hikoya'),
      ('Муму (Тургенев)', 'Муму', 'Тургенев', 1883, 'hikoya'), ('Бежин луг (Тургенев)', 'Бежин луг', 'Тургенев', 1883, 'hikoya'), ('Ася (Тургенев)', 'Ася', 'Тургенев', 1883, 'hikoya'),
      ('Отцы и дети (Тургенев)', 'Отцы и дети', 'Тургенев', 1883, 'roman'), ('Горе от ума (Грибоедов)', 'Горе от ума', 'Грибоедов', 1829, 'drama'),
      ('Недоросль (Фонвизин)', 'Недоросль', 'Фонвизин', 1792, 'drama'), ('Гроза (Островский)', 'Гроза', 'Островский', 1886, 'drama'),
      ('Каштанка (Чехов)', 'Каштанка', 'Чехов', 1904, 'hikoya'), ('Хамелеон (Чехов)', 'Хамелеон', 'Чехов', 1904, 'hikoya'), ('Толстый и тонкий (Чехов)', 'Толстый и тонкий', 'Чехов', 1904, 'hikoya'),
      ('Кавказский пленник (Толстой)', 'Кавказский пленник', 'Толстой', 1910, 'hikoya'), ('После бала (Толстой)', 'После бала', 'Толстой', 1910, 'hikoya'),
      ('Детство (Толстой)', 'Детство', 'Толстой', 1910, 'roman'), ('Левша (Лесков)', 'Левша', 'Лесков', 1895, 'hikoya'),
      ('Бедные люди (Достоевский)', 'Бедные люди', 'Достоевский', 1881, 'roman'), ('Преступление и наказание (Достоевский)', 'Преступление и наказание', 'Достоевский', 1881, 'roman'),
      ('Слово о полку Игореве', 'Слово о полку Игореве', 'Древнерусская литература', 1200, 'sher')]
for page, title, a, d, g in RU:
    add(id='ru-' + str(len(books)), title=title, author=a, authorShort=a, died=d, lang='ru', genre=g, src='ruws', page=page, color=COL['ru'] if g != 'sher' else '#6B2C5B')
EN = [(1342, 'Pride and Prejudice', 'Jane Austen', 1817), (11, "Alice's Adventures in Wonderland", 'Lewis Carroll', 1898), (74, 'The Adventures of Tom Sawyer', 'Mark Twain', 1910),
      (76, 'Adventures of Huckleberry Finn', 'Mark Twain', 1910), (1661, 'The Adventures of Sherlock Holmes', 'Arthur Conan Doyle', 1930), (120, 'Treasure Island', 'R. L. Stevenson', 1894),
      (521, 'Robinson Crusoe', 'Daniel Defoe', 1731), (829, "Gulliver's Travels", 'Jonathan Swift', 1745), (730, 'Oliver Twist', 'Charles Dickens', 1870),
      (236, 'The Jungle Book', 'Rudyard Kipling', 1936), (16, 'Peter Pan', 'J. M. Barrie', 1937), (55, 'The Wonderful Wizard of Oz', 'L. Frank Baum', 1919),
      (84, 'Frankenstein', 'Mary Shelley', 1851), (46, 'A Christmas Carol', 'Charles Dickens', 1870), (103, 'Around the World in Eighty Days', 'Jules Verne', 1905),
      (271, 'Black Beauty', 'Anna Sewell', 1878), (113, 'The Secret Garden', 'F. H. Burnett', 1924), (45, 'Anne of Green Gables', 'L. M. Montgomery', 1942),
      (910, 'White Fang', 'Jack London', 1916), (215, 'The Call of the Wild', 'Jack London', 1916), (35, 'The Time Machine', 'H. G. Wells', 1946),
      (1260, 'Jane Eyre', 'Charlotte Brontë', 1855), (1400, 'Great Expectations', 'Charles Dickens', 1870), (514, 'Little Women', 'Louisa May Alcott', 1888),
      (2701, 'Moby Dick', 'Herman Melville', 1891), (1513, 'Romeo and Juliet', 'William Shakespeare', 1616), (1524, 'Hamlet', 'William Shakespeare', 1616)]
for gid, title, a, d in EN:
    add(id='en-' + str(gid), title=title, author=a, authorShort=a.split()[-1], died=d, lang='en', genre='drama' if a.endswith('Shakespeare') else 'roman', src='gut', gut=gid, color=COL['en'])
# Barcha mualliflar 1976 yildan oldin vafot etgan bo'lishi shart (O'zbekiston: 50 yil)
assert all(b['died'] <= 1975 for b in books), [b for b in books if b['died'] > 1975]
ids = [b['id'] for b in books]; assert len(ids) == len(set(ids))
json.dump({'version': 1, 'updated': datetime.date.today().isoformat(), 'rule': 'Muallif (va tarjimon) vafotidan 50 yil o‘tgan — O‘zbekistonda jamoat mulki',
           'books': books}, open('public/fiction.json', 'w'), ensure_ascii=False, indent=1)
from collections import Counter
print(len(books), Counter(b['lang'] for b in books), Counter(b['genre'] for b in books))
