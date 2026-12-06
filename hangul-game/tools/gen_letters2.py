#!/usr/bin/env python3
"""자음·모음 이름 소리(assets/audio/name/*.mp3)를 다시 녹음한다. (gen_letters.py 의 개선판)

- 자음: 소리나는 대로 적어서 읽힌다. 지읒→"지읃", 치읓→"치읃", 키읔→"키윽", 티읕→"티읃", 피읖→"피읍", 히읗→"히읃"
  (글자 이름 그대로 시키면 'ㅈ읒'을 '지으스'처럼 읽는 일이 있어서)
- 모음: 한 글자만 시키면 한숨처럼 들려서, "아, 어, 오, 우, 으, 이, 에, 애" 처럼 쉼표로 이어 읽게 하고
  받아쓰기(STT)의 낱말 시간표대로 한 글자씩 잘라 쓴다. (낱말 앞 글자만 자르던 이전 방식보다 또렷하다)
- 여러 번 생성해 받아쓰기가 정확히 맞고 소리가 맑은 것을 고른다.
사용: python3 tools/gen_letters2.py [--takes 6] [--only ㄱㄴ...] [--keep-existing]
"""
import argparse, json, os, shutil, subprocess, sys, tempfile
import numpy as np
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_letters as g

ROOT, OUT = g.ROOT, g.OUT
SPOKEN = {'ㄱ': '기역', 'ㄴ': '니은', 'ㄷ': '디귿', 'ㄹ': '리을', 'ㅁ': '미음', 'ㅂ': '비읍', 'ㅅ': '시옷', 'ㅇ': '이응',
          'ㅈ': '지읃', 'ㅊ': '치읃', 'ㅋ': '키윽', 'ㅌ': '티읃', 'ㅍ': '피읍', 'ㅎ': '히읃'}
OK_HEARD = {'ㅈ': ['지읃', '지읒', '지읏', '지은'], 'ㅊ': ['치읃', '치읓', '치읏', '치은'], 'ㅋ': ['키윽', '키읔', '키으', '키은'],
            'ㅌ': ['티읃', '티읕', '티읏', '티귿'], 'ㅍ': ['피읍', '피읖', '피은'], 'ㅎ': ['히읃', '히읗', '히읏', '히은'], 'ㅅ': ['시옷', '시옫']}
VOWELS = ['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ', 'ㅡ', 'ㅣ', 'ㅔ', 'ㅐ']
VNAME = {'ㅏ': '아', 'ㅓ': '어', 'ㅗ': '오', 'ㅜ': '우', 'ㅡ': '으', 'ㅣ': '이', 'ㅐ': '애', 'ㅔ': '에'}
SEQ_TEXT = '아, 어, 오, 우, 으, 이, 에, 애.'
strip = g.strip


def cut(raw, dst, s, e, stretch=None):
    af = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,loudnorm=I=-17:TP=-2:LRA=9'
    if stretch: af += f',atempo={stretch}'
    af += ',afade=t=out:st=0.0:d=0.01' if False else ''
    cmd = ['ffmpeg', '-nostdin', '-y', '-loglevel', 'error', '-i', raw, '-ss', f'{max(0, s):.3f}', '-to', f'{e:.3f}', '-af', af, '-ar', '44100', '-ac', '1', '-b:a', '64k', dst]
    try:
        return subprocess.run(cmd, capture_output=True, timeout=60, stdin=subprocess.DEVNULL).returncode == 0
    except subprocess.TimeoutExpired:
        return False


CONS = list(SPOKEN)
CSEQ = ['기역, 니은, 디귿, 리을, 미음, 비읍, 시옷, 이응, 지읒, 치읓, 키읔, 티읕, 피읖, 히읗.',
        '기역. 니은. 디귿. 리을. 미음. 비읍. 시옷. 이응. 지읒. 치읓. 키읔. 티읕. 피읖. 히읗.']
STD = {'ㄱ': '기역', 'ㄴ': '니은', 'ㄷ': '디귿', 'ㄹ': '리을', 'ㅁ': '미음', 'ㅂ': '비읍', 'ㅅ': '시옷', 'ㅇ': '이응',
       'ㅈ': '지읒', 'ㅊ': '치읓', 'ㅋ': '키읔', 'ㅌ': '티읕', 'ㅍ': '피읖', 'ㅎ': '히읗'}


def consonants(takes, only=''):
    """자음 14개: 알파벳 순서대로 한 번에 읽히고(받아쓰기가 문맥으로 정확히 맞춘다) 낱말 시간표대로 한 개씩 잘라 쓴다."""
    cands = {c: [] for c in CONS}
    with tempfile.TemporaryDirectory() as td:
        def gen(t):
            raw = f'{td}/c{t}.mp3'
            if not g.tts(CSEQ[t % 2], 700 + t * 23, raw): return t, None
            return t, (raw, g.words_of(g.stt(raw)))
        with ThreadPoolExecutor(3) as ex:
            res = list(ex.map(gen, range(takes)))
        for t, r in res:
            if not r: continue
            raw, ws = r
            if len(ws) != 14: continue
            for i, c in enumerate(CONS):
                w = ws[i]; heard = strip(w['text'])
                if heard not in [STD[c], SPOKEN[c]] + OK_HEARD.get(c, []): continue
                nxt = ws[i + 1]['start'] if i + 1 < len(ws) else w['end'] + .3
                fin = f'{td}/n{t}_{i}.mp3'
                prv = ws[i - 1]['end'] if i else 0
                if not cut(raw, fin, max(w['start'] - 0.16, prv + 0.02), min(w['end'] + 0.15, nxt - 0.02)): continue
                m = g.acoustic(fin)
                if not m: continue
                sc = g.acoustic_score(m) - abs(m[0] - 0.55) * 1.5
                cands[c].append((sc, fin, heard))
        out = []
        for c in CONS:
            if only and c not in only: continue
            if not cands[c]: out.append((c, False, 'no usable take')); continue
            cands[c].sort(key=lambda x: -x[0]); sc, fin, heard = cands[c][0]
            shutil.copy(fin, os.path.join(OUT, f'{ord(c):x}.mp3'))
            out.append((c, True, f'{SPOKEN[c]} heard={heard} score={sc:.2f} n={len(cands[c])}'))
        return out


def vowels(takes):
    """모음 8개: 한 번에 여러 번 읽혀 만든 뒤 모음별로 가장 좋은 조각을 고른다."""
    cands = {v: [] for v in VOWELS}
    with tempfile.TemporaryDirectory() as td:
        def gen(t):
            raw = f'{td}/s{t}.mp3'
            if not g.tts(SEQ_TEXT, 500 + t * 31, raw): return t, None
            return t, (raw, g.words_of(g.stt(raw)))
        with ThreadPoolExecutor(3) as ex:
            res = list(ex.map(gen, range(takes)))
        for t, r in res:
            if not r: continue
            raw, ws = r
            if len(ws) != 8: continue
            for i, v in enumerate(VOWELS):
                w = ws[i]; heard = strip(w['text'])
                swap = {'ㅔ': '애', 'ㅐ': '에'}.get(v)           # 애/에는 받아쓰기도 구별이 어려워 서로 바뀐 것은 허용
                if heard != VNAME[v] and heard != swap: continue
                fin = f'{td}/v{t}_{i}.mp3'
                prv = ws[i - 1]['end'] if i else 0
                if not cut(raw, fin, max(w['start'] - 0.14, prv + 0.02), w['end'] + 0.1): continue
                m = g.acoustic(fin)
                if not m: continue
                sc = g.acoustic_score(m) + (1 if heard == VNAME[v] else 0)
                cands[v].append((sc, fin, heard))
        out = []
        for v in VOWELS:
            if not cands[v]: out.append((v, False, 'no usable take')); continue
            cands[v].sort(key=lambda c: -c[0]); sc, fin, heard = cands[v][0]
            dst = os.path.join(OUT, f'{ord(v):x}.mp3'); os.makedirs(OUT, exist_ok=True)
            # 0.2초 안팎이라 짧다 → 높낮이를 그대로 두고 조금 늘린다
            subprocess.run(['ffmpeg', '-nostdin', '-y', '-loglevel', 'error', '-i', fin, '-af', 'atempo=0.6,afade=t=out:st=0.28:d=0.06', '-ar', '44100', '-ac', '1', '-b:a', '64k', dst])
            out.append((v, True, f'heard={heard} score={sc:.2f} n={len(cands[v])}'))
        return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--takes', type=int, default=8); ap.add_argument('--only', default='')
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    if not a.only or any(c in a.only for c in CONS):
        for c, ok, info in consonants(a.takes, a.only):
            print('OK ' if ok else 'ERR', c, info, flush=True)
    if not a.only or any(v in a.only for v in VOWELS):
        for v, ok, info in vowels(a.takes):
            print('OK ' if ok else 'ERR', v, info, flush=True)
