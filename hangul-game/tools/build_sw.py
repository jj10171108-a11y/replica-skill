#!/usr/bin/env python3
"""sw.js 생성: assets/js/css/data 전체를 미리 캐시(오프라인). 파일 목록 해시로 버전 자동 갱신."""
import hashlib, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
files = ['./', 'index.html', 'manifest.webmanifest']
for d in ('assets', 'js', 'css', 'data'):
    for dp, _, fs in os.walk(os.path.join(ROOT, d)):
        for f in sorted(fs):
            if f.startswith('.') or '/raw' in dp: continue
            files.append(os.path.relpath(os.path.join(dp, f), ROOT))
files = [f for f in files if not f.endswith('MANIFEST.md')]
h = hashlib.sha1()
for f in files:
    p = os.path.join(ROOT, f)
    if os.path.isfile(p): h.update(f.encode()); h.update(str(os.path.getsize(p)).encode())
v = h.hexdigest()[:8]
js = f"""const V='byeolkong-{v}';
const FILES={files!r};
self.addEventListener('install',e=>{{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));}});
self.addEventListener('activate',e=>{{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));}});
self.addEventListener('fetch',e=>{{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{{ignoreSearch:true}}).then(r=>r||fetch(e.request)));}});
"""
open(os.path.join(ROOT, 'sw.js'), 'w').write(js)
print('sw.js', v, len(files), 'files')
