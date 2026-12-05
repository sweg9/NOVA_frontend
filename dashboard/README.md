# dashboard

NOVA 거주자용 대시보드로, NOVA_frontend 저장소의 `dashboard/`에 있습니다(Vite, React 18, TypeScript, TanStack Query; 위키: [Stack > Web app](https://sweg9.github.io/NOVA_document/overview/stack)). `NOVA_backend` API와만 통신하며, 타입은 그 명세에서 생성합니다.

시스템의 모든 부분은 실행 위치별로 [NOVA](https://github.com/sweg9/NOVA)에도 모여 있습니다: `server/dashboard/`.

## 프로젝트 구조

```text
dashboard/
├── src/
│   ├── pages/              # 화면: 현재 상태, 실행 흐름, 실패, 매핑, 로봇, 기록, 루틴, 로그인
│   ├── components/         # 안전 바 (비상 정지, 일시 정지), 레이아웃, 로그인 게이트, 아이콘
│   ├── live/               # 실시간 WebSocket: hub 순서대로 오는 실행 이벤트와 그 라벨
│   ├── map/                # 집 지도: 하나의 데이터 모델(model.ts)로 그리는 2D 평면도와 3D 모델
│   ├── api/                # API 명세에서 만든 타입 클라이언트와 hook; 실시간 이벤트와 지도는 proposed.ts
│   ├── mocks/              # 모든 경로의 MSW mock: 데모 데이터, 집 배치, 취침 시나리오
│   └── test/               # 같은 mock을 사용하는 Vitest 테스트
├── api/backend-server.yaml # NOVA_backend의 API 명세 사본 (npm run api:sync)
├── public/                 # 아이콘, manifest, scan/home-shape.glb (LiDAR 형상, 텍스처 없음)
├── tools/                  # scan-to-glb.mjs, scan_to_plan.py: 새 스캔으로 지도 재구성
├── docs/proposed-api.md    # 대시보드 제안 중 API에 채택된 것과 아직 제안 중인 것
├── deploy/nginx.conf       # 대시보드 이미지의 웹 서버
├── Dockerfile              # 대시보드 이미지 (nginx, non-root, 포트 8080)
└── skills/                 # harness, git submodule
```

## 실행

```bash
npm install          # src/api/schema.d.ts와 public/mockServiceWorker.js도 생성
npm run dev          # http://localhost:5173, 브라우저 mock(MSW)이 응답
npm run dev:real     # 같은 앱을 실제 server에 연결; /api는 VITE_API_TARGET으로 프록시
npm test             # Vitest, 같은 mock 사용
npm run build
```

- **Mock.** `src/mocks/`가 브라우저 안에서 명세의 모든 경로에 데모 데이터로 응답하므로, server 없이도 앱이 동작합니다. 페이지 밖으로 나가는 것은 없습니다. 새로고침하면 데이터가 처음부터 다시 시작됩니다. 실시간 WebSocket으로 hub의 순서와 형식(NOVA_backend 0.6.0)에 맞춰 취침 시나리오를 재생하고, 비상 정지, Try again, Leave it, 이동 지시, 상황에 대한 예/아니오 응답에 대해 hub처럼 동작합니다. 데모 비밀번호: `nova-demo` (mock 전용).
- **API 메모.** 0.5.0과 0.6.0에서 채택된 것과 아직 제안 중인 것: [docs/proposed-api.md](docs/proposed-api.md). 실시간 이벤트 타입과 집 지도(`HomeLayout`)는 명세에서 가져와 `src/api/proposed.ts`에 있습니다.
- **실제 server.** `VITE_API_TARGET`의 기본값은 `http://127.0.0.1:8000`입니다. [NOVA_backend의 README](https://github.com/sweg9/NOVA_backend#실행)에 나온 대로 server와 hub를 이 컴퓨터에서 실행합니다(`--demo-scenarios`는 데모 시나리오를 재생합니다). 프록시는 ingress처럼 `/api`를 제거합니다. 클러스터를 대상으로 할 때는 그 `/api`까지 포함합니다: `VITE_API_TARGET=https://sweg9.localhost:8443/api`. 다른 대상은 `.env.local`에 두며, 이 파일은 절대 커밋하지 않습니다(C-10).
- **API 타입.** `api/backend-server.yaml`은 팀의 계약인 `NOVA_backend`의 `openapi/backend-server.yaml` 사본입니다. `npm run api:sync`는 옆에 체크아웃된 저장소에서 이를 다시 복사하고 타입을 재생성합니다.

## 화면

| 화면 | 상태 | 요구사항 |
|---|---|---|
| 로그인, 로그아웃 | 구현됨 (`/me`, `/login`, `/logout`) | C-10 |
| 안전 바: 모든 화면의 비상 정지와 일시 정지 | 구현됨. 일시 정지는 `GET /proactive`에서 상태를 읽음 | FR-10, FR-06, C-04, C-06 |
| 홈: 상황, 로봇, 실행, 로봇과 경로가 표시된 지도 | 구현됨 (`situation`, `robot`, `visits`, `run.progress`) | FR-05, FR-09 |
| 상황 → 실행: 계획, hub가 물을 때 예/아니오, 기기별 무선 결과, 방문 순서, 누르기 진행 상황 | 구현됨 | FR-05, FR-06, FR-07, FR-09 |
| 실패: Try again, Leave it | 구현됨 (각 실행의 `resolution`) | C-09, C-08 |
| 매핑: 방별 및 지도 위; 확인 또는 거부 | 구현됨. 기기 변경과 재확인은 API 경로를 기다리는 중이며, 지도는 `GET /map`을 기다리는 중 | FR-02, C-08 |
| 로봇 보내기: 지도 위에 순서대로 지정한 정지 지점 | 구현됨 (`POST /robot/route`, `robot.route`) | C-04, C-08 |
| 기록 및 통계 | `GET /runs`로 구현됨 | FR-12, C-07 |
| 루틴: 유지, 시간 변경, 삭제, 각 루틴이 얼마나 자율적으로 동작하는지 | 구현됨 (`POST /routines/{id}/feedback`) | FR-04, FR-06, C-06, C-03 |

- 실시간 카메라 화면은 없습니다: 영상은 집 밖으로 나가지 않습니다(C-05).

## 배포: 대시보드 이미지

2026-11-25 아키텍처에서 대시보드는 k3s에서 FastAPI 옆에 있는 pod입니다. ingress는 `/`를 대시보드로, `/api`를 FastAPI로(접두사 제거), `grafana.` 서브도메인을 Grafana로 보냅니다. 따라서 대시보드와 API가 하나의 origin을 공유하고, 세션 쿠키는 `SameSite=Strict`로 유지됩니다.

```bash
docker build -t nova-dashboard:local .
docker run --rm -p 8080:8080 nova-dashboard:local     # http://localhost:8080, 프로브용 /healthz
```

- **이미지** (`Dockerfile`, `deploy/nginx.conf`): 빌드된 앱을 `nginx-unprivileged`에 올렸으며, 포트 **8080**, non-root(uid 101)입니다. 읽기 전용 루트 파일 시스템과 `/tmp` emptyDir로, capability 없이 실행됩니다. 정적 파일만 있습니다: 비밀 정보 없음, mock 없음(그 worker는 `dist/`에서 제외), 텍스처 스캔 없음(C-05, C-10). `.dockerignore`는 `local/`과 `.env*`를 빌드 컨텍스트에서 제외합니다.
- **모든 응답의 헤더:** 이 origin만 허용하는 CSP(3D 모델 디코더용 `'wasm-unsafe-eval'`), HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, 카메라와 마이크를 끄는 `Permissions-Policy`. 이 pod에 도달한 `/api/*`는 앱이 아니라 항상 404로 응답합니다.
- **CI** (`.github/workflows/dashboard-image.yml`): 모든 pull request에서 타입 검사, 테스트, 빌드, 이미지 빌드를 수행하고, `main`에서는 `ghcr.io/sweg9/nova-dashboard:latest`와 `:<commit>`을 push합니다.
- **NOVA_backend의 `deploy/k8s/server/web.yaml`용** (NOVA_backend에서 관리): `containerPort: 8080`; `runAsNonRoot: true`, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`, `capabilities: {drop: [ALL]}`이 포함된 `securityContext`; `/tmp`의 `emptyDir`; `/healthz` 프로브; `web` pod에 egress가 없는 NetworkPolicy(브라우저는 이 pod가 아니라 ingress를 통해 `/api`에 도달합니다). 그런 다음 `kustomization.yaml`에 `web.yaml`을 추가하고 `ingress.yaml`의 `/` 경로 주석을 해제합니다.

## 지도: 2D 평면도와 3D 모델

지도는 2D와 3D를 전환할 수 있습니다. 둘 다 같은 데이터(`src/map/model.ts`)를 그리므로, 표시, 연결, 로봇이 같은 위치에 놓입니다.

- **평면도.** 방, 직선 벽(빈 곳은 문), 가구 상자가 `src/mocks/layout.ts`에 있으며, 지도 팀의 2026-11-24 LiDAR 스캔으로 측정하고 손으로 반듯하게 다듬었습니다. 스위치와 기기 위치는 지도 팀이 표시하기 전까지 추정값입니다.
- **3D 소스.** `Model`(기본값)은 평면도에서 깔끔한 벽, 바닥, 가구를 만듭니다. `Scan`은 원본 LiDAR 형상인 `public/scan/home-shape.glb`(텍스처 없음)를 보여 줍니다. `Photo`는 텍스처 스캔을 보여 주며, 이 파일은 소유자 컴퓨터의 `local/`에만 있습니다. git에서 제외되고, 개발 서버에서만 제공되며, `dist/`에 절대 빌드되지 않습니다(C-05).
- **새 스캔으로 재구성** (OBJ + MTL + JPG):

  ```bash
  node tools/scan-to-glb.mjs <scan.obj>       # public/scan/home-shape.glb와 local/scan/home-textured.glb
  uv run --with numpy --with scipy --with matplotlib python -I tools/scan_to_plan.py <scan.obj> plan.json --debug plan.png
  ```

  `scan_to_plan.py`는 벽과 가구의 초안을 만듭니다. 레이아웃에 넣기 전에 `plan.png`와 비교해 확인하고 손으로 고칩니다. 스캔 자체는 이 저장소(NOVA_frontend)에 절대 넣지 않습니다.

## Skills와 표준

`skills/`는 [harness](https://github.com/sweg9/harness) 저장소의 git submodule이며, 팀이 공유하는 표준과 skill을 담고 있습니다.

```bash
git clone --recurse-submodules <this repo>
git submodule update --init            # 이미 클론한 저장소에서
git submodule update --remote skills   # 최신 skills로 이동한 뒤 커밋
```
