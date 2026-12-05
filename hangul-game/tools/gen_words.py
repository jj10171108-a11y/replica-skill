#!/usr/bin/env python3
"""낱말 녹음 중 받아쓰기가 다르게 나온 것(예: 사자→차자)을 다시 만든다.
낱말만 시키면 첫 소리가 뭉개지기 쉬워서 "이건 사자"처럼 문장 속에서 읽게 하고,
받아쓰기의 단어 타임스탬프로 마지막 낱말만 잘라 쓴다. 마지막 낱말이 정확히 맞은 것만 채택."""
import json, os, re, sys, shutil, tempfile
from concurrent.futures import ThreadPoolExecutor
import gen_letters as g

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
OUT = os.path.join(ROOT, 'assets', 'audio')
norm = lambda t: re.sub(r'[^가-힣0-9]', '', t)


def one(job):
    path, word = job
    carrier = f'이건 {word}'
    with tempfile.TemporaryDirectory() as td:
        for t in range(10):
            raw = f'{td}/r{t}.mp3'
            if not g.tts(carrier, 500 + t * 11, raw): continue
            ws = g.words_of(g.stt(raw))
            if len(ws) >= 2 and norm(ws[-1]['text']) == norm(word) and norm(ws[0]['text']) == '이건':
                fin = f'{td}/f.mp3'
                if g.finish(raw, fin, ws[-1]['start'], ws[-1]['end'] + 0.08):
                    shutil.copy(fin, os.path.join(OUT, path + '.mp3'))
                    return path, True, f'take{t}'
        return path, False, 'no clean take'


if __name__ == '__main__':
    only = sys.argv[1:]
    jobs = json.load(open(os.path.join(ROOT, 'data', 'audio_jobs.json'), encoding='utf-8'))['voice']
    todo = [(j['path'], re.sub(r'[,\s]+.*$', '', j['text'])) for j in jobs if j['path'].startswith('word/') and (not only or j['path'].split('/')[1] in only)]
    with ThreadPoolExecutor(3) as ex:
        for p, ok, info in ex.map(one, todo):
            print('OK ' if ok else 'ERR', p, info)
