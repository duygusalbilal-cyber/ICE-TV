#!/usr/bin/env python3
"""ICE TV günlük güncelleme (yalnızca standart kütüphane).
  data/liste.json  elle seçilmiş channels.json + iptv-org Türkiye listesindeki güncel adresler
  data/epg.json    yayın akışı (önümüzdeki 30 saat)
Yayın adresleri denetlenir; çalışanlar başa alınır. Türkiye dışına kapalı yayınlar GitHub
sunucusundan açılmayabilir, bu yüzden hiçbir kanal burada silinmez; gizleme kararını uygulama verir."""
import gzip,json,re,sys,unicodedata,urllib.request,urllib.error
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime,timedelta,timezone
UA={'User-Agent':'Mozilla/5.0 (ICE-TV update)'}
EPG=['https://raw.githubusercontent.com/dearbulut/iptv/state/epg/tvplus-com-tr.xml.gz','https://epgshare01.online/epgshare01/epg_ripper_TR1.xml.gz','https://epgshare01.online/epgshare01/epg_ripper_TR3.xml.gz','https://iptv-epg.org/files/epg-tr.xml.gz','https://www.open-epg.com/files/turkey1.xml','https://www.open-epg.com/files/turkey2.xml','https://www.open-epg.com/files/turkey3.xml','https://www.open-epg.com/files/turkey4.xml']
# Ücretli platform kanalları otomatik eklenmez
UCRETLI=re.compile(r'bein|eurosport|tivibu|bbc first|cartoon network|disney|\bfx\b|babytv|persiana|s sport|movie',re.I)
KAT={'General':'Ulusal','News':'Haber','Sports':'Spor','Music':'Müzik','Entertainment':'Eğlence','Religious':'Dini','Kids':'Çocuk','Animation':'Çocuk','Lifestyle':'Yaşam','Culture':'Kültür Sanat','Education':'Eğitim','Business':'Ekonomi','Travel':'Yaşam','Movies':'Sinema','Documentary':'Belgesel','Undefined':'Yerel'}
def al(u,t=60):
    b=urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=t).read()
    return (gzip.decompress(b) if b[:2]==b'\x1f\x8b' else b).decode('utf-8','replace')
def ad(s):
    s=re.sub(r'\([^)]*\)|\[[^\]]*\]','',s).replace('ı','i').replace('İ','i').replace('&amp;','&').lower()
    s=''.join(c for c in unicodedata.normalize('NFD',s) if not unicodedata.combining(c))
    s=re.sub(r'\b(hd|fhd|uhd|4k|sd|tr|turkiye)\b','',s); s=re.sub(r'[^a-z0-9]','',s)
    return {'teve2':'tv2','now':'nowtv','trt1':'trt1','number1':'number1tv','24':'24tv','360':'360tv','haberturk':'haberturktv','powerturk':'powerturktv'}.get(s,s)
def m3u(t):
    out=[];m=''
    for l in t.splitlines():
        l=l.strip()
        if l.startswith('#EXTINF'): m=l
        elif m and l.startswith('https://'):
            g=lambda k:(re.search(k+'="([^"]*)"',m) or [0,''])[1]
            n=m.rsplit('",',1)[-1].strip()
            out.append({'id':g('tvg-id').split('@')[0],'n':re.sub(r'\s*(\(\d+p\)|\[[^\]]*\])','',n).strip(),'logo':g('tvg-logo'),'g':g('group-title').split(';')[0],'u':l});m=''
        elif l and not l.startswith('#'): m=''
    return out
def bak(u):
    try:
        with urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=12) as r: return u,b'#EXTM3U' in r.read(2000)
    except Exception: return u,False
def liste(tr):
    ch=json.load(open('data/channels.json',encoding='utf-8-sig')); gorulen={}
    for c in ch: gorulen.setdefault(c['Id'],c); gorulen.setdefault(ad(c['Name']),c)
    yeni=0
    for x in tr:
        if not x['id'] and not x['n']: continue
        c=gorulen.get(x['id']) or gorulen.get(ad(x['n']))
        if c:
            if all(s['Url']!=x['u'] for s in c['Streams']): c['Streams'].insert(0,{'Url':x['u']})
            if not c.get('Logo'): c['Logo']=x['logo']
        elif not UCRETLI.search(x['n']):
            c={'Id':x['id'] or x['n'],'Name':x['n'],'Category':KAT.get(x['g'],'Yerel'),'Logo':x['logo'],'Streams':[{'Url':x['u']}]}
            ch.append(c); gorulen[c['Id']]=gorulen[ad(c['Name'])]=c; yeni+=1
    with ThreadPoolExecutor(24) as p: ok=dict(p.map(bak,{s['Url'] for c in ch for s in c['Streams']}))
    for c in ch: c['Streams'].sort(key=lambda s:not ok[s['Url']]); c['Ok']=int(any(ok[s['Url']] for s in c['Streams']))
    json.dump(ch,open('data/liste.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    print(f'{len(ch)} kanal, {yeni} yeni, {sum(c["Ok"] for c in ch)} tanesi denetimde açıldı')
    return ch
def coz(s): return s.replace('&lt;','<').replace('&gt;','>').replace('&quot;','"').replace('&apos;',"'").replace('&#39;',"'").replace('&amp;','&').strip()
def epg(ch):
    now=datetime.now(timezone.utc);lo,hi=now-timedelta(hours=2),now+timedelta(hours=30)
    ids={c['Id']:c['Id'] for c in ch}; ads={ad(c['Name']):c['Id'] for c in ch}; out={}
    for u in EPG:
        try: t=al(u,120)
        except Exception as e: print('EPG alınamadı',u,e); continue
        es={}
        for m in re.finditer(r'<channel id="([^"]+)"[^>]*>(.*?)</channel>',t,re.S):
            k=coz(m[1]); names=[k.split('@')[0],k.rsplit('.',1)[0]]+re.findall(r'<display-name[^>]*>([^<]*)',m[2])
            v=ids.get(k.split('@')[0]) or next((ads[ad(coz(n))] for n in names if ad(coz(n)) in ads),None)
            if v and v not in out: es[m[1]]=v
        bu={}
        for m in re.finditer(r'<programme\b([^>]*)>(.*?)</programme>',t,re.S):
            a=dict(re.findall(r'(\w+)="([^"]*)"',m[1])); v=es.get(a.get('channel'))
            if not v: continue
            try: s,e=[datetime.strptime(a[k].strip()+('' if ' ' in a[k].strip() else ' +0000'),'%Y%m%d%H%M%S %z') for k in ('start','stop')]
            except (ValueError,KeyError): continue
            ti=re.search(r'<title[^>]*>(.*?)</title>',m[2],re.S)
            if e<lo or s>hi or not ti: continue
            bu.setdefault(v,{}).setdefault(int(s.timestamp()),[int(s.timestamp()),int(e.timestamp()),coz(ti[1])[:90]])
        for v,p in bu.items(): out[v]=[p[k] for k in sorted(p)]
        print(u,len(bu),'yeni kanal')
    if out: json.dump({'t':int(now.timestamp()),'ch':out},open('data/epg.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    print('yayın akışı olan kanal:',len(out))
if __name__=='__main__':
    c=liste(m3u(open('data/tr.m3u',encoding='utf-8').read())); epg(c)
