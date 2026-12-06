# Ingliz (Project Gutenberg) va rus (Vikiteka) tilidagi bolalar kitoblari — mualliflik huquqidan chiqqan
import requests, re, json, os, html
S=requests.Session(); S.headers['User-Agent']='Sahifam/1.0 (bolalar kitob ilovasi)'
os.makedirs('out/tillar',exist_ok=True)
EN={11:"Alice's Adventures in Wonderland|Lewis Carroll|h710",16:"Peter Pan|J. M. Barrie|h710",236:"The Jungle Book|Rudyard Kipling|h710",
120:"Treasure Island|Robert Louis Stevenson|s1014",55:"The Wonderful Wizard of Oz|L. Frank Baum|h710",2591:"Grimms' Fairy Tales|Brothers Grimm|e57",
1597:"Andersen's Fairy Tales|Hans Christian Andersen|e57",19994:"Aesop's Fables|Aesop|e57",271:"Black Beauty|Anna Sewell|h710",
113:"The Secret Garden|Frances Hodgson Burnett|s1014",500:"The Adventures of Pinocchio|Carlo Collodi|h710",289:"The Wind in the Willows|Kenneth Grahame|h710",
2781:"Just So Stories|Rudyard Kipling|e57",74:"The Adventures of Tom Sawyer|Mark Twain|s1014",1448:"Heidi|Johanna Spyri|h710",
1874:"The Railway Children|E. Nesbit|h710",14838:"The Tale of Peter Rabbit|Beatrix Potter|k35",
45:"Anne of Green Gables|L. M. Montgomery|s1014",514:"Little Women|Louisa May Alcott|s1014",778:"Five Children and It|E. Nesbit|h710",
11757:"The Velveteen Rabbit|Margery Williams|k35",501:"The Story of Doctor Dolittle|Hugh Lofting|h710",1450:"Pollyanna|Eleanor H. Porter|h710",
146:"A Little Princess|Frances Hodgson Burnett|h710",902:"The Happy Prince and Other Tales|Oscar Wilde|e57",521:"Robinson Crusoe|Daniel Defoe|s1014",
103:"Around the World in Eighty Days|Jules Verne|s1014",164:"Twenty Thousand Leagues under the Sea|Jules Verne|s1014",829:"Gulliver's Travels|Jonathan Swift|s1014",
215:"The Call of the Wild|Jack London|s1014",910:"White Fang|Jack London|s1014",421:"Kidnapped|Robert Louis Stevenson|s1014",
708:"The Princess and the Goblin|George MacDonald|h710",12:"Through the Looking-Glass|Lewis Carroll|h710",
14220:"The Tale of the Flopsy Bunnies|Beatrix Potter|k35",15077:"The Tale of Mr. Jeremy Fisher|Beatrix Potter|k35",
14407:"The Tale of Benjamin Bunny|Beatrix Potter|k35",2142:"x|x|skip",
503:"The Blue Fairy Book|Andrew Lang|e57",540:"The Red Fairy Book|Andrew Lang|e57",32:"Herland|x|skip"}
res=[]
for gid,meta in EN.items():
    t,a,g=meta.split('|')
    if g=='skip': continue
    try:
        r=S.get(f'https://www.gutenberg.org/cache/epub/{gid}/pg{gid}.txt',timeout=120); r.encoding='utf-8'; x=r.text
        tl=re.search(r'Title:\s*(.+)',x)
        s=re.search(r'\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG.*?\*\*\*',x); e=re.search(r'\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG',x)
        if s: x=x[s.end():e.start() if e else None]
        paras=[re.sub(r'\s+',' ',p).strip() for p in re.split(r'\n\s*\n',x)]
        body='\n\n'.join(p for p in paras if p and not p.startswith('[Illustration') and not p.startswith('Produced by'))
        if len(body)<2500: raise Exception('qisqa')
        open(f'out/tillar/en{gid}.txt','w').write(body); res.append({'id':f'en{gid}','title':t,'author':a,'g':g,'lang':'en','chars':len(body),'gtitle':tl.group(1).strip() if tl else ''}); print('ok en',gid,t,'|',tl.group(1).strip() if tl else '',len(body),flush=True)
    except Exception as ex: print('XATO en',gid,ex,flush=True)
RU=[("Сказка о рыбаке и рыбке Пушкин","Сказка о рыбаке и рыбке","Александр Пушкин","e57"),
("Сказка о царе Салтане Пушкин","Сказка о царе Салтане","Александр Пушкин","e57"),
("Сказка о мёртвой царевне и о семи богатырях","Сказка о мёртвой царевне и о семи богатырях","Александр Пушкин","e57"),
("Сказка о золотом петушке","Сказка о золотом петушке","Александр Пушкин","e57"),
("Сказка о попе и о работнике его Балде","Сказка о попе и о работнике его Балде","Александр Пушкин","e57"),
("Руслан и Людмила Пушкин","Руслан и Людмила","Александр Пушкин","s1014"),
("Кавказский пленник Толстой","Кавказский пленник","Лев Толстой","s1014"),
("Филипок Толстой","Филипок","Лев Толстой","k35"),
("Лев и собачка Толстой","Лев и собачка","Лев Толстой","k35"),
("Акула Толстой","Акула","Лев Толстой","h710"),
("Прыжок Толстой","Прыжок","Лев Толстой","h710"),
("Косточка Толстой","Косточка","Лев Толстой","k35"),
("Каштанка Чехов","Каштанка","Антон Чехов","h710"),
("Белый пудель Куприн","Белый пудель","Александр Куприн","h710"),
("Чудесный доктор Куприн","Чудесный доктор","Александр Куприн","s1014"),
("Мальчик у Христа на ёлке","Мальчик у Христа на ёлке","Фёдор Достоевский","h710"),
("Конёк-Горбунок Ершов","Конёк-Горбунок","Пётр Ершов","e57"),
("Аленький цветочек Аксаков","Аленький цветочек","Сергей Аксаков","e57"),
("Чёрная курица или Подземные жители","Чёрная курица, или Подземные жители","Антоний Погорельский","h710"),
("Лягушка-путешественница Гаршин","Лягушка-путешественница","Всеволод Гаршин","k35"),
("Серая Шейка Мамин-Сибиряк","Серая Шейка","Дмитрий Мамин-Сибиряк","k35"),
("Городок в табакерке Одоевский","Городок в табакерке","Владимир Одоевский","e57"),
("Мороз Иванович Одоевский","Мороз Иванович","Владимир Одоевский","e57"),
("Слепой музыкант Короленко","Слепой музыкант","Владимир Короленко","s1014"),
("Дети подземелья Короленко","Дети подземелья","Владимир Короленко","s1014"),
("Муму Тургенев","Муму","Иван Тургенев","h710"),
("Бежин луг Тургенев","Бежин луг","Иван Тургенев","s1014"),
("Стрекоза и Муравей Крылов","Стрекоза и Муравей","Иван Крылов","k35"),
("Ворона и Лисица Крылов","Ворона и Лисица","Иван Крылов","k35"),
("Мартышка и Очки Крылов","Мартышка и Очки","Иван Крылов","k35"),
("Квартет Крылов басня","Квартет","Иван Крылов","k35"),
("Слон и Моська Крылов","Слон и Моська","Иван Крылов","k35"),
("Лебедь, Щука и Рак","Лебедь, Щука и Рак","Иван Крылов","k35"),
("Детство Толстой повесть","Детство","Лев Толстой","s1014"),
("Тарас Бульба Гоголь","Тарас Бульба","Николай Гоголь","s1014"),
("Ночь перед Рождеством Гоголь","Ночь перед Рождеством","Николай Гоголь","s1014")]
API='https://ru.wikisource.org/w/api.php'
import time
def wj(params):
    for k in range(5):
        time.sleep(2+k*4)
        r=S.get(API,params=params,timeout=60)
        try: return r.json()
        except Exception: print('  kutamiz',r.status_code,flush=True)
    raise Exception('javob yoq %d'%r.status_code)
JUNK=re.compile(r'редакци|Википроект|Википеди|Фото, аудио|^ ?Данные|Цитаты и|См\.\s*также|Энциклопеди|Лаборатория|дореформенной|Источник')
for q,t,a,g in RU:
    try:
        sr=wj({'action':'query','list':'search','srsearch':q,'srnamespace':0,'format':'json','srlimit':5})['query']['search']
        cand=[x['title'] for x in sr if 'ДО' not in x['title'] and '/' not in x['title']] or [x['title'] for x in sr]
        if not cand: raise Exception('topilmadi')
        page=cand[0]
        r=wj({'action':'parse','page':page,'prop':'text','format':'json','redirects':1})
        h=r['parse']['text']['*']
        h=re.sub(r'<(sup|table|style|script)[^>]*>.*?</\1>','',h,flags=re.S)
        h=re.sub(r'<br\s*/?>','\n',h); h=re.sub(r'</p>|</div>|</dd>|</h\d>','\n\n',h)
        x=html.unescape(re.sub(r'<[^>]+>','',h))
        x=re.sub(r'\[\d+\]','',x); paras=[re.sub(r'[ \t]+',' ',p).strip() for p in re.split(r'\n\s*\n',x)]
        body='\n\n'.join(p for p in paras if p and not JUNK.search(p))
        if len(body)<600: raise Exception('qisqa %d %s'%(len(body),page))
        rid='ru%d'%(len([z for z in res if z['lang']=='ru'])+1)
        open(f'out/tillar/{rid}.txt','w').write(body); res.append({'id':rid,'title':t,'author':a,'g':g,'lang':'ru','chars':len(body),'page':page}); print('ok ru',t,'<-',page,len(body),flush=True)
    except Exception as ex: print('XATO ru',q,ex,flush=True)
json.dump(res,open('out/tillar/meta.json','w'),ensure_ascii=False,indent=0)
print('jami',len(res))
