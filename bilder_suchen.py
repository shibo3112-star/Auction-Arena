"""Find freely licensed Commons image suggestions; download only approved rows."""
import csv, json, pathlib, urllib.request, urllib.parse, time, html, re, sys
ROOT=pathlib.Path(__file__).resolve().parent
REPORT=ROOT/'Bildvorschlaege.csv'
FIELDS=['Kategorie','Name','Bildpfad','Unterkategorie','Datei','URL','Quelle','Lizenz','LizenzURL','Autor','Freigabe']
UA='AuctionArenaImageReview/1.0 (manual local image review; https://shibo3112-star.github.io/Auction-Arena/)'
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':UA}),timeout=30) as r: return r.read()
def api(params):
    return json.loads(get('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(params,format='json'))))
def clean(s): return html.unescape(re.sub('<[^>]+>','',s or '')).strip()
def search(row):
    name=row['Name']; cat=row['Kategorie']; sub=row.get('Unterkategorie','')
    q='"'+name.replace('"','')+'" '+({'NBA All-Time':'basketball','Fußball All-Time':'football'}.get(cat,sub or ''))
    data=api(dict(action='query',generator='search',gsrsearch=q,gsrnamespace=6,gsrlimit=5,prop='imageinfo',iiprop='url|extmetadata|mime',iiurlwidth=480,iiextmetadatafilter='LicenseShortName|LicenseUrl|Artist|Credit|Restrictions'))
    for p in sorted(data.get('query',{}).get('pages',{}).values(),key=lambda x:x.get('index',999)):
        i=p.get('imageinfo',[{}])[0]; m=i.get('extmetadata',{}); v=lambda k:clean(m.get(k,{}).get('value',''))
        lic=v('LicenseShortName')
        if not (lic in ('Public domain','CC0') or re.fullmatch(r'CC BY(?:-SA)? [1-4]\.0',lic)) or v('Restrictions') or i.get('mime') not in ('image/jpeg','image/png','image/webp'): continue
        return dict(Datei=p['title'],URL=i.get('thumburl',i.get('url','')),Quelle=i.get('descriptionurl',''),Lizenz=lic,LizenzURL=v('LicenseUrl'),Autor=v('Artist') or v('Credit'),Freigabe='')
    return {}
def scan():
    old={}
    if REPORT.exists():
        with REPORT.open(encoding='utf-8-sig',newline='') as f: old={r['Bildpfad']:r for r in csv.DictReader(f,delimiter=';') if r.get('URL')}
    with (ROOT/'Bildliste.csv').open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f,delimiter=';'))
    with REPORT.open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,FIELDS,delimiter=';'); w.writeheader()
        for n,r in enumerate(rows,1):
            try:
                if r['Bildpfad'] in old: result=old[r['Bildpfad']]
                else: result=search(r); time.sleep(1)
                w.writerow(dict(r,**result)); f.flush(); print(n,len(rows),r['Name'],result.get('Lizenz','kein Treffer'),flush=True)
            except Exception as e:
                w.writerow(r); f.flush(); print(r['Name'],e,flush=True); time.sleep(5)
def download():
    from PIL import Image
    import io
    with REPORT.open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f,delimiter=';'))
    credits=[]
    for r in rows:
        if r['Freigabe'].strip().lower() not in ('ja','yes','1') or not r['URL']: continue
        if not r['URL'].startswith('https://upload.wikimedia.org/'): continue
        dest=(ROOT/r['Bildpfad']).resolve()
        if not dest.is_relative_to(ROOT/'images'): continue
        try:
            if dest.exists():
                credits.append(r); continue
            im=Image.open(io.BytesIO(get(r['URL']))).convert('RGB'); im.thumbnail((480,480)); dest.parent.mkdir(parents=True,exist_ok=True); im.save(dest,'JPEG',quality=85)
            credits.append(r); print('OK',r['Name']); time.sleep(1)
        except Exception as e: print(r['Name'],e)
    (ROOT/'bildnachweise.html').write_text('<!doctype html><meta charset=utf-8><title>Bildnachweise</title><h1>Bildnachweise</h1>'+''.join('<p>'+ ' · '.join(html.escape(r[k]) for k in ('Name','Datei','Autor','Lizenz'))+' · <a href="'+html.escape(r['Quelle'],quote=True)+'">Quelle</a> · <a href="'+html.escape(r['LizenzURL'],quote=True)+'">Lizenz</a> · verkleinert / JPEG</p>' for r in credits),encoding='utf-8')
if __name__=='__main__': download() if '--download' in sys.argv else scan()
