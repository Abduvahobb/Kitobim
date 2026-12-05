import requests, re, os, json, subprocess, sys, time, hashlib
sys.path.insert(0,'tools'); from tanlov import G
S=requests.Session(); S.headers['User-Agent']='Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile'
d={x['id']:x for x in json.load(open('out/ziyouz.json'))}
os.makedirs('out/covers',exist_ok=True); os.makedirs('/tmp/pdf',exist_ok=True)
res=[]; bad=[]
for g,ids in G.items():
    for i in ids:
        x=d.get(str(i))
        if not x: bad.append((i,'topilmadi')); continue
        f=f'/tmp/pdf/{i}.bin'
        try:
            r=S.get(x['url'],timeout=300,stream=True,allow_redirects=True)
            with open(f,'wb') as o:
                for ch in r.iter_content(1<<16): o.write(ch)
            head=open(f,'rb').read(8); sz=os.path.getsize(f)
            info={'id':str(i),'g':g,'title':x['title'],'url':x['url'],'final':r.url,'ct':r.headers.get('content-type',''),
                  'cd':r.headers.get('content-disposition',''),'size':sz,'magic':head[:5].decode('latin1')}
            if head[:5]==b'%PDF-':
                p=subprocess.run(['pdfinfo',f],capture_output=True,text=True).stdout
                m=re.search(r'Pages:\s+(\d+)',p); info['pages']=int(m.group(1)) if m else 0
                subprocess.run(['pdftoppm','-f','1','-l','1','-scale-to','360','-jpeg','-jpegopt','quality=72',f,f'/tmp/c{i}'],capture_output=True,timeout=120)
                c=[z for z in os.listdir('/tmp') if z.startswith(f'c{i}-') or z==f'c{i}-1.jpg']
                if c: os.replace('/tmp/'+c[0],f'out/covers/{i}.jpg'); info['cover']=True
            res.append(info); print(g,i,info['magic'],sz,info.get('pages'),flush=True)
        except Exception as e:
            bad.append((i,str(e))); print('ERR',i,e,flush=True)
        try: os.remove(f)
        except: pass
json.dump({'books':res,'bad':bad},open('out/tanlov.json','w'),ensure_ascii=False,indent=0)
print('ok',len(res),'bad',len(bad))
