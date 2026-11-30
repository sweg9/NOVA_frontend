import { useEffect, useState } from 'react'
import { toKo } from './ko'

// 발표용 한/영 전환 (present/ko 브랜치 전용). 화면의 글자를 그 자리에서 바꾼다: React가 영어로
// 다시 그리면 MutationObserver가 곧바로 다시 한국어로 바꾸고, 영어로 돌아갈 때는 원문을 되돌린다.
// 화면 설정일 뿐이라 localStorage에만 남긴다.

type Lang = 'en' | 'ko'
const KEY = 'nova.lang'
const original = new WeakMap<Text, { en: string; ko: string }>()
// The artifact build (demo/film, for the Korean demo) starts in Korean. Storage may be refused there.
const saved = (() => {
  try {
    return typeof localStorage !== 'undefined' ? (localStorage.getItem(KEY) as Lang | null) : null
  } catch {
    return null
  }
})()
let lang: Lang = saved || (import.meta.env.VITE_ARTIFACT === 'on' ? 'ko' : 'en')
let observer: MutationObserver | null = null

function translate(node: Text) {
  const known = original.get(node)
  if (known && node.nodeValue === known.ko) return
  const en = node.nodeValue ?? ''
  const ko = toKo(en)
  if (ko === null) return
  original.set(node, { en, ko })
  node.nodeValue = ko
}

function walk(root: Node, fn: (t: Text) => void) {
  if (root.nodeType === Node.TEXT_NODE) return fn(root as Text)
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = it.nextNode(); n; n = it.nextNode()) fn(n as Text)
}

function apply(next: Lang) {
  lang = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // display preference only
  }
  document.documentElement.lang = next
  observer?.disconnect()
  if (next === 'ko') {
    walk(document.body, translate)
    observer = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'characterData') translate(m.target as Text)
        else m.addedNodes.forEach((n) => walk(n, translate))
      }
    })
    observer.observe(document.body, { subtree: true, childList: true, characterData: true })
  } else {
    walk(document.body, (t) => {
      const known = original.get(t)
      if (known && t.nodeValue === known.ko) t.nodeValue = known.en
    })
  }
}

/** 오른쪽 위, 알림 왼쪽의 한/영 토글. 누르면 바로 바뀐다. */
export function LangToggle() {
  const [now, setNow] = useState<Lang>(lang)
  useEffect(() => {
    apply(now)
  }, [now])
  return (
    <div className="lang-toggle" role="group" aria-label="Language">
      <button type="button" aria-pressed={now === 'ko'} onClick={() => setNow('ko')}>KO</button>
      <button type="button" aria-pressed={now === 'en'} onClick={() => setNow('en')}>EN</button>
    </div>
  )
}
