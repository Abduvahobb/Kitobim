import requests, re, json, html, time, os
S=requests.Session(); S.headers['User-Agent']='Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile'
CATS={105:'android-uchun-kitoblar',171:'e-readerlar-uchun-epub-kitoblar',103:'turli-mavzudagi-kitoblar',100:'badiiy-kitoblar',101:'o-zbek-xalq-og-zaki-ijodi',
      3:'ziyouz-com-mobil-kutubxonasi',51:'ertaklar',223:'bolalik-kunlarimda-uz',50:'ibratli-hikoyatlar',47:'hikoyalar'}
pat=re.compile(r'class="pd-float"><a class="" href="([^"]+)" >([^<]+)</a>(.*?)(?=class="pd-float"|$)',re.S)
res=[]
for cid,slug in CATS.items():
    seen=set(); start=0
    while True:
        h=S.get(f'https://n.ziyouz.com/kutubxona/category/{cid}-{slug}?limit=100&start={start}',timeout=90).text
        new=0
        for href,title,rest in pat.findall(h):
            m=re.search(r'download=(\d+):([^&"]+)',href)
            if not m or m.group(1) in seen: continue
            seen.add(m.group(1)); new+=1
            dl=re.search(r"pd-downloads-txt.{0,60}?pd-fl-m\\?'&gt;(\d+) x",rest)
            ext=re.search(r"mime/16/icon-(\w+)\.png",rest)
            res.append({'cat':cid,'id':m.group(1),'title':html.unescape(title).strip(),'url':f'https://n.ziyouz.com/kutubxona/category/{cid}-{slug}?download={m.group(1)}:{m.group(2)}','dl':int(dl.group(1)) if dl else 0})
        print(cid,start,new,flush=True)
        if new==0: break
        start+=100; time.sleep(1)
os.makedirs('out',exist_ok=True)
json.dump(res,open('out/royxat2.json','w'),ensure_ascii=False,indent=0)
