// The dark scene card of the team's Figma design: a pendant lamp over a dark room, glowing when
// `on`. Drawn in code, no photo. The text goes on top of it in the page.

export function LightScene({ on }: { on: boolean }) {
  return (
    <svg className="fg-scene-art" viewBox="0 0 420 238" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="fg-glow"><stop stopColor="#b8e75e" stopOpacity=".36" /><stop offset="1" stopColor="#b8e75e" stopOpacity="0" /></radialGradient>
        <linearGradient id="fg-beam" x2="0" y2="1"><stop stopColor="#d8ff85" stopOpacity=".32" /><stop offset="1" stopColor="#c6ef75" stopOpacity="0" /></linearGradient>
        <linearGradient id="fg-shade"><stop stopColor="#4c5c37" /><stop offset="1" stopColor="#303e28" /></linearGradient>
      </defs>
      {on && (
        <g>
          <ellipse cx="300" cy="111" rx="150" ry="130" fill="url(#fg-glow)" />
          <path d="m291 100-96 138h210L309 100Z" fill="url(#fg-beam)" />
        </g>
      )}
      <path d="m304-10-6 82" stroke="#8b9783" strokeWidth="1.3" />
      <path d="M283 70h30l15 32q-29 14-59-1Z" fill="url(#fg-shade)" />
      <ellipse cx="299" cy="103" rx="13" ry="4.5" fill={on ? '#e5ffb2' : '#67725b'} />
    </svg>
  )
}
