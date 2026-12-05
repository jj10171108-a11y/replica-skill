# 서드파티 스킬 출처

모두 MIT 라이선스. 원본에서 필요한 스킬만 골라 그대로 복사했고 내용은 수정하지 않았다.
설치 전에 설치 스크립트·훅·네트워크 호출을 읽어 확인했다. 외부로 전송하는 코드는 없고, gstack-game 전처리는 `~/.gstack`에 로컬 로그만 남긴다.
원본의 `.claude/settings.json`(광범위한 Bash 허용 목록)은 가져오지 않았다.

| 원본 | 커밋 | 설치한 스킬 |
|---|---|---|
| https://github.com/fagemx/gstack-game | 7259ab9 | feel-pass, build-playability-review, player-experience, game-ux-review, game-visual-qa, playtest, asset-review, balance-review, prototype-slice-plan, game-qa, gstack-game(라우터+bin) |
| https://github.com/baxatron-git/claude-game-design-suite | 5dd265a | core-loop-designer, economy-progression-designer, player-experience-modeler, ui-ux-systems-designer, playtest-protocol-designer |

## 설치하지 않고 기능만 구현한 것
- https://github.com/revfactory/showreel (ae09a4a, MIT): ElevenLabs 한국어 나레이션 노하우(보이스 설정, 화면 표기와 발음 표기 분리, 바뀐 줄만 재생성, 숫자·약어 발음 규칙)를 `hangul-game/tools/gen_audio.py`에 직접 구현.
## 설치하지 않은 것
- Yakoub-ai/phaser4-gamedev: 이 게임은 Phaser 없이 가벼운 웹 구현이라 해당 없음. 대신 모바일 입력·오디오 해제 같은 일반 원칙만 참고.
