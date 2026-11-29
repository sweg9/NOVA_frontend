// 발표용 한국어 화면 (present/ko 브랜치 전용). C-11은 모든 텍스트를 영어로 정하므로 이 파일은
// main에 들어가지 않는다. 화면의 영어 문장을 그대로 키로 쓰고, 숫자가 들어간 문장은 패턴으로 바꾼다.

const PLACE: Record<string, string> = {
  'Room A': '방 A', 'Room B': '방 B', 'Entry A': '현관 A', 'Entry B': '현관 B', Lobby: '로비', Hallway: '복도', dock: '도크',
}
const THING: Record<string, string> = {
  'wall switch': '벽 스위치', 'power strip': '멀티탭', 'power strip 1': '멀티탭 1', 'power strip 2': '멀티탭 2', 'ceiling light': '천장 조명',
  'Wall switch': '벽 스위치', 'Power strip 1': '멀티탭 1', 'Power strip 2': '멀티탭 2', 'Ceiling light': '천장 조명',
}
const place = (s: string) => PLACE[s] ?? s
const thing = (s: string) => THING[s] ?? s

export const EXACT: Record<string, string> = {
  // 공통, 메뉴, 상단
  'Loading…': '불러오는 중…', Home: '홈', 'Situation → run': '상황 → 실행', 'Send the robot': '스위치 제어', Devices: '기기',
  Routines: '루틴', Failures: '실패', 'History & stats': '기록 · 통계', 'Live demo': '라이브 데모', Menu: '메뉴', Activity: '활동',
  Notifications: '알림', 'Nothing new.': '새 알림이 없어요.', 'Emergency stop': '비상정지', Stop: '정지', 'Stopping…': '정지하는 중…',
  'Robot stopped.': '로봇이 멈췄어요.', 'Try again': '다시 시도', 'The stop could not be sent.': '정지 명령을 보내지 못했어요.',
  'Use the stop key on the hub or switch off the robot power.': '허브의 정지 키를 누르거나 로봇 전원을 끄세요.',
  'The stop key on the hub and the robot\'s power switch work without the app.': '허브의 정지 키와 로봇 전원 스위치는 앱 없이도 작동해요.',
  Live: '실시간', 'Not connected: the lists may be out of date': '연결 끊김: 목록이 최신이 아닐 수 있어요',
  'Automation: on': '자동화: 켜짐', 'Automation: paused': '자동화: 일시정지', Pause: '일시정지', Resume: '다시 시작', 'Sign out': '로그아웃',
  Password: '비밀번호', 'Sign in': '로그인', 'Signing in…': '로그인 중…', 'Wrong password.': '비밀번호가 틀렸어요.', 'Sign-in failed.': '로그인에 실패했어요.',
  'Demo mock: the password is': '데모 목업: 비밀번호는',
  'Too many wrong passwords. Try again in a minute.': '비밀번호를 여러 번 틀렸어요. 1분 뒤에 다시 시도하세요.',
  'The hub at home is offline, so nobody can sign in now.': '집의 허브가 꺼져 있어서 지금은 로그인할 수 없어요.',

  // 지도
  'Home map': '집 지도', 'Home map in 3D': '3D 집 지도', Model: '모델', Scan: '스캔', 'Loading 3D…': '3D 불러오는 중…', 'Loading the scan…': '스캔 불러오는 중…',
  'Loading the map…': '지도 불러오는 중…', 'The home map is not set up yet.': '집 지도가 아직 없어요.',
  'Select a switch or a device on the map.': '지도에서 스위치나 기기를 고르세요.', 'high risk': '고위험', 'caution: do not press directly': '주의: 직접 누르지 않음',
  'No switch linked yet': '연결된 스위치 없음', Hallway: '복도', Lobby: '로비', 'Room A': '방 A', 'Room B': '방 B', 'Entry A': '현관 A', 'Entry B': '현관 B',
  'Room B ceiling light': '방 B 천장 조명', 'Room B air conditioner': '방 B 에어컨', 'Air conditioner': '에어컨', 'Ceiling light': '천장 조명', 'Floor lamp': '스탠드', Fan: '선풍기',
  Heater: '히터', 'Desk lamp': '책상 조명', 'Air purifier': '공기청정기', 'Living room stand lamp': '거실 스탠드',
  "The robot's camera stays at home: no video leaves the home (C-05).": '로봇 카메라 영상은 집 밖으로 나가지 않아요 (C-05).',

  // 홈 타일
  Start: '시작', Situation: '상황', Robot: '로봇', 'Needs you': '확인 필요', 'Nothing is tried again on its own.': '스스로 다시 시도하지 않아요.',
  'Nothing is running.': '실행 중인 작업이 없어요.', Answer: '답변', 'Error: check the robot': '오류: 로봇을 확인하세요', 'Nothing is waiting for you': '기다리는 일이 없어요',
  Waiting: '대기', 'Wall switches': '벽 스위치', 'Power strips': '멀티탭', Toggles: '토글', Verified: '확인됨', 'Waiting for a situation.': '상황을 기다리는 중이에요.',
  'runs wait for your choice': '건이 선택을 기다려요',

  // 상황 흐름 (Flow)
  '1. Situation': '1. 상황', '2. Plan': '2. 계획', '3. Robot job: where it goes and what it presses': '3. 로봇 작업: 갈 곳과 누를 것',
  '4. Wireless (S5)': '4. 무선 (S5)', '5. Robot visits (S6)': '5. 로봇 방문 (S6)', '6. Press progress': '6. 누르기 진행',
  Device: '기기', Channel: '채널', Result: '결과', 'The robot is not pressing anything now.': '로봇이 지금 누르는 것이 없어요.',
  'Yes, go ahead': '네, 진행하세요', 'No, do nothing': '아니요, 하지 마세요', 'Building the plan…': '계획을 세우는 중…', 'Nothing to do.': '할 일이 없어요.',
  'Waiting for the wireless results.': '무선 결과를 기다리는 중이에요.', 'Nothing left for the robot.': '로봇이 할 일이 남지 않았어요.',
  'Planning the visits…': '방문 순서를 정하는 중…', 'The answer could not be sent.': '답변을 보내지 못했어요.',
  Turn: '동작', Wireless: '무선', Control: '스위치', 'Go to': '갈 곳', 'By hand': '수동 조작', 'Waiting for wireless': '무선 대기',
  'Done over wireless': '무선으로 완료', 'Not acting': '실행 안 함', 'Queued for the robot': '로봇 대기열', 'Robot at work': '로봇 작업 중',
  'Done by the robot': '로봇이 완료', Failed: '실패', 'Wall switch': '벽 스위치', Toggle: '토글', 'Power strip': '멀티탭', 'Not on the map': '지도에 없음',
  'Nothing: wireless worked': '없음: 무선으로 됨', 'Nothing: waits for you': '없음: 답변 대기', 'Not started': '시작 전', Stopped: '멈춤',

  // 단계, 상태 (labels.ts)
  Deciding: '판단 중', 'Trying wireless': '무선 시도 중', 'Waiting for the robot': '로봇 대기 중', 'Robot moving': '로봇 이동 중', 'Safety check': '안전 확인',
  Pressing: '누르는 중', 'Checking the result': '결과 확인 중', Done: '완료', Idle: '대기', Moving: '이동 중', Scanning: '스캔 중', Watching: '관찰 중',
  Received: '받음', 'Building the plan': '계획 중', 'Waiting for your answer': '답변 대기', Running: '실행 중', 'Needs your choice': '선택 필요',
  'Only suggested': '제안만 함', 'You said no': '거절함', Cancelled: '취소됨', 'Do it': '실행', 'Ask you first': '먼저 물어봄', 'Sending…': '보내는 중…',
  Success: '성공', 'No wireless': '무선 없음', 'No wireless channel': '무선 채널 없음', 'Wireless failed': '무선 실패', 'You asked': '직접 요청',
  'Safety check and press': '안전 확인 후 누르기', 'Did not work': '안 됨', Trying: '시도 중',

  // 실패, 매핑, 루틴, 로봇
  'Nothing here is tried again on its own. Choose for each one.': '여기 있는 것은 스스로 다시 시도하지 않아요. 하나씩 골라 주세요.',
  'Follow it on Home': '홈에서 보기', 'Nothing is waiting for you.': '기다리는 일이 없어요.', 'Trying again.': '다시 시도하는 중이에요.',
  'Left as it is. It stays in History.': '그대로 두었어요. 기록에 남아요.', 'It could not be sent.': '보내지 못했어요.', Runs: '실행 기록',
  'you left it': '그대로 둠', 'you tried again': '다시 시도함', 'a new try of an earlier run': '이전 실행의 재시도', 'Pending or Stale': '대기 또는 오래됨',
  'caution: not pressed directly': '주의: 직접 누르지 않음', Status: '상태', Confidence: '확신도', 'Which device is this?': '어떤 기기인가요?',
  'Unknown room': '알 수 없는 방', Rejected: '거절됨', 'The device could not be changed.': '기기를 바꾸지 못했어요.', Settings: '설정',
  'Runs and the robot': '실행과 로봇', 'Your home': '우리 집', Choose: '선택', 'Review the cancelled runs': '취소된 실행 보기',
  'No place picked.': '선택한 기기가 없습니다', Clear: '삭제하기', 'Go here': '제어하기', 'The order could not be sent.': '명령을 보내지 못했어요.',
  'Select places on the map in the order to visit. Select again to remove.': '지도에서 갈 곳을 순서대로 고르세요. 다시 누르면 빠져요.',
  'No routines yet.': '아직 루틴이 없어요.', 'Save change': '변경 저장', Keep: '유지', 'Do it, then tell me': '실행하고 알려 주기', 'Ask me first': '먼저 물어보기',
  'Only suggest': '제안만 하기', 'Kept as it is.': '그대로 유지했어요.', 'Changed.': '바꿨어요.', 'Removed. It will not run again.': '삭제했어요. 다시 실행되지 않아요.',
  'Routines the hub learned from your habits or you made. Keep, change or remove each one, and choose how much it may do alone.':
    '허브가 생활 습관에서 배웠거나 직접 만든 루틴이에요. 유지, 변경, 삭제를 고르고, 혼자 얼마나 할지 정하세요.',

  // 라이브 데모
  'Map a new switch, then turn its lamp off and on. Wireless goes first; when it fails, the robot presses the switch.':
    '새 스위치를 매핑한 뒤 조명을 끄고 켜요. 무선을 먼저 시도하고, 실패하면 로봇이 스위치를 눌러요.',
  'Plays in real time: about a minute.': '실제 시간으로 약 1분 걸려요.', 'Run the demo': '데모 실행', 'Run the demo again': '데모 다시 실행',
  'The demo could not start.': '데모를 시작하지 못했어요.', 'Done: mapped, then off and on by the robot after wireless failed.': '완료: 매핑 후 무선이 실패해 로봇이 끄고 켰어요.',
  "The scan, the IR answer and the camera checks are the scenario's fixed answers. The safety gate and the press are real.":
    '스캔, IR 응답, 카메라 확인은 시나리오의 고정 값이에요. 안전 게이트와 누르기는 실제예요.',

  // 집에 들어옴 (Coming home)
  'Back to home': '홈으로', New: '새로', 'What happened': '진행 기록', 'Entry B · by the door': '현관 B · 문 옆', 'Power strip 1': '멀티탭 1',
  'Power strip 2': '멀티탭 2', 'Room B · floor, by the bed': '방 B · 침대 옆 바닥', 'Room B · ceiling': '방 B · 천장', 'Room B · WIFI': '방 B · WIFI',
  'Not mapped yet': '아직 매핑 전', 'Start again': '다시 시작', Ready: '준비', Mapping: '매핑', Mapped: '매핑 완료',
  'Room B is not mapped yet. Start sends the robot in to find the switches, power strips and lights.': '방 B는 아직 매핑 전이에요. 시작을 누르면 로봇이 들어가 스위치, 멀티탭, 조명을 찾아요.',
  'The robot moves to look at the next spot.': '로봇이 다음 위치를 보러 이동해요.', 'The robot enters Room B.': '로봇이 방 B에 들어가요.',
  'Room B is mapped: 1 switch, 2 power strips, 1 ceiling light. The switch runs the ceiling light. The robot goes back to its dock.':
    '방 B 매핑 완료: 스위치 1개, 멀티탭 2개, 천장 조명 1개. 스위치는 천장 조명을 켜고 꺼요. 로봇은 도크로 돌아가요.',
  'You came home: the front door opened.': '집에 들어왔어요: 현관문이 열렸어요.', 'Choosing what to turn on…': '켤 기기를 고르는 중…',
  'Turn on: the air conditioner and the ceiling light.': '켤 기기: 에어컨과 천장 조명.', 'Air conditioner: turning on over WIFI…': '에어컨: WIFI로 켜는 중…',
  'Air conditioner is on (WIFI). The ceiling light has no wireless control: the robot will press its switch.': '에어컨이 켜졌어요 (WIFI). 천장 조명은 무선 제어가 없어서 로봇이 스위치를 눌러요.',
  'Connecting to the robot…': '로봇에 연결하는 중…', 'Connected. Checking that nobody is near the arm…': '연결됨. 로봇 팔 근처에 사람이 없는지 확인하는 중…',
  'Ready. Route: lobby → Entry B door → switch.': '준비 완료. 경로: 로비 → 현관 B 문 → 스위치.', 'Safety check: nobody near the arm.': '안전 확인: 로봇 팔 근처에 사람 없음.',
  'Pressing the switch once.': '스위치를 한 번 누르는 중.', 'Camera check: the ceiling light is on.': '카메라 확인: 천장 조명이 켜졌어요.',
  'The air conditioner and the ceiling light are on. Situation closed.': '에어컨과 천장 조명이 켜졌어요. 상황 종료.',
  'Switches found': '찾은 스위치', 'Lights on': '켜진 조명', 'Power strips on': '켜진 멀티탭', 'Air conditioner on': '켜진 에어컨',
  'Robot entered Room B to map it': '로봇이 매핑하려고 방 B에 들어감', 'Mapping done, robot back at the dock': '매핑 완료, 로봇이 도크로 돌아옴',
  'Situation: you came home': '상황: 집에 들어옴', 'Air conditioner on (WIFI)': '에어컨 켜짐 (WIFI)', 'Robot connected': '로봇 연결됨',
  'Ceiling light on: pressed by the robot, checked by the camera': '천장 조명 켜짐: 로봇이 누르고 카메라로 확인함', 'Situation closed': '상황 종료',
  'Room B mapped: 4 items': '방 B 매핑 완료: 4개', 'Air conditioner turned on': '에어컨이 켜졌어요', 'Ceiling light turned on': '천장 조명이 켜졌어요',
  'The robot is still looking…': '로봇이 계속 찾는 중…',

  // 그 밖의 화면
  'Play the demo scenario again': '데모 시나리오 다시 재생', 'It is 23:00: the bedtime routine started.': '23:00, 취침 루틴이 시작됐어요.',
  'Automation:': '자동화:', on: '켜짐', paused: '일시정지', unknown: '알 수 없음', Confirm: '확정', Reject: '거절', Change: '변경', Remove: '삭제',
  'your routine': '내 루틴',
  'Room zone': '방 구역', 'Corridor zone': '통로 구역', 'Door zone': '문 영역', 'No-go zone': '이동 불가 영역', 'Loading the model…': '모델 불러오는 중…',
  '1 turned on': '1개 켜짐', 'On · WIFI': '켜짐 · WIFI', 'Done · 4 found': '완료 · 4개 찾음', Map: '지도', 'Looking…': '찾는 중…',
  'run waits for your choice': '건이 선택을 기다려요',
  Overview: '요약', Patterns: '패턴', 'Why runs did not succeed': '실행이 안 된 이유', 'Most used devices': '많이 쓴 기기',
  NOW: '지금', 'Waiting at the dock': '도크에서 대기 중', 'Camera video never leaves the home (C-05).': '카메라 영상은 집 밖으로 나가지 않아요 (C-05).',
  'Each one waits until you choose.': '고를 때까지 그대로 기다려요.', 'Room B is not mapped yet.': '방 B는 아직 매핑 전이에요.',
  'The air conditioner is in view. The hub already controls it over WIFI, so it is not mapped.': '에어컨이 보여요. 허브가 이미 WIFI로 제어하는 기기라 매핑하지 않아요.',
  'A changed device goes back to Pending and does not run until someone confirms it again.': '기기를 바꾸면 대기 상태로 돌아가고, 다시 확정할 때까지 실행되지 않아요.',
  'See what runs': '진행 상황 보기',
  'No situation now': '지금은 상황이 없어요',  'Devices in Room B': '방 B의 기기', 'Answer needed': '답변 필요',
  'NEEDS YOU': '확인 필요', Review: '확인하기', 'Switches and strips': '스위치와 멀티탭',  'YOUR SPACE, RIGHT NOW': '지금 우리 집',
  HOME: '집', 'ROOM B': '방 B', 'Ready when you need it': '필요할 때 바로 움직여요', 'NOVA hand · linear actuators': 'NOVA 핸드 · 리니어 액추에이터',
  'Route: lobby → Entry B door → switch': '경로: 로비 → 현관 B 문 → 스위치',  
  Favourites: '즐겨찾기', Controls: '제어목록', 'By device': '기기별', Lights: '조명', Switches: '스위치', Found: '찾음', On: '켜짐', Off: '꺼짐',
  'Mapping Room B': '방 B 매핑 중', 'At the dock': '도크에서 대기', 'Going to the switch': '스위치로 이동 중', 'At the switch': '스위치 앞',
  'Going back to the dock': '도크로 돌아가는 중',
  'Air conditioner in view: it is a WIFI device the hub already knows, so nothing to map.': '에어컨 확인: 허브가 이미 아는 WIFI 기기라 매핑할 필요가 없어요.',
  'Linked: the wall switch runs the ceiling light (92%).': '연결됨: 벽 스위치가 천장 조명을 켜고 꺼요 (92%).',
  'Checking which light the wall switch runs…': '벽 스위치가 어떤 조명을 켜는지 확인하는 중…',
  'Linked the wall switch to the ceiling light': '벽 스위치와 천장 조명 연결', 'Back to waiting': '대기 모드', 'trigger: time': '계기: 시간', 'trigger: sensor': '계기: 센서',
}

export const PATTERNS: [RegExp, (...m: string[]) => string][] = [
  [/^NOVA · (.+)$/, (_, c) => `NOVA · ${EXACT[c] ?? c.replace(/^Mapping (\d)\/4$/, '매핑 $1/4')}`],
  [/^(\d+) of (\d+) verified$/, (_, a, b) => `${b}개 중 ${a}개 확인됨`],
  [/^Finished \((\d+)\)$/, (_, n) => `완료 (${n})`],
  [/^(\d+) switch(es)?$/, (_, n) => `스위치 ${n}개`],
  [/^(\d+) in total$/, (_, n) => `총 ${n}건`],
  [/^(\d+) waiting$/, (_, n) => `${n}건 대기`],
  [/^(\d+) found$/, (_, n) => `${n}개 찾음`],
  [/^(\d+) events$/, (_, n) => `${n}건`],
  [/^Situation · ([^·]+) · (.+)$/, (_, t, st) => `상황 · ${t.trim()} · ${EXACT[st] ?? st}`],
  [/^Room B · (.+)$/, (_, c) => `방 B · ${EXACT[c] ?? c.replace(/^Mapping (\d)\/4$/, '매핑 $1/4')}`],
  [/^SITUATION · (.+)$/, (_, t) => `상황 · ${t}`],
  [/^MAPPING (\d)\/4$/, (_, n) => `매핑 ${n}/4`],
  [/^(On|Off|Mapped) · (.+)$/, (_, a, b) => `${({ On: '켜짐', Off: '꺼짐', Mapped: '매핑됨' } as Record<string, string>)[a]} · ${({ 'Room B': '방 B', 'Entry B': '현관 B' } as Record<string, string>)[b] ?? b}`],
  [/^Mapping (\d)\/4$/, (_, n) => `매핑 ${n}/4`],
  [/^(\d) of 4 found$/, (_, n) => `4개 중 ${n}개 찾음`],
  [/^Found: (.+) \((.+)\)\. Added to the map\.$/, (_, w, p) => `찾음: ${thing(w)} (${place(p)}). 지도에 추가했어요.`],
  [/^Recognising a (.+)…$/, (_, w) => `${thing(w)} 인식 중…`],
  [/^Found the (.+) \((.+)\)$/, (_, w, p) => `${thing(w)} 찾음 (${place(p)})`],
  [/^(.+) found and added to the map$/, (_, w) => `${thing(w)} 찾음, 지도에 추가`],
  [/^Going to the switch in Entry B: ([\d.]+) of ([\d.]+) m\.$/, (_, a, b) => `현관 B 스위치로 이동 중: ${b} m 중 ${a} m`],
  [/^Switch (\d+)$/, (_, n) => `스위치 ${n}`],
  [/^Power strip (\d+)$/, (_, n) => `멀티탭 ${n}`],
  [/^Running or waiting \((\d+)\)$/, (_, n) => `실행 중이거나 대기 중 (${n})`],
  [/^Press the (wall switch|power strip's button) once \(turns it (on|off)\)$/, (_, w, a) => `${w === 'wall switch' ? '벽 스위치' : '멀티탭 버튼'}를 한 번 누름 (${a === 'on' ? '켜기' : '끄기'})`],
  [/^(\d+) devices? · (\d+) by hand · robot at (.+)$/, (_, n, h, at) => `기기 ${n}개 · 수동 ${h}개 · 로봇 위치 ${at.replace(/^(\w+ ?\w?)/, (r: string) => place(r))}`],
  [/^(on|off) · (act|ask|suggest)$/, (_, a, d) => `${a === 'on' ? '켜기' : '끄기'} · ${({ act: '실행', ask: '물어봄', suggest: '제안' } as Record<string, string>)[d]}`],
  [/^(\d+) runs? wait for your choice$/, (_, n) => `${n}건이 선택을 기다려요`],
  [/^Wall switches: (\d+) of (\d+) Verified$/, (_, a, b) => `벽 스위치: ${b}개 중 ${a}개 확인됨`],
]

// Labels shown in capitals (the Figma style) use the same words.
const UPPER = new Map(Object.entries(EXACT).map(([k, v]) => [k.toUpperCase(), v]))

/** The Korean for a piece of screen text, or null when there is none (it then stays English). */
export function toKo(text: string): string | null {
  const t = text.trim()
  if (!t) return null
  const exact = EXACT[t] ?? (t === t.toUpperCase() && /[A-Z]/.test(t) ? UPPER.get(t) : undefined)
  if (exact) return text.replace(t, exact)
  for (const [re, fn] of PATTERNS) {
    const m = t.match(re)
    if (m) return text.replace(t, fn(...m))
  }
  return null
}
