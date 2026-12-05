import requests, re, os, json, html, time
S=requests.Session(); S.headers['User-Agent']='Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile'
os.makedirs('out',exist_ok=True)
CATS={17:'bolalar-kutubxonasi',12:'jahon-xalqlari-og-zaki-ijodi',38:'o-zbek-xalq-og-zaki-ijodi',101:'o-zbek-xalq-og-zaki-ijodi',
14:'jahon-nasri',15:'jahon-she-riyati',79:'odobnoma',63:'alifbo',20:'axloq-odobga-oid-kitoblar',36:'hajviyot',
100:'badiiy-kitoblar',41:'o-zbek-nasri',7:'o-zbek-zamonaviy-she-riyati',39:'o-zbek-mumtoz-adabiyoti',21:'hikmatlar-xazinasi-aforizmlar',
26:'adabiy-antologiya-va-toplamlar',13:'sharq-mumtoz-adabiyoti',181:'balalar-adebiyati',90:'uzbekskaya-detskaya-literatura'}
res=[]
pat=re.compile(r'class="pd-float"><a class="" href="([^"]+)" >([^<]+)</a>(.*?)(?=class="pd-float"|$)',re.S)
for cid,slug in CATS.items():
    seen=set(); start=0
    while True:
        u=f'https://n.ziyouz.com/kutubxona/category/{cid}-{slug}?limit=100&start={start}'
        try: h=S.get(u,timeout=90).text
        except Exception as e: print('ERR',u,e); break
        new=0
        for href,title,rest in pat.findall(h):
            m=re.search(r'download=(\d+):([^&"]+)',href)
            if not m or m.group(1) in seen: continue
            seen.add(m.group(1)); new+=1
            size=re.search(r"pd-filesize-txt.{0,60}?pd-fl-m\\?'&gt;([^&]+)&lt;",rest)
            dl=re.search(r"pd-downloads-txt.{0,60}?pd-fl-m\\?'&gt;(\d+) x",rest)
            res.append({'cat':cid,'id':m.group(1),'slug':m.group(2),'title':html.unescape(title).strip(),
              'url':f'https://n.ziyouz.com/kutubxona/category/{cid}-{slug}?download={m.group(1)}:{m.group(2)}',
              'size':size.group(1) if size else '','dl':int(dl.group(1)) if dl else 0})
        print(cid,start,new,flush=True)
        if new==0: break
        start+=100; time.sleep(1)
json.dump(res,open('out/ziyouz.json','w'),ensure_ascii=False,indent=0)
print('jami',len(res))
