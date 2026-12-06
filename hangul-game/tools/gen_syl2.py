#!/usr/bin/env python3
"""글자 소리(음절, assets/audio/syl/*.mp3)를 자음·모음 이름과 같은 방식으로 다시 녹음한다.

- 음절 하나만 시키면 억양이 어색해서, 여러 개를 쉼표로 이어 읽게 하고(예: "가, 나, 다, ...")
  받아쓰기(STT)의 낱말 시간표대로 하나씩 잘라 쓴다. 헷갈리는 소리끼리 한 묶음에 들지 않게 섞어서 묶는다.
- ㅐ/ㅔ 는 실제 발음이 거의 같아 받아쓰기가 서로 바꿔 적어도 맞는 것으로 본다.
- 묶음마다 여러 번 읽혀 보고, 음절별로 받아쓰기가 맞고 소리가 맑은 것을 고른다.
사용: python3 tools/gen_syl2.py [--takes 6] [--only 가나다]
"""
import argparse, glob, json, os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_letters as g
import gen_letters2 as h

ROOT = g.ROOT
OUT = os.path.join(ROOT, 'assets', 'audio', 'syl')
GROUP = 7


def swap_ae(ch):
    """ㅐ↔ㅔ 를 서로 바꾼 글자(없으면 그대로)."""
    c = ord(ch) - 0xAC00
    if not 0 <= c < 11172: return ch
    L, rest = divmod(c, 588); V, T = divmod(rest, 28)
    V = {1: 5, 5: 1}.get(V, V)
    return chr(0xAC00 + L * 588 + V * 28 + T)


def syllables():
    return [os.path.basename(p)[:-4] for p in glob.glob(os.path.join(OUT, '*.mp3'))]


def run_group(args):
    sy, takes, td = args
    text = ', '.join(sy) + '.'
    best = {s: None for s in sy}
    for t in range(takes):
        raw = f'{td}/{sy[0]}_{t}.mp3'
        if not g.tts(text, 2000 + t * 37, raw): continue
        ws = g.words_of(g.stt(raw))
        if len(ws) != len(sy): continue
        for i, s in enumerate(sy):
            w = ws[i]; heard = g.strip(w['text'])
            if heard not in (s, swap_ae(s)): continue
            prv = ws[i - 1]['end'] if i else 0
            nxt = ws[i + 1]['start'] if i + 1 < len(ws) else w['end'] + .3
            fin = f'{td}/{ord(s[0]):x}_{t}.mp3'
            if not h.cut(raw, fin, max(w['start'] - 0.14, prv + 0.02), min(w['end'] + 0.12, nxt - 0.02)): continue
            m = g.acoustic(fin)
            if not m: continue
            sc = g.acoustic_score(m) + (1 if heard == s else 0) - abs(m[0] - 0.3) * 1.5
            if best[s] is None or sc > best[s][0]: best[s] = (sc, fin, heard)
    return best


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--takes', type=int, default=6); ap.add_argument('--only', default='')
    a = ap.parse_args()
    all_s = sorted(syllables(), key=lambda x: x)
    all_s = [chr(int(s, 16)) for s in all_s]
    todo = [s for s in all_s if not a.only or s in a.only]
    groups = [todo[i::max(1, len(todo) // GROUP)] for i in range(max(1, len(todo) // GROUP))]   # 섞어서 묶기
    with tempfile.TemporaryDirectory() as td:
        res = {}
        with ThreadPoolExecutor(3) as ex:
            for b in ex.map(run_group, [(gr, a.takes, td) for gr in groups]):
                for s, v in b.items():
                    if v:
                        shutil.copy(v[1], os.path.join(td, f'final_{ord(s):x}.mp3')); res[s] = v
                print('group done', len(res), flush=True)
        miss = []
        for s in todo:
            if s not in res: miss.append(s); continue
            sc, fin, heard = res[s]
            subprocess.run(['ffmpeg', '-nostdin', '-y', '-loglevel', 'error', '-i', fin, '-af', 'atempo=0.8,afade=t=out:st=0.25:d=0.05', '-ar', '44100', '-ac', '1', '-b:a', '64k',
                            os.path.join(OUT, f'{ord(s):x}.mp3')], stdin=subprocess.DEVNULL, timeout=60)
        print('done', len(res), '/', len(todo), 'missing:', ''.join(miss))
