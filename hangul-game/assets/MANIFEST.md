# 에셋 목록

모든 이미지는 Higgsfield `gpt_image_2_6`(quality high, 2k)로 생성. 스타일: 부드러운 3D 클레이/비닐 토이, 파스텔, 외곽선 없음.
캐릭터 변형은 기준 시안(`byeolkong`)을 참조 이미지로 넣어 일관성 유지. 원본(2048px+)은 용량 문제로 저장소에서 제외했고, 아래 job_id로 Higgsfield 계정에서 다시 받을 수 있다.

| 파일 | 설명 | job_id |
|---|---|---|
| chars/byeolkong | 주인공 별콩이(아기 단계, 2단계) | dfb95c0c-08f2-491b-9f8e-e29a66c6e63c |
| chars/evo1_egg | 진화 1단계 알 | 64ed418b-6a42-4b35-9c2a-c35ea8291704 |
| chars/evo3_kid | 진화 3단계 꼬마 | 5e540e86-bfc6-4d1f-9f43-791ea3519001 |
| chars/evo4_captain | 진화 4단계 별빛 대장 | b42ab319-d50f-4c7c-a437-c87d12de8665 |
| chars/pose_cheer / pose_sleep / pose_think | 환호 / 졸음 / 갸우뚱 | d41aed10-… / c27a10a4-… / f4c8ce9b-… |
| chars/fairy_c | 자음 요정 몸체(배지 비어 있음, 글자는 코드로 렌더) | 1e27d352-c2f7-439e-a274-5d63d98af8b4 |
| chars/fairy_v | 모음 요정 몸체 | 24f1cc2a-c6e3-4266-a9b6-beaa60773711 |
| chars/cloud_boss | 쉿구름(보스) | 3427b691-e757-4eec-a8f4-c938af862181 |
| chars/cloud_happy | 풀려난 쉿구름 | 3b1f5818-0d83-4ab3-96a5-b92724cbe6c8 |
| items/chest_closed / chest_open | 보상 상자 | 8599abcb-… / 2cae3a54-… |
| bg/island1~5 | 소리숲 / 과일마을 / 바다나라 / 하늘성 / 달빛도서관 | 6ce4efd0 / 2f88eb73 / 31cf84b4 / 3d48c0e3 / 89dfb8a2 |
| bg/map | 월드 지도 | 38345629-170f-4595-8c59-463a2b473ee0 |
| bg/title | 타이틀 배경 | 5f414bc1-9121-49c2-b429-c21a6c6457c4 |
| words/* (48) | 낱말 그림 카드 4시트 | 0f2ff487 / a985fa45 / 88862327 / aaceee34 |
| ui/* (12) | 별, 버튼, 앨범, 선물, 보석, 코인, 하트, 손가락 힌트 | 17d67332-05e9-4958-bda6-261000abb899 |
| items/* (11) | 꾸미기 모자·소품 | 332b5fe8-789d-4add-bb56-0d8fc8681cc3 |

## 알려진 사항
- 해적 모자(해골 무늬)는 유아용으로 부적절해 제외했다.
- 쉿구름(보스) 표정이 다소 매섭다. 풀려난 버전(`cloud_happy`)과 대비되는 연출용이지만, 아이 반응을 보고 순하게 재생성할 수 있다.
- 한글 글자는 이미지에 넣지 않았다(AI 이미지의 한글은 자주 깨짐). 모든 글자는 게임에서 폰트로 렌더한다.
- 낱말 그림 중 `agi`(아기)는 사람 아기 그림이다. 필요하면 다른 그림으로 교체한다.
