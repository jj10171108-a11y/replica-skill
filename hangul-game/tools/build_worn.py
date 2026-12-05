#!/usr/bin/env python3
"""착용샷 만들기: 별콩이 단계(1~3)×아이템 11종의 배경 제거된 그림을 원본 별콩이 그림과 같은 기준(발 바닥·몸통 폭)으로 맞춰
assets/chars/worn/<단계>_<아이템>.webp 로 저장하고, 단계별 여백 값을 worn.json 으로 남긴다.
입력: 인자 1 = 배경 제거된 PNG 폴더 (파일명 s<단계>_<아이템>.png)"""
import sys, os, glob, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SRC = sys.argv[1]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'chars')
OUT = os.path.join(ROOT, 'worn')
BASE = {1: 'byeolkong', 2: 'evo3_kid', 3: 'evo4_captain'}
SCALE = 0.7          # 저장 배율(화면에서 340px 이하로 쓰므로 충분)
os.makedirs(OUT, exist_ok=True)


def clean(im, stage):
    a = np.array(im.convert('RGBA')).astype(np.int32)
    al = a[..., 3]; mx = a[..., :3].max(2)
    H = a.shape[0]
    al = np.where((al < 250) & (mx < 100), 0, al)                        # 검은 배경이 번진 가장자리
    if stage == 1:                                                       # 발 밑 그림자
        rows = np.arange(H)[:, None] > H * 0.84
        shadow = rows & ((a[..., 0] - a[..., 2]) < 75) & (mx < 175)
        al = np.where(shadow, 0, al)
    a[..., 3] = al
    keep = al > 40
    lab, n = ndi.label(keep)
    if n > 1:
        sizes = ndi.sum(keep, lab, range(1, n + 1)); big = [i + 1 for i, s in enumerate(sizes) if s > 600]
        a[..., 3] = np.where(np.isin(lab, big), al, 0)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def measure(im, frac=.8):
    al = np.array(im.getchannel('A')) > 200
    H = al.shape[0]
    ys = np.where(al.any(1))[0]; bottom = ys.max()
    lo = al[int(bottom - (bottom - ys.min()) * (1 - frac) * 1.5):bottom + 1]
    xs = np.where(lo.any(0))[0]
    return xs.min(), xs.max(), bottom


meta = {}
for stage in (1, 2, 3):
    base = Image.open(os.path.join(ROOT, BASE[stage] + '.webp')).convert('RGBA')
    W0, H0 = base.size
    bx0, bx1, bb = measure(base)
    items = {}
    for f in sorted(glob.glob(os.path.join(SRC, f's{stage}_*.png'))):
        name = os.path.basename(f)[3:-4]
        im = clean(Image.open(f), stage)
        gx0, gx1, gb = measure(im)
        s = (bx1 - bx0) / (gx1 - gx0)
        w, h = round(im.width * s), round(im.height * s)
        im = im.resize((w, h), Image.LANCZOS)
        ox = round(bx0 - gx0 * s); oy = round(bb - gb * s)
        items[name] = (im, ox, oy)
    if stage == 3:        # 대장은 이미 왕관을 쓰고 있으니 원본이 곧 왕관 착용샷
        items['crown'] = (base, 0, 0)
    # 여백: 모든 아이템이 들어가도록
    padL = padR = padT = 0
    for name, (im, ox, oy) in items.items():
        al = im.getchannel('A').getbbox()
        padL = max(padL, -(ox + al[0])); padR = max(padR, ox + al[2] - W0); padT = max(padT, -(oy + al[1]))
    pad = max(padL, padR, 0)
    padT = max(padT, 0)
    CW, CH = W0 + 2 * pad, H0 + padT
    for name, (im, ox, oy) in items.items():
        cv = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
        cv.paste(im, (ox + pad, oy + padT), im)
        cv = cv.crop((0, 0, CW, CH)).resize((round(CW * SCALE), round(CH * SCALE)), Image.LANCZOS)
        cv.save(os.path.join(OUT, f'{stage}_{name}.webp'), quality=86, method=6)
    meta[stage] = dict(baseW=W0, baseH=H0, pad=pad, padT=padT)
    print(stage, meta[stage], sorted(items))
json.dump(meta, open(os.path.join(OUT, 'worn.json'), 'w'))
