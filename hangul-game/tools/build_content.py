#!/usr/bin/env python3
"""게임과 오디오 생성기가 함께 쓰는 단일 데이터 원본(data/content.json)을 만든다.

커리큘럼을 바꾸려면 이 파일만 고치고 다시 실행한다.
  python3 hangul-game/tools/build_content.py
"""
import json, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

# ── 자모 ───────────────────────────────────────────────
CONS = [  # (자모, 이름)
    ('ㄱ', '기역'), ('ㄴ', '니은'), ('ㄷ', '디귿'), ('ㄹ', '리을'), ('ㅁ', '미음'),
    ('ㅂ', '비읍'), ('ㅅ', '시옷'), ('ㅇ', '이응'), ('ㅈ', '지읒'), ('ㅊ', '치읓'),
    ('ㅋ', '키읔'), ('ㅌ', '티읕'), ('ㅍ', '피읖'), ('ㅎ', '히읗'),
]
VOWS = [('ㅏ', '아'), ('ㅓ', '어'), ('ㅗ', '오'), ('ㅜ', '우'),
        ('ㅡ', '으'), ('ㅣ', '이'), ('ㅐ', '애'), ('ㅔ', '에')]

L = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
T = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ',
     'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']


def syl(c, v, t=''):
    return chr(0xAC00 + (L.index(c) * 21 + V.index(v)) * 28 + T.index(t))


def decompose(ch):
    n = ord(ch) - 0xAC00
    return L[n // 588], V[(n % 588) // 28], T[n % 28]


# ── 낱말 (이미지 키 = assets/words/<img>.webp) ───────────
# 한글 표기, 이미지, 학습 섬(0 = 스티커 전용)
WORDS = [
    ('아기', 'agi', 1), ('나비', 'nabi', 1), ('오이', 'oi', 1), ('바나나', 'banana', 1),
    ('나무', 'namu', 2), ('모자', 'moja', 2), ('사자', 'saja', 2), ('가지', 'gaji', 2),
    ('바지', 'baji', 2), ('하마', 'hama', 2), ('자두', 'jadu', 2), ('오리', 'ori', 2), ('소', 'so', 2),
    ('도토리', 'dotori', 3), ('포도', 'podo', 3), ('치즈', 'cheese', 3), ('토마토', 'tomato', 3),
    ('주스', 'juice', 3), ('고래', 'gorae', 3), ('게', 'ge', 3), ('배', 'bae', 3),
    ('파도', 'pado', 3), ('피아노', 'piano', 3), ('조개', 'jogae', 3),
    ('곰', 'gom', 4), ('별', 'byeol', 4), ('달', 'dal', 4), ('산', 'san', 4), ('공', 'gong', 4),
    ('문', 'mun', 4), ('밤', 'bam', 4), ('감', 'gam', 4), ('눈', 'nun', 4), ('손', 'son', 4),
    ('발', 'bal', 4), ('집', 'jip', 4), ('우산', 'usan', 4), ('수박', 'subak', 4),
    ('거북이', 'geobugi', 4), ('물고기', 'mulgogi', 4), ('고구마', 'goguma', 4),
    # 스티커북 전용(커리큘럼 밖, 소리만 들려줌)
    ('우유', 'uyu', 0), ('사과', 'sagwa', 0), ('딸기', 'ttalgi', 0), ('레몬', 'lemon', 0),
    ('불가사리', 'bulgasari', 0), ('코끼리', 'kokiri', 0), ('토끼', 'tokki', 0), ('나무', 'namu', 0),
]
# 'namu'가 중복되므로 제거(스티커 전용 중복 방지)
_seen, _w = set(), []
for w in WORDS:
    if w[1] in _seen:
        continue
    _seen.add(w[1])
    _w.append(w)
WORDS = _w

# ── 섬(커리큘럼) ─────────────────────────────────────
ISLANDS = [
    dict(id=1, name='소리숲', bg='island1', mood='sunny',
         new=['ㅏ', 'ㅣ', 'ㅗ', 'ㅜ', 'ㅇ', 'ㄱ', 'ㄴ', 'ㅂ'], batang=False),
    dict(id=2, name='과일마을', bg='island2', mood='sunny',
         new=['ㅁ', 'ㅅ', 'ㅈ', 'ㄷ', 'ㄹ', 'ㅓ', 'ㅡ', 'ㅎ'], batang=False),
    dict(id=3, name='바다나라', bg='island3', mood='sunny',
         new=['ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅐ', 'ㅔ'], batang=False),
    dict(id=4, name='하늘성', bg='island4', mood='dusk',
         new=[], batang=True),   # 받침 섬: 새 자모는 없고 '받침' 위치를 배운다
    dict(id=5, name='달빛 도서관', bg='island5', mood='night',
         new=[], batang=True, reading=True),  # 낱말 읽기(소리 없이 글자를 보고 그림 고르기)
]

# ── 음성 문구 ────────────────────────────────────────
PRAISE = [
    ('p1', '와, 정말 잘했어!'), ('p2', '멋져요!'), ('p3', '딩동댕! 맞았어요!'),
    ('p4', '우와, 최고야!'), ('p5', '대단해, 대단해!'), ('p6', '짝짝짝! 잘했어요!'),
    ('p7', '역시 별콩이 친구!'), ('p8', '반짝반짝, 정답이에요!'),
    ('p9', '정말 똑똑하다!'), ('p10', '오예! 또 맞췄네!'),
]
RETRY = [
    ('r1', '어? 다시 해볼까?'), ('r2', '괜찮아, 한 번 더!'), ('r3', '이 소리를 잘 들어봐.'),
    ('r4', '거의 다 왔어!'), ('r5', '천천히, 다시 해보자.'),
]
PROMPTS = [
    ('hello_first', '안녕! 나는 별콩이야. 같이 놀자!'),
    ('welcome', '보고 싶었어! 어서 와!'),
    ('find_sound', '이 소리 어디 있지?'),
    ('find_pic', '어떤 그림일까?'),
    ('find_word', '이 글자는 뭐라고 읽을까?'),
    ('merge_intro', '글자를 합체해 보자!'),
    ('merge_hint', '자음 요정과 모음 요정을 합체 기계에 넣어 줘!'),
    ('trace_intro', '별빛을 따라 써 보자!'),
    ('cook_intro', '손님이 기다려요! 재료를 순서대로 넣어 주세요.'),
    ('match_intro', '짝꿍을 찾아보자!'),
    ('boss_intro', '쉿구름이 소리를 훔쳐갔어! 소리를 들려줘서 물리치자!'),
    ('boss_win', '쉿구름이 웃었어요! 소리가 돌아왔어!'),
    ('door', '문을 골라 봐!'),
    ('chest_pick', '상자를 하나 골라 봐!'),
    ('new_letters', '새로운 글자 친구를 만나 보자!'),
    ('hatch', '와! 별콩이가 알에서 깨어났어!'),
    ('evolve', '별콩이가 쑥쑥 자랐어!'),
    ('bye', '오늘은 여기까지! 내일 또 만나자!'),
    ('sleepy', '별콩이가 졸려요. 잘 자!'),
    ('new_card', '새 친구가 생겼어!'),
    ('golden', '황금 요정이다! 잡아라!'),
    ('rescue', '숨어 있던 요정을 구했어!'),
    ('combo', '대단해! 연속으로 맞췄어!'),
    ('great_day', '정말 멋진 하루였어!'),
    ('tap_me', '나를 눌러 봐!'),
    ('parent', '어른이 도와주세요.'),
]

SFX = [  # (파일, 프롬프트, 길이초)
    ('tap', 'soft cute bubble pop tap sound, short, gentle', 0.6),
    ('correct', 'bright magical sparkle chime ascending, happy kids game success, short', 1.2),
    ('wrong', 'gentle soft wobble boing, friendly, not negative, very short', 0.7),
    ('pop', 'balloon pop with tiny sparkle, cute, short', 0.8),
    ('merge', 'magical poof whoosh with twinkling sparkles, machine merge, kids game', 1.6),
    ('star', 'collecting a shiny star coin ding, cute', 0.8),
    ('chest', 'treasure chest opening with magical fanfare and sparkles, kids game, joyful', 2.5),
    ('evolve', 'magical growth transformation with rising choir and sparkles, joyful kids game', 3.0),
    ('whoosh', 'soft airy whoosh transition, light, kids game', 0.8),
    ('flip', 'card flip soft click, cute', 0.5),
    ('door', 'cute wooden door creak open with a magical sparkle', 1.2),
    ('boss_hit', 'cartoon magical beam hit with cute impact and sparkle, not violent', 1.2),
    ('boss_win', 'cheerful victory jingle with a soft rainbow glissando, kids game', 2.5),
    ('golden', 'special rare golden sparkle shimmer jingle, magical', 1.5),
    ('hatch', 'egg cracking gently then magical sparkle chime and a baby creature chirp, cute', 2.5),
]


def main():
    letters = {}
    for c, n in CONS:
        letters[c] = dict(id=c, kind='cons', name=n, sound=syl(c, 'ㅏ'))
    for v, n in VOWS:
        letters[v] = dict(id=v, kind='vow', name=n, sound=syl('ㅇ', v))

    words = []
    all_syl = set()
    for w, img, isl in WORDS:
        parts = list(w)
        for p in parts:
            all_syl.add(p)
        words.append(dict(w=w, img=img, island=isl, syl=parts))

    # 합체 기계용 음절: 모든 자음 × 모음, 그리고 받침 음절(섬 4)
    combos = {}
    for c, _ in CONS:
        for v, _ in VOWS:
            s = syl(c, v)
            combos[s] = [c, v, '']
            all_syl.add(s)
    for w in words:
        for p in w['syl']:
            c, v, t = decompose(p)
            combos[p] = [c, v, t]

    data = dict(
        letters=list(letters.values()),
        islands=ISLANDS,
        words=words,
        syllables={s: combos[s] for s in sorted(combos)},
        praise=[k for k, _ in PRAISE],
        retry=[k for k, _ in RETRY],
    )
    os.makedirs(os.path.join(ROOT, 'data'), exist_ok=True)
    with open(os.path.join(ROOT, 'data', 'content.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)

    # 오디오 생성 목록
    jobs = []
    for l in letters.values():
        nm = l['name']
        jobs.append(dict(path=f"name/{ord(l['id']):x}", text=(f"{nm}, {nm}, {nm}" if len(nm) == 1 else nm), voice='clear'))
    for s in sorted(combos):
        jobs.append(dict(path=f"syl/{ord(s):x}", text=f"{s}, {s}, {s}", voice='clear'))
    for w in words:
        if len(w['w']) == 1:   # 한 글자 낱말은 음절과 같은 방식으로 안정화
            jobs.append(dict(path=f"word/{w['img']}", text=f"{w['w']}, {w['w']}, {w['w']}", voice='clear'))
        else:
            jobs.append(dict(path=f"word/{w['img']}", text=w['w'], voice='clear'))
    for k, t in PRAISE + RETRY + PROMPTS:
        jobs.append(dict(path=f"line/{k}", text=t, voice='guide'))
    sfx = [dict(path=f"sfx/{n}", prompt=p, seconds=s) for n, p, s in SFX]
    with open(os.path.join(ROOT, 'data', 'audio_jobs.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(voice=jobs, sfx=sfx), f, ensure_ascii=False, indent=1)
    print(f"letters={len(letters)} syllables={len(combos)} words={len(words)} "
          f"voice_jobs={len(jobs)} sfx={len(sfx)} chars={sum(len(j['text']) for j in jobs)}")


if __name__ == '__main__':
    main()
