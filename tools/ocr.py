# Matni yo'q (skaner) kitoblarni tanib (OCR) matnga aylantiradi: o'zbek kirill + lotin
import json, os, subprocess, sys, requests, concurrent.futures as cf
shard, total = int(sys.argv[1]), int(sys.argv[2])
need = json.load(open('tools/ocr-need.json'))
books = {x['id']: x for x in json.load(open('out/tanlov.json'))['books']}
mine = [b for i, b in enumerate(need) if i % total == shard]
os.makedirs('ocr', exist_ok=True)
def page(args):
    png, = args
    try:
        r = subprocess.run(['tesseract', png, '-', '-l', 'uzb_cyrl+uzb', '--psm', '3'], capture_output=True, text=True, timeout=150,
                           env=dict(os.environ, OMP_THREAD_LIMIT='1'))
        out = r.stdout
    except Exception:
        out = ''
    try: os.remove(png)
    except Exception: pass
    return out
for bid in mine:
  try:
      x = books[bid]; d = f'/tmp/o{bid}'; os.makedirs(d, exist_ok=True)
      pdf = f'{d}/k.pdf'
      open(pdf, 'wb').write(requests.get(x['final'], timeout=600).content)
      n = min(x.get('pages') or 0, 400)
      subprocess.run(['pdftoppm', '-r', '150', '-gray', '-l', str(n), pdf, f'{d}/p'], capture_output=True, timeout=3000)
      pngs = sorted(f'{d}/{f}' for f in os.listdir(d) if f.endswith('.pgm') or f.endswith('.png'))
      with cf.ThreadPoolExecutor(4) as ex:
          txt = list(ex.map(page, [(p,) for p in pngs]))
      out = '\f'.join(txt)
      cyr = sum(1 for c in out if 'Ѐ' <= c <= 'ӿ'); lat = sum(1 for c in out if 'a' <= c.lower() <= 'z')
      open(f'ocr/{bid}.txt', 'w').write(out)
      json.dump({'cyr': cyr, 'lat': lat, 'pages': len(pngs)}, open(f'ocr/{bid}.json', 'w'))
      print(bid, len(pngs), cyr, lat, flush=True)
      subprocess.run(['rm', '-rf', d])

  except Exception as e:
    print('XATO', bid, e, flush=True)
