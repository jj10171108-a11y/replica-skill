#!/usr/bin/env python3
"""ElevenLabs로 게임 음성·효과음을 만든다.

showreel(revfactory, MIT)에서 가져온 방식:
  - 한국어 낭독에 검증된 설정(eleven_multilingual_v2, stability ~0.45, similarity ~0.8)
  - 문구마다 내용 해시를 저장해 '바뀐 줄만' 다시 생성(크레딧 절약)
  - Python SSL 문제를 피하려고 curl 사용(TLS 검증을 끄지 않는다)
  - 생성 뒤 받아쓰기(STT)로 발음을 검수

사용법:
  python3 gen_audio.py voice [--only PREFIX] [--limit N]
  python3 gen_audio.py sfx
  python3 gen_audio.py verify [--sample N]
"""
import argparse, hashlib, json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
OUT = os.path.join(ROOT, 'assets', 'audio')
JOBS = os.path.join(ROOT, 'data', 'audio_jobs.json')
MANIFEST = os.path.join(OUT, '.manifest.json')

VOICES = {
    # 안내·칭찬: 밝고 따뜻한 한국어 보이스
    'guide': dict(id='QPFsEL6IBxlT15xfiD6C', stability=0.42, similarity=0.8, style=0.5),   # Hana Lee
    # 글자·낱말 소리: 또렷하고 안정적인 한국어 보이스
    'clear': dict(id='6sE3IP813x7PbtD2KFRF', stability=0.6, similarity=0.8, style=0.2),    # Jiyu
}
MODEL = 'eleven_multilingual_v2'


def curl(args, timeout=90):
    return subprocess.run(['curl', '-s', '-m', str(timeout)] + args, capture_output=True)


def load_manifest():
    try:
        return json.load(open(MANIFEST))
    except Exception:
        return {}


def save_manifest(m):
    os.makedirs(OUT, exist_ok=True)
    json.dump(m, open(MANIFEST, 'w'), ensure_ascii=False, indent=0, sort_keys=True)


def post_process(src, dst, loud=True):
    """앞뒤 무음 제거 + 음량 맞춤 + 작은 mp3로."""
    af = ('silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,'
          'areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse')
    if loud:
        af += ',loudnorm=I=-17:TP=-2:LRA=9'
    r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-af', af,
                        '-ar', '44100', '-ac', '1', '-b:a', '56k', dst], capture_output=True)
    return r.returncode == 0


def tts_one(job, seed=None, voice_id=None, model=None):
    v = dict(VOICES[job['voice']])
    if voice_id: v['id'] = voice_id
    mdl = model or MODEL
    if mdl == 'eleven_v3':
        v['stability'] = 0.5   # v3는 0 / 0.5 / 1 만 허용
    body = dict(text=job['text'], model_id=mdl, **({'seed': seed} if seed is not None else {}),
                voice_settings=dict(stability=v['stability'], similarity_boost=v['similarity'],
                                    style=v['style'], use_speaker_boost=True))
    with tempfile.TemporaryDirectory() as td:
        raw = os.path.join(td, 'raw.mp3')
        r = curl(['-X', 'POST', f"https://api.elevenlabs.io/v1/text-to-speech/{v['id']}?output_format=mp3_44100_64",
                  '-H', 'Content-Type: application/json', '-d', json.dumps(body, ensure_ascii=False),
                  '-o', raw, '-w', '%{http_code}'])
        code = r.stdout.decode().strip()
        if code != '200' or os.path.getsize(raw) < 800:
            msg = open(raw, 'rb').read(200).decode('utf-8', 'ignore') if os.path.exists(raw) else ''
            return job['path'], False, f'http {code} {msg}'
        dst = os.path.join(OUT, job['path'] + '.mp3')
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        ok = post_process(raw, dst)
        return job['path'], ok, '' if ok else 'ffmpeg failed'


def key(job):
    v = VOICES.get(job.get('voice', ''), {})
    return hashlib.sha1(json.dumps([job.get('text'), job.get('voice'), v, MODEL], ensure_ascii=False).encode()).hexdigest()[:12]


def cmd_voice(a):
    jobs = json.load(open(JOBS, encoding='utf-8'))['voice']
    if a.only:
        jobs = [j for j in jobs if j['path'].startswith(a.only)]
    man = load_manifest()
    todo = [j for j in jobs if man.get(j['path']) != key(j) or not os.path.exists(os.path.join(OUT, j['path'] + '.mp3'))]
    if a.limit:
        todo = todo[:a.limit]
    print(f'{len(jobs)} jobs, {len(todo)} to generate (changed or missing)')
    fails = []
    with ThreadPoolExecutor(max_workers=3) as ex:
        for i, (path, ok, err) in enumerate(ex.map(tts_one, todo), 1):
            if ok:
                man[path] = key(next(j for j in jobs if j['path'] == path))
            else:
                fails.append((path, err))
            if i % 25 == 0:
                save_manifest(man); print(f'  {i}/{len(todo)}', flush=True)
    save_manifest(man)
    print(f'done. failures: {len(fails)}')
    for p, e in fails[:10]:
        print('  FAIL', p, e)


def cmd_sfx(a):
    jobs = json.load(open(JOBS, encoding='utf-8'))['sfx']
    man = load_manifest()
    for j in jobs:
        k = hashlib.sha1(json.dumps([j['prompt'], j['seconds']]).encode()).hexdigest()[:12]
        dst = os.path.join(OUT, j['path'] + '.mp3')
        if man.get(j['path']) == k and os.path.exists(dst):
            continue
        with tempfile.TemporaryDirectory() as td:
            raw = os.path.join(td, 'raw.mp3')
            r = curl(['-X', 'POST', 'https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_64',
                      '-H', 'Content-Type: application/json',
                      '-d', json.dumps(dict(text=j['prompt'], duration_seconds=j['seconds'], prompt_influence=0.5)),
                      '-o', raw, '-w', '%{http_code}'], timeout=120)
            code = r.stdout.decode().strip()
            if code != '200':
                print('FAIL', j['path'], code); continue
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            if post_process(raw, dst, loud=False):
                man[j['path']] = k; print('ok', j['path'])
    save_manifest(man)


def stt(path):
    r = curl(['-X', 'POST', 'https://api.elevenlabs.io/v1/speech-to-text',
              '-F', 'model_id=scribe_v1', '-F', 'language_code=kor',
              '--form-string', 'tag_audio_events=false', '-F', f'file=@{path}'], timeout=120)
    try:
        return json.loads(r.stdout).get('text', '').strip()
    except Exception:
        return '?'


def cmd_verify(a):
    jobs = json.load(open(JOBS, encoding='utf-8'))['voice']
    import random
    random.seed(7)
    pool = [j for j in jobs if os.path.exists(os.path.join(OUT, j['path'] + '.mp3'))]
    sample = random.sample(pool, min(a.sample, len(pool)))
    bad = 0
    for j in sample:
        heard = stt(os.path.join(OUT, j['path'] + '.mp3'))
        norm = lambda s: ''.join(ch for ch in s if '가' <= ch <= '힣')
        want = j['text']; ok = norm(heard) == norm(want)
        bad += (not ok)
        print(('OK  ' if ok else 'DIFF'), j['path'], '| want:', j['text'], '| heard:', heard)
    print(f'{len(sample) - bad}/{len(sample)} matched')


def fold(s):
    """ㅐ/ㅔ는 현대 한국어에서 거의 같은 소리라 받아쓰기로 구분할 수 없으므로 같게 본다."""
    out = []
    for ch in s:
        if '가' <= ch <= '힣':
            n = ord(ch) - 0xAC00
            l, v, t = n // 588, (n % 588) // 28, n % 28
            if v == 1:
                v = 5   # ㅐ -> ㅔ
            ch = chr(0xAC00 + (l * 21 + v) * 28 + t)
            out.append(ch)
    return ''.join(out)


ALT = [  # 1차 실패 후 시도할 (보이스, 모델) 조합
    ('6sE3IP813x7PbtD2KFRF', 'eleven_v3'),            # Jiyu v3
    ('QPFsEL6IBxlT15xfiD6C', 'eleven_v3'),            # Hana Lee v3
    ('M9gWmENQQETCivh0gUnA', MODEL),                  # SoHyun
    ('QPFsEL6IBxlT15xfiD6C', MODEL),                  # Hana Lee
    ('M9gWmENQQETCivh0gUnA', 'eleven_v3'),            # SoHyun v3
]


def fix_one(job, tries, alt=False):
    path = os.path.join(OUT, job['path'] + '.mp3')
    plan = [(None, None, 1000 + t * 7919) for t in range(tries)]
    if alt:
        plan = [(v, m, 500 + i * 131) for v, m in ALT for i in range(2)]
    heard = ''
    for vid, mdl, seed in plan:
        p, ok, err = tts_one(job, seed=seed, voice_id=vid, model=mdl)
        if not ok:
            continue
        heard = stt(path)
        if fold(heard) == fold(job['text']):
            return job['path'], 'ok', 1, heard
    return job['path'], 'unverified', len(plan), heard


def cmd_fix(a):
    jobs = json.load(open(JOBS, encoding='utf-8'))['voice']
    jobs = [j for j in jobs if j['path'].split('/')[0] in ('syl', 'name', 'word')]
    if a.only:
        jobs = [j for j in jobs if j['path'].startswith(a.only)]
    man = load_manifest()
    status = man.setdefault('_verify', {})
    todo = [j for j in jobs if status.get(j['path'], {}).get('k') != key(j) or status[j['path']].get('s') != 'ok']
    if a.alt:
        todo = [j for j in jobs if status.get(j['path'], {}).get('s') == 'unverified']
    print(f'{len(todo)} jobs to verify/retake (max {a.tries} takes each)', flush=True)
    done = 0
    with ThreadPoolExecutor(max_workers=3) as ex:
        for path, st, n, heard in ex.map(lambda j: fix_one(j, a.tries, a.alt), todo):
            job = next(j for j in jobs if j['path'] == path)
            status[path] = dict(s=st, takes=n, heard=heard, k=key(job))
            man[path] = key(job)
            done += 1
            if st != 'ok':
                print(f'  UNVERIFIED {path} want={job["text"]} heard={heard}', flush=True)
            if done % 20 == 0:
                save_manifest(man); print(f'  {done}/{len(todo)}', flush=True)
    save_manifest(man)
    ok = sum(1 for v in status.values() if v['s'] == 'ok')
    print(f'verified ok: {ok}/{len(status)}')


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest='cmd', required=True)
    v = sub.add_parser('voice'); v.add_argument('--only'); v.add_argument('--limit', type=int)
    sub.add_parser('sfx')
    f = sub.add_parser('fix'); f.add_argument('--only'); f.add_argument('--tries', type=int, default=5); f.add_argument('--alt', action='store_true')
    vv = sub.add_parser('verify'); vv.add_argument('--sample', type=int, default=20)
    a = p.parse_args()
    {'voice': cmd_voice, 'sfx': cmd_sfx, 'verify': cmd_verify, 'fix': cmd_fix}[a.cmd](a)
