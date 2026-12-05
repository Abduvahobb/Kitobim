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
                # Matn qatlami: yozuvni aniqlash (kirill/lotin) va lotinchaga o'girish uchun
                os.makedirs('out/text',exist_ok=True)
                subprocess.run(['pdftotext','-enc','UTF-8',f,f'out/text/{i}.txt'],capture_output=True,timeout=300)
                try:
                    tx=open(f'out/text/{i}.txt',encoding='utf-8',errors='ignore').read()
                except Exception: tx=''
                cyr=sum(1 for ch in tx if '\u0400'<=ch<='\u04FF'); lat=sum(1 for ch in tx if 'a'<=ch.lower()<='z')
                info['cyr']=cyr; info['lat']=lat; info['chars']=len(tx)
                # 1–3-betlardan eng "rasmli"sini muqova qilamiz
                subprocess.run(['pdftoppm','-f','1','-l','3','-scale-to','420','-jpeg','-jpegopt','quality=80',f,f'/tmp/c{i}'],capture_output=True,timeout=180)
                from PIL import Image, ImageStat
                best=None
                for z in sorted(os.listdir('/tmp')):
                    if z.startswith(f'c{i}-') and z.endswith('.jpg'):
                        gim=Image.open('/tmp/'+z).convert('L'); st=ImageStat.Stat(gim); sc=st.stddev[0]*(1.0 if st.mean[0]<245 else .3)
                        if best is None or sc>best[0]+8: best=(sc,z)
                if best:
                    os.replace('/tmp/'+best[1],f'out/covers/{i}.jpg'); info['cover']=True; info['cpage']=best[1]
                for z in os.listdir('/tmp'):
                    if z.startswith(f'c{i}-'): os.remove('/tmp/'+z)
            res.append(info); print(g,i,info['magic'],sz,info.get('pages'),flush=True)
        except Exception as e:
            bad.append((i,str(e))); print('ERR',i,e,flush=True)
        try: os.remove(f)
        except: pass
json.dump({'books':res,'bad':bad},open('out/tanlov.json','w'),ensure_ascii=False,indent=0)
print('ok',len(res),'bad',len(bad))
