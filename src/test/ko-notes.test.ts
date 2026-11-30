import { toKo } from '../i18n/ko'

// demo/film (presentation only, C-11): the hub's run sentences read in Korean in the bell.
describe('Korean run sentences', () => {
  it.each([
    ['I switched off the ceiling light by Wi-Fi. Checked: it worked.', '천장 조명을 Wi-Fi로 껐어요. 확인 결과 잘 됐어요.'],
    ['I tried to switch on the fan by pressing its switch. Checked: it did not work (the check saw no change).', '선풍기를 스위치를 눌러 켜려고 했지만 안 됐어요 (확인했지만 변화 없음).'],
    ['I did not switch off the heater: a person was in the work area. Nothing was changed.', '히터를 끄지 않았어요: 작업 구역에 사람이 있었음. 바뀐 건 없어요.'],
    ['I did not move: a person was in the work area.', '움직이지 않았어요: 작업 구역에 사람이 있었음.'],
  ])('%s', (en, ko) => expect(toKo(en)).toBe(ko))
})
