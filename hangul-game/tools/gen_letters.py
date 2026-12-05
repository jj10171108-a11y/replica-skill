#!/usr/bin/env python3
"""글자 이름/소리(assets/audio/name/*.mp3)를 다시 녹음한다.

- 자음: 이름 그대로("기역", "니은", "디귿") — 낱말이라 자연스럽게 읽힌다.
- 모음: 한 글자만 시키면 한숨처럼 들려서, "아이의 아"처럼 단어 속에서 읽게 하고
  받아쓰기(STT)의 단어 타임스탬프로 마지막 낱말만 잘라 쓴다.
- 여러 번 생성해 받아쓰기가 정확히 맞은 것 중 하나를 고른다.
사용: python3 tools/gen_letters.py [--takes 3]
"""
import argparse, json, os, subprocess, tempfile, shutil
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
OUT = os.path.join(ROOT, 'assets', 'audio', 'name')
VOICE = 'Lb7qkOn5hF8p7qfCDH8q'   # Annie
CARRIER = {'ㅏ': '아기!', 'ㅓ': '어른!', 'ㅗ': '오리!', 'ㅜ': '우유!', 'ㅡ': '으뜸!',
           'ㅣ': '이마!', 'ㅐ': '애교!', 'ㅔ': '에어컨!'}


def curl(args, t=120):
    return subprocess.run(['curl', '-s', '-m', str(t)] + args, capture_output=True)


def tts(text, seed, dst):
    body = dict(text=text, model_id='eleven_v3', seed=seed,
                voice_settings=dict(stability=0.5, similarity_boost=0.8, style=0.3, use_speaker_boost=True))
    r = curl(['-X', 'POST', f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_128',
              '-H', 'Content-Type: application/json', '-d', json.dumps(body, ensure_ascii=False), '-o', dst, '-w', '%{http_code}'])
    return r.stdout.decode().strip() == '200' and os.path.getsize(dst) > 800


def stt(path):
    r = curl(['-X', 'POST', 'https://api.elevenlabs.io/v1/speech-to-text', '-F', 'model_id=scribe_v1', '-F', 'language_code=kor',
              '--form-string', 'tag_audio_events=false', '--form-string', 'timestamps_granularity=character', '-F', f'file=@{path}'])
    try:
        return json.loads(r.stdout)
    except Exception:
        return {}


def words_of(j):
    return [w for w in j.get('words', []) if w.get('type') == 'word']


def finish(src, dst, start=None, end=None):
    af = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,loudnorm=I=-17:TP=-2:LRA=9'
    cmd = ['ffmpeg', '-y', '-loglevel', 'error']
    if start is not None:
        cmd += ['-ss', f'{max(0, start - 0.03):.3f}', '-to', f'{end + 0.12:.3f}']
    cmd += ['-i', src, '-af', af, '-ar', '44100', '-ac', '1', '-b:a', '64k', dst]
    if start is not None:   # -ss/-to 를 입력 앞에 두면 빨라서 순서 조정
        cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-ss', f'{max(0, start - 0.02):.3f}', '-to', f'{end + 0.05:.3f}',
               '-af', af, '-ar', '44100', '-ac', '1', '-b:a', '64k', dst]
    return subprocess.run(cmd, capture_output=True).returncode == 0


SIMILAR = {'ㅏ': 'ㅏ', 'ㅓ': 'ㅓㅗ', 'ㅗ': 'ㅗㅜ', 'ㅜ': 'ㅜㅗ', 'ㅡ': 'ㅡㅜ', 'ㅣ': 'ㅣ', 'ㅐ': 'ㅐㅔ', 'ㅔ': 'ㅔㅐ'}
NAME_OF = {'ㅏ': '아', 'ㅓ': '어', 'ㅗ': '오', 'ㅜ': '우', 'ㅡ': '으', 'ㅣ': '이', 'ㅐ': '애', 'ㅔ': '에'}
import difflib
import numpy as np


def acoustic(path):
    """잘라낸 소리의 길이·맑기·음높이 변화. 한숨은 길고 숨소리가 섞이고(맑기 낮음) 음이 내려간다."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], capture_output=True).stdout
    a = np.frombuffer(raw, dtype=np.int16).astype(float) / 32768
    n = 400; fr = [a[i:i + n] for i in range(0, len(a) - n, 160)]
    if not fr: return None
    e = np.array([np.sqrt((x ** 2).mean()) for x in fr]); e /= e.max() or 1
    act = [i for i, x in enumerate(e) if x > .25]
    if not act: return None
    s0, t0 = act[0], act[-1]; per = []; pit = []
    for i in range(s0, t0 + 1):
        x = fr[i] - fr[i].mean(); ac = np.correlate(x, x, 'full')[len(x) - 1:]
        if ac[0] <= 0: continue
        k = 40 + int(np.argmax(ac[40:228])); per.append(ac[k] / ac[0])
        if ac[k] / ac[0] > .5: pit.append(16000 / k)
    dur = (t0 - s0 + 1) * .01; slope = 0
    if len(pit) >= 4:
        third = max(1, len(pit) // 3); slope = (np.mean(pit[-third:]) - np.mean(pit[:third])) / np.mean(pit[:third]) * 100
    return dur, float(np.mean(per)) if per else 0, slope


def acoustic_score(m):
    if not m: return -9
    dur, per, slope = m
    sc = per * 2                                   # 맑게 울리는 소리
    sc -= abs(dur - 0.22) * 4                      # 너무 짧거나 늘어지지 않게
    sc -= max(0, -slope) / 15 + max(0, slope - 20) / 40   # 내려가는(한숨) 억양과 너무 치솟는 억양은 감점
    return sc


def strip(t):
    return t.replace(' ', '').strip('.,!?"\'“”')


def one(job):
    jamo, name, takes = job
    is_v = jamo in CARRIER
    text = CARRIER[jamo] if is_v else name
    cands = []
    with tempfile.TemporaryDirectory() as td:
        for t in range(takes):
            raw = f'{td}/r{t}.mp3'
            if not tts(text, 100 + t * 17, raw):
                continue
            j = stt(raw); ws = words_of(j)
            if not ws:
                continue
            if is_v:
                chs = ws[0].get('characters') or []
                if not chs: continue
                c0 = chs[0]; s_, e_ = c0['start'], c0['end']
                if strip(c0['text']) != NAME_OF[jamo] or not (0.08 <= e_ - s_ <= 0.4): continue
                # 앞소리가 한숨처럼 길게 늘어지지 않고 짧고 또렷한 것을 우선
                tmpc = f'{td}/c{t}.mp3'
                finish(raw, tmpc, s_, e_)
                score = 2 + acoustic_score(acoustic(tmpc)) + difflib.SequenceMatcher(None, strip(j.get('text', '')), strip(text)).ratio()
                cands.append((score, raw, s_, e_, strip(c0['text'])))
            else:
                heard = ''.join(strip(w['text']) for w in ws)
                score = (2 if heard == name else 0) + difflib.SequenceMatcher(None, heard, name).ratio()
                cands.append((score, raw, None, None, heard))
        if not cands:
            return jamo, False, 'no usable take'
        cands.sort(key=lambda c: -c[0]); sc, raw, s_, e_, heard = cands[0]
        os.makedirs(OUT, exist_ok=True)
        dst = os.path.join(OUT, f'{ord(jamo):x}.mp3'); tmp = f'{td}/final.mp3'
        if not finish(raw, tmp, s_, e_):
            return jamo, False, 'ffmpeg'
        shutil.copy(tmp, dst)
        return jamo, True, f'heard={heard} score={sc:.2f}' + (f' cut={s_:.2f}-{e_:.2f}' if s_ is not None else '')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--takes', type=int, default=3); ap.add_argument('--only', default='')
    a = ap.parse_args()
    letters = json.load(open(os.path.join(ROOT, 'data', 'content.json'), encoding='utf-8'))['letters']
    jobs = [(l['id'], l['name'], a.takes) for l in letters if not a.only or l['id'] in a.only]
    with ThreadPoolExecutor(3) as ex:
        for jamo, ok, info in ex.map(one, jobs):
            print('OK ' if ok else 'ERR', jamo, info)
