# 15 ta shubhali darslikni tekshirish: mavjudligi, hajmi, sahifalar soni, oxirgi sahifa matni
import json, subprocess, os, requests
S=requests.Session(); S.headers['User-Agent']='Mozilla/5.0 Darsligim-tekshiruv'
L=json.load(open('tools/tekshir15.json')); res=[]
def info(url, name):
    r={'url':url}
    try:
        g=S.get(url,timeout=300,stream=True); r['http']=g.status_code
        if g.status_code!=200: return r
        with open(name,'wb') as f:
            for ch in g.iter_content(1<<20): f.write(ch)
        r['size']=os.path.getsize(name)
        p=subprocess.run(['pdfinfo',name],capture_output=True,text=True).stdout
        r['pages']=int([l for l in p.splitlines() if l.startswith('Pages:')][0].split()[1]) if 'Pages:' in p else None
        if r['pages']:
            t=subprocess.run(['pdftotext','-f',str(r['pages']),'-l',str(r['pages']),name,'-'],capture_output=True,text=True).stdout
            r['oxirgi_bet']=' '.join(t.split())[:200]
            t=subprocess.run(['pdftotext','-f','1','-l','3',name,'-'],capture_output=True,text=True).stdout
            r['bosh']=' '.join(t.split())[:300]
    except Exception as e: r['xato']=str(e)[:200]
    return r
for o in L:
    x={'id':o['id'],'title':o['title'],'ilovada':info(o['app'],'a.pdf')}
    if o['infoedu']: x['infoedu']=info(o['infoedu'],'b.pdf')
    res.append(x); print(json.dumps(x,ensure_ascii=False)[:600],flush=True)
os.makedirs('out',exist_ok=True); json.dump(res,open('out/tekshir15-natija.json','w'),ensure_ascii=False,indent=1)
