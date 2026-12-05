# EPUB (lotin) kitoblar matni va audio ertaklarning to'g'ridan-to'g'ri manzillari
import requests, re, json, os, zipfile, io, html
from html.parser import HTMLParser
S=requests.Session(); S.headers['User-Agent']='Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile'
d=json.load(open('out/royxat2.json'))
os.makedirs('out/epub',exist_ok=True)
K=re.compile(r"ertak|bola|shum|sarguzasht|robinzon|tom soyer|gulliver|xazina|maugli|pinokkio|bilmasvoy|karlson|alisa|shahzoda|chol va|vern|tven|defo|kipling|andersen|grimm|london|stivenson|dyuma|doyl|sherlok|ekzyuperi|lindgren|nosov|rodari|kerroll|kollodi|aytmatov|hoshimov|to'xtaboyev|qodiriy|cho'lpon|oybek|g'afur|avloniy|alpomish|topishmoq|she'rlar|masal|ezop|krilov|latifa|afandi|hikoya|qissa|osim|obidjon|nesin|chexov|tolstoy|pushkin|gogol|turgenev|hamid olimjon|zulfiya|quddus|po'lat|mo'min",re.I)
class T(HTMLParser):
    def __init__(s): super().__init__(); s.o=[]; s.skip=0
    def handle_starttag(s,t,a):
        if t in('script','style'): s.skip+=1
        if t in('p','div','br','h1','h2','h3','li'): s.o.append('\n\n')
    def handle_endtag(s,t):
        if t in('script','style'): s.skip-=1
    def handle_data(s,x):
        if not s.skip: s.o.append(x)
meta={}
for x in d:
    if x['cat']!=171 or not K.search(x['title']): continue
    try:
        r=S.get(x['url'],timeout=300); b=r.content
        if b[:2]!=b'PK': meta[x['id']]={'err':'not zip','ct':r.headers.get('content-type')}; continue
        z=zipfile.ZipFile(io.BytesIO(b))
        opf=[n for n in z.namelist() if n.endswith('.opf')]
        order=[]
        if opf:
            o=z.read(opf[0]).decode('utf-8','ignore'); base=opf[0].rsplit('/',1)[0]+'/' if '/' in opf[0] else ''
            man=dict(re.findall(r'<item[^>]*id="([^"]+)"[^>]*href="([^"]+)"',o))
            man.update({k:v for v,k in re.findall(r'<item[^>]*href="([^"]+)"[^>]*id="([^"]+)"',o)})
            order=[base+man[i] for i in re.findall(r'<itemref[^>]*idref="([^"]+)"',o) if i in man]
        if not order: order=sorted(n for n in z.namelist() if n.endswith(('.html','.xhtml','.htm')))
        parts=[]
        for n in order:
            try:
                p=T(); p.feed(z.read(n).decode('utf-8','ignore')); parts.append(''.join(p.o))
            except KeyError: pass
        t=html.unescape('\n\n'.join(parts)); t=re.sub(r'[ \t\xa0]+',' ',t); t=re.sub(r'\n\s*\n+','\n\n',t).strip()
        cyr=sum(1 for c in t if 'Ѐ'<=c<='ӿ'); lat=sum(1 for c in t if 'a'<=c.lower()<='z')
        open(f"out/epub/{x['id']}.txt",'w').write(t)
        meta[x['id']]={'title':x['title'],'chars':len(t),'cyr':cyr,'lat':lat,'dl':x['dl'],'url':x['url'],'final':r.url}
        print(x['id'],len(t),cyr,lat,flush=True)
    except Exception as e:
        meta[x['id']]={'err':str(e)}
json.dump(meta,open('out/epub/meta.json','w'),ensure_ascii=False,indent=0)
# Audio
aud={}
for x in d:
    if x['cat'] not in (223,51): continue
    try:
        r=S.head(x['url'],timeout=60,allow_redirects=True)
        aud[x['id']]={'title':x['title'],'cat':x['cat'],'final':r.url,'ct':r.headers.get('content-type'),'len':int(r.headers.get('content-length') or 0),'dl':x['dl'],'url':x['url']}
    except Exception as e: aud[x['id']]={'err':str(e),'title':x['title']}
json.dump(aud,open('out/audio.json','w'),ensure_ascii=False,indent=0)
print('audio',len(aud))
