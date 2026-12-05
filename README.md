# NOVA_frontend

NOVA의 화면을 모은 레포입니다. 거주자가 쓰는 대시보드와, 실제 하드웨어 없이 전체 과정을 보여 주는 시뮬레이터가 들어 있습니다.

> 26-2 한양대학교 소프트웨어공학 프로젝트 (LG전자 협업)

## 프로젝트 구조

```text
NOVA_frontend/
├── dashboard/               # 거주자의 대시보드 (Vite, React 18, TypeScript, TanStack Query)
│   ├── src/
│   │   ├── pages/           # 화면: 현재 상황, 실행 흐름, 실패 처리, 매핑, 로봇, 기록, 루틴, 로그인
│   │   ├── components/      # 안전 바(비상 정지, 일시 정지), 레이아웃, 로그인 확인, 아이콘
│   │   ├── live/            # 실시간 WebSocket: 허브가 보내는 실행 이벤트
│   │   ├── map/             # 집 지도: 2D 평면도와 3D 모델
│   │   ├── api/             # API 명세에서 만든 타입과 클라이언트
│   │   ├── mocks/           # 서버 없이 도는 브라우저 목(MSW)과 데모 데이터
│   │   └── test/            # Vitest 테스트
│   ├── api/                 # NOVA_backend의 API 명세 사본 (backend-server.yaml)
│   ├── public/              # 아이콘, 매니페스트, 집 모양 3D 파일
│   ├── tools/               # 새 스캔에서 지도를 다시 만드는 스크립트
│   └── Dockerfile           # 대시보드 이미지 (nginx, port 8080)
├── simulator/               # Unity와 웹 시뮬레이터: 카메라 로봇이 스위치를 찾아 누르는 전 과정 (S1~S7)
│   ├── Assets/              # 장면, 런타임 스크립트, 모델과 재질
│   ├── BlenderSrc/          # 로봇과 가구 모델을 만드는 Blender 스크립트
│   └── web/                 # 브라우저에서 도는 같은 데모 (three.js), 허브와 연결 가능
└── .github/workflows/       # 대시보드 이미지 빌드, 웹 시뮬레이터 GitHub Pages 배포
```

## 실행

```bash
# 대시보드: 서버 없이 브라우저 목으로 실행
cd dashboard
npm install
npm run dev          # http://localhost:5173
npm test

# 시뮬레이터: 웹 데모는 브라우저로 simulator/web/index.html을 열면 됩니다
```

자세한 내용은 [dashboard/README.md](dashboard/README.md)와 [simulator/README.md](simulator/README.md)에 있습니다.

## 표준

팀 표준(공통 규칙 C-01~C-13, 데이터 모델, 실행 로그, AI 출력, 레포별 의무)은 [개발 위키의 Standards](https://sweg9.github.io/NOVA_document/standards/)에 있습니다.

## 관련 레포

| 레포 | 내용 |
|---|---|
| [NOVA_backend](https://github.com/sweg9/NOVA_backend) | 대시보드가 부르는 서버와 집의 허브 |
| [NOVA_AI](https://github.com/sweg9/NOVA_AI) | 인식과 확인 모델 |
| [NOVA_document](https://github.com/sweg9/NOVA_document) | 개발 위키, 논문, 발표 자료 |
| [NOVA](https://github.com/sweg9/NOVA) | 모든 코드를 실행 위치별로 모은 레포 |

이 레포는 2026-12-05에 `live-demo`(→ `dashboard/`)와 `sim-demo`(→ `simulator/`)를 커밋 기록과 함께 합쳐 만들었습니다. 두 원래 레포는 삭제했고, live-demo의 브랜치(`demo/film`, `present/ko`, `dash/situation-plan`)는 이 레포로 옮겼습니다.
