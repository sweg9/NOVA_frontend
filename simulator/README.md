# simulator

카메라를 갖춘 가정용 로봇이 벽 스위치를 인식하고 능동형 루틴의 일부로 조작하는 모습을 보여 주는 Unity 시뮬레이터 데모로, NOVA_frontend 저장소의 `simulator/`에 있습니다. 현대식 주택 장면에서 검출부터 학습까지 전체 과정을 차례로 보여 줍니다.

시스템의 모든 부분은 실행 위치별로 [NOVA](https://github.com/sweg9/NOVA)에도 모여 있습니다: `actuator/simulator/`.

## 프로젝트 구조

```text
simulator/
├── Assets/
│   ├── Scripts/            # 런타임: Bootstrap (장면 생성), House, RobotRig, DemoDirector (S1~S7),
│   │                       #   ControlPoint, PathGrid (A*), Hud, CamRig, 재질, 모델, 사운드
│   ├── Editor/             # Setup (프로젝트 설정, 빌드), AutoRun (플레이 모드 자동화)
│   ├── Scenes/             # Main.unity
│   └── Resources/          # FBX 모델, 베이크된 재질, 셰이더
├── BlenderSrc/             # 로봇과 가구를 생성하는 Blender 스크립트 (lib.py가 FBX 내보내기), 그리고 .blend
├── web/                    # 같은 빠른 데모의 브라우저 버전 (index.html, vendor/의 three.js r149), hub가 구동 가능
├── Packages/, ProjectSettings/   # Unity 6000.5.4f1 프로젝트 파일
└── skills/                 # harness, git submodule
```

## 과정

| 단계 | 내용 |
|---|---|
| S1 | 로봇 카메라 영상에서 후보 스위치 검출 |
| S2 | 각 스위치를 기기에 매핑하고 테스트 펄스로 검증 |
| S3 | 사용자에게 루틴 제안 (자동 모드에서는 자동 승인) |
| S4 | 루틴을 트리거하고 의도 파악 |
| S5 | 제어 채널 선택 (무선 우선, 실패 시 물리적 누르기로 대체) |
| S6 | Safety Guard 확인 후 팔 경로 계획과 누르기 |
| S7 | 결과로 채널 성공 추정치 갱신 |

## 실행

- Unity 6000.5.4f1, built-in render pipeline, Mono
- 프로젝트를 열고 Play를 누릅니다. 장면은 런타임에 스스로 만들어집니다(`Assets/Scripts/Bootstrap.cs`).
- 로봇 모델은 두 가지입니다(`Assets/Scripts/RobotRig.cs`). **CLOiD**는 두 팔을 가진 원래의 실물 같은 로봇입니다. **Robot arm demo**(`tracked`)는 수직 레일이 달린 궤도형 베이스이며, 레일 위의 캐리지에 웹캠과 정면으로 곧게 누르는 피스톤 액추에이터가 달려 있습니다. 시작 화면에서 어느 로봇을 실행할지 묻고(선택은 기억됩니다), M을 누르면 시작 화면으로 돌아갑니다. Player 빌드는 `-robot tracked|cloid`도 받습니다.
- 에디터 메뉴 `CLOiD > Setup project`는 재질과 장면을 다시 생성합니다.
- 빠른 데모: 스위치 하나(SW-01)를 인식해 거실 조명에 매핑하고, 저녁 귀가 트리거가 발생하며, WIFI 채널(스마트 플러그)이 실패하면 로봇이 직접 스위치를 누르고 CV로 조명을 확인합니다. Player 빌드는 `-quickdemo`를 받습니다.
- 발표용 웹 데모: 브라우저에서 `web/index.html`을 엽니다(Unity와 인터넷이 필요 없으며, three.js r149가 `web/vendor`에 포함되어 있습니다). 어느 로봇으로든 같은 빠른 데모를 실행하며, H를 누르면 스위치 근처에 사람을 두어 Safety Guard의 취소를 보여 줍니다.
- hub로 구동(C-13, FR-11): `NOVA_backend`의 `settings/hub.yaml`에서 `hand: unity_sim`으로 hub를 시작한 다음, `web/index.html?hub=ws://127.0.0.1:8765`(`sim_port`)를 엽니다. hub의 RAL이 `go_to_spot`, `press`, `release`, `stop`, `reset`을 보내고 페이지가 각각에 응답합니다(메시지는 `NOVA_backend`의 `src/backend/hub/ral/unity_sim.py`에 있습니다). 지점은 `living_wall_1`(SW-01, 펜던트 조명), `living_panel`(SW-02의 A1, 스탠드 조명; TG-01의 A2, 선풍기), `living_strip`(PS-01, 선풍기에 전원을 공급하는 멀티탭)이며, 그 밖의 지점은 패널 위치에 표시됩니다. 정지 후에는 펌웨어와 마찬가지로 hub가 reset할 때까지 페이지가 누르기를 거부합니다. Unity 빌드는 아직 hub에 연결되지 않습니다.
- Headless 빌드: `-executeMethod Setup.Build`(macOS)와 `Setup.BuildWin`(Windows)이 `Builds/`에 결과를 씁니다.

## 조작

| 키 | 동작 |
|---|---|
| W A S D / 방향키 | 로봇 주행 (Shift로 달리기) |
| 바닥 클릭 | A* 경로 탐색으로 그 위치까지 이동 |
| Space | 빠른 데모 시작 또는 정지 (약 25초) |
| L | 전체 데모 시작 (약 4분) |
| R / G | 저녁 / 취침 루틴 실행 |
| H | 위험 요소 주입 (스위치 근처의 사람) |
| C / F / V | 카메라 순환 / 전체 보기 / 로봇 시점 |
| Q / E, 마우스 오른쪽 버튼 | 카메라 궤도 회전 |
| 1 / 2 (시작 화면) | 로봇 선택: CLOiD 또는 robot arm demo |
| M | 시작 화면으로 돌아가 로봇 선택 |
| T | 월드 초기화 |
| Esc | 현재 미션 취소 |



## Skills와 표준

`skills/`는 [harness](https://github.com/sweg9/harness) 저장소의 git submodule이며, 팀이 공유하는 표준과 skill을 담고 있습니다.

```bash
git clone --recurse-submodules <this repo>
git submodule update --init            # 이미 클론한 저장소에서
git submodule update --remote skills   # 최신 skills로 이동한 뒤 커밋
```
