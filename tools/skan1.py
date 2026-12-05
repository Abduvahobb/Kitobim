import requests, re, os, json
from urllib.parse import urljoin
S=requests.Session(); S.headers['User-Agent']='Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile'
os.makedirs('out',exist_ok=True)
def get(u):
    r=S.get(u,timeout=60); return r.text
u='https://n.ziyouz.com/kutubxona/category/17-bolalar-kutubxonasi'
h=get(u); open('out/cat17.html','w').write(h)
links=sorted(set(urljoin(u,x) for x in re.findall(r'href="([^"]+)"',h)))
open('out/cat17-links.txt','w').write('\n'.join(links))
cand=[l for l in links if '/kutubxona/' in l and '/category/' not in l]
for i,l in enumerate(cand[:4]):
    try: open(f'out/item{i}.html','w').write(l+'\n'+get(l))
    except Exception as e: print(l,e)
h2=get(u+'?start=20'); open('out/cat17-p2.html','w').write(h2)
print(len(links),len(cand))
