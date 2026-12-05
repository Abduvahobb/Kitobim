# Ingliz (Project Gutenberg) va rus (Vikiteka) tilidagi bolalar kitoblari — mualliflik huquqidan chiqqan
import requests, re, json, os, html
S=requests.Session(); S.headers['User-Agent']='Sahifam/1.0 (bolalar kitob ilovasi)'
os.makedirs('out/tillar',exist_ok=True)
EN={11:"Alice's Adventures in Wonderland|Lewis Carroll|h710",16:"Peter Pan|J. M. Barrie|h710",236:"The Jungle Book|Rudyard Kipling|h710",
120:"Treasure Island|Robert Louis Stevenson|s1014",55:"The Wonderful Wizard of Oz|L. Frank Baum|h710",2591:"Grimms' Fairy Tales|Brothers Grimm|e57",
1597:"Andersen's Fairy Tales|Hans Christian Andersen|e57",19994:"Aesop's Fables|Aesop|e57",271:"Black Beauty|Anna Sewell|h710",
113:"The Secret Garden|Frances Hodgson Burnett|s1014",500:"The Adventures of Pinocchio|Carlo Collodi|h710",289:"The Wind in the Willows|Kenneth Grahame|h710",
2781:"Just So Stories|Rudyard Kipling|e57",74:"The Adventures of Tom Sawyer|Mark Twain|s1014",1448:"Heidi|Johanna Spyri|h710",
1874:"The Railway Children|E. Nesbit|h710",17396:"The Tale of Peter Rabbit|Beatrix Potter|k35",14838:"The Tale of Peter Rabbit (illustrated)|Beatrix Potter|k35"}
res=[]
for gid,meta in EN.items():
    t,a,g=meta.split('|')
    try:
        r=S.get(f'https://www.gutenberg.org/cache/epub/{gid}/pg{gid}.txt',timeout=120); r.encoding='utf-8'; x=r.text
        s=re.search(r'\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG.*?\*\*\*',x); e=re.search(r'\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG',x)
        if s: x=x[s.end():e.start() if e else None]
        paras=[re.sub(r'\s+',' ',p).strip() for p in re.split(r'\n\s*\n',x)]
        body='\n\n'.join(p for p in paras if p)
        if len(body)<3000: raise Exception('qisqa')
        open(f'out/tillar/en{gid}.txt','w').write(body); res.append({'id':f'en{gid}','title':t,'author':a,'g':g,'lang':'en','chars':len(body)}); print('ok en',gid,len(body),flush=True)
    except Exception as ex: print('XATO en',gid,ex,flush=True)
RU=[("Сказка о рыбаке и рыбке (Пушкин)","Сказка о рыбаке и рыбке","Александр Пушкин","e57"),
("Сказка о царе Салтане (Пушкин)","Сказка о царе Салтане","Александр Пушкин","e57"),
("Сказка о мёртвой царевне и о семи богатырях (Пушкин)","Сказка о мёртвой царевне и о семи богатырях","Александр Пушкин","e57"),
("Сказка о золотом петушке (Пушкин)","Сказка о золотом петушке","Александр Пушкин","e57"),
("Сказка о попе и о работнике его Балде (Пушкин)","Сказка о попе и о работнике его Балде","Александр Пушкин","e57"),
("Кавказский пленник (Толстой)","Кавказский пленник","Лев Толстой","s1014"),
("Филипок (Толстой)","Филипок","Лев Толстой","k35"),
("Каштанка (Чехов)","Каштанка","Антон Чехов","h710"),
("Белый пудель (Куприн)","Белый пудель","Александр Куприн","h710"),
("Мальчик у Христа на ёлке (Достоевский)","Мальчик у Христа на ёлке","Фёдор Достоевский","h710"),
("Тёплый хлеб (Паустовский)","Тёплый хлеб","Константин Паустовский","h710"),
("Конёк-Горбунок (Ершов)","Конёк-Горбунок","Пётр Ершов","e57"),
("Аленький цветочек (Аксаков)","Аленький цветочек","Сергей Аксаков","e57"),
("Чёрная курица, или Подземные жители (Погорельский)","Чёрная курица, или Подземные жители","Антоний Погорельский","h710")]
for page,t,a,g in RU:
    try:
        r=S.get('https://ru.wikisource.org/w/api.php',params={'action':'parse','page':page,'prop':'text','format':'json','redirects':1},timeout=60).json()
        h=r['parse']['text']['*']
        h=re.sub(r'<(sup|table|style|script)[^>]*>.*?</\1>','',h,flags=re.S)
        h=re.sub(r'<br\s*/?>','\n',h); h=re.sub(r'</p>|</div>|</dd>','\n\n',h)
        x=html.unescape(re.sub(r'<[^>]+>','',h))
        x=re.sub(r'\[\d+\]','',x); paras=[re.sub(r'[ \t]+',' ',p).strip() for p in re.split(r'\n\s*\n',x)]
        body='\n\n'.join(p for p in paras if p and not p.startswith('Источник'))
        if len(body)<1500: raise Exception('qisqa %d'%len(body))
        rid='ru%d'%(len(res)+1)
        open(f'out/tillar/{rid}.txt','w').write(body); res.append({'id':rid,'title':t,'author':a,'g':g,'lang':'ru','chars':len(body)}); print('ok ru',t,len(body),flush=True)
    except Exception as ex: print('XATO ru',page,ex,flush=True)
json.dump(res,open('out/tillar/meta.json','w'),ensure_ascii=False,indent=0)
