# 오운완

혼자 쓰는 운동 기록 웹 앱입니다. 앱 스토어 없이 홈 화면에 추가해서 앱처럼 씁니다.

**주소: https://marcellojung.github.io/ounwan/**

- 세트·무게·횟수 기록과 다음 무게 추천, 휴식 타이머, 지난 기록과 달력
- **내 루틴**: 운동을 골라 순서와 세트·횟수를 직접 정하고, 요일마다 넣기
- 실제 해부학 자료로 만든 3D 몸으로 보는 동작 시범, 엑스레이 보기, 유튜브 자세 영상
- **엑스레이 기본기**: 스쿼트, 힙 힌지, 밀기, 당기기 등 열 가지 움직임을 바른 자세 → 흔한 실수 → 연습 순서로 배우기
- **따라 하는 스트레칭**: 뻐근한 부위와 시간만 고르면 이어서 보여 주고 좌우와 시간을 세 줌 (동작 시간과 인터벌 조절, 멈춘 곳부터 이어 하기, 자세·주의점·호흡을 읽어 주는 AI 코치 음성, 하는 도중에도 목소리와 속도 바꾸기)
- **배경 음악**: 요가, 편안한, 신나는 음악을 스트레칭과 운동에서 따로 고르기. 트레이너가 말할 때는 작아짐
- **오늘 체크**: 운동, 스트레칭, 몸무게, 직접 만든 습관
- **내 계획**: 목표와 요일로 주간 운동과 하루 칼로리·단백질을 정하고, 근육 회복에 맞춰 오늘 할 운동을 권함
- **통계**: 주간 목표와 이어진 주, 볼륨, 근육별 세트, 예상 1RM, 몸무게
- 휴식이 끝났는데 한참 조작이 없으면 소리로 다시 부르기
- 운동 중에 잠금화면 재생 카드로 현재 세트와 남은 휴식 시간 보기
- 한 번 열어 두면 인터넷 없이도 실행 (영상, 처음 듣는 AI 음성과 음악만 인터넷 필요)

## 아이폰에 설치하기

iOS 16.4 이상을 권장합니다.

1. **사파리**로 https://marcellojung.github.io/ounwan/ 을 엽니다. 카카오톡 같은 앱 안에서 열었다면 사파리로 다시 여세요.
2. **공유** 버튼(네모에서 화살표가 위로 나가는 모양)을 누릅니다. 안 보이면 **⋯** 안에 있습니다.
3. 목록을 내려 **홈 화면에 추가**를 누르고, 오른쪽 위 **추가**를 누릅니다.
4. 홈 화면의 **오운완** 아이콘으로 엽니다.

사파리와 홈 화면 앱은 기록을 따로 저장합니다. 설치한 뒤에는 아이콘으로만 여세요.

## 안드로이드에 설치하기

1. **크롬**으로 https://marcellojung.github.io/ounwan/ 을 엽니다. 다른 앱 안에서 열었다면 크롬으로 다시 여세요.
2. 오른쪽 위 **⋮** 메뉴에서 **홈 화면에 추가**를 누릅니다. **앱 설치**로 보이기도 합니다.
3. **설치**를 누릅니다.
4. 홈 화면이나 앱 목록의 **오운완** 아이콘으로 엽니다.

크롬에서 이 사이트의 데이터를 지우면 기록도 함께 지워집니다.

## 알아 둘 점

- **기록은 폰 안에만 저장됩니다.** 서버로 보내지 않습니다. 폰을 바꾸거나 앱을 지우기 전에 설정 → 백업 → **내보내기**로 파일을 저장하고, 새 폰에서 **불러오기**를 하세요.
- **다른 앱의 음악을 들으려면** 설정에서 **배경 음악**과 **잠금화면에 표시**를 끄세요. 켜 두면 운동하는 동안 다른 음악 앱의 소리가 멈춥니다.
- **새 버전**은 인터넷에 연결된 상태로 앱을 열어 두면 받습니다. 바뀌지 않으면 앱을 완전히 닫았다가 다시 여세요. 아이콘을 지우고 다시 설치하면 기록이 사라질 수 있습니다.
- 칼로리, 회복, 1RM은 모두 어림값입니다. 아프면 멈추고 전문가와 상의하세요.

## 3D 몸 모형의 출처

`js/body/body.bin`은 아래 자료의 근육과 뼈를 다듬고 줄여 만든 파일이며, 원본과 같은 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ko)으로 나눕니다.

- [Z-Anatomy](https://www.z-anatomy.com) – The libre 3D atlas of anatomy – CC BY-SA 4.0
- BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International

## AI 음성

스트레칭 안내 음성은 사람이 녹음한 것이 아니라 [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS)(Apache 2.0)로 만든 AI 목소리입니다. 실제 인물의 목소리를 본뜨지 않았습니다.

## 배경 음악의 출처

모두 만든 사람이 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.ko)으로 공개한 곡입니다. 길이와 소리 크기만 다듬었습니다.

- [20 Minute Meditation 1](https://archive.org/details/holizna-cc-0-20-minute-meditation-1) – HoliznaCC0
- [20 Minute Meditation 3](https://archive.org/details/holizna-cc-0-20-minute-meditation-2) – HoliznaCC0
- [20 Minute Meditation 6](https://archive.org/details/holizna-cc-0-20-minute-meditation-2) – HoliznaCC0
- [A Cup of Tea](https://opengameart.org/content/lofi-compilation) – TAD
- [Cat Caffe](https://opengameart.org/content/lofi-compilation) – TAD
- [Countryside](https://opengameart.org/content/lofi-compilation) – TAD
- [Virtual Rush](https://opengameart.org/content/virtual-rush) – vitalezzz
- [Midnight Cruiser](https://opengameart.org/content/midnight-cruiser) – Zane Little Music
- [Funky House](https://opengameart.org/content/funky-house) – Of Far Different Nature
- [Hella Bumps](https://opengameart.org/content/hella-bumps-menu-music) – The Cynic Project
