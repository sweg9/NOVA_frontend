import type { Scene } from './model'
import { ROOM_MAP_COLOURS as C, zoneColour } from './PlanModel'

// The floor plan under the map's marks, as the map team's model draws it (room_map.glb) seen from
// above: floors coloured by zone, walls, furniture as plain boxes with their no-go zone. No textures,
// no details. Without walls in the map, it falls back to room outlines.

const NOGO_CM = 8

export function Plan2D({ scene }: { scene: Scene }) {
  const plan = scene.walls.length > 0
  return (
    <g className="plan">
      {scene.rooms.map((r, i) => (
        <rect key={i} className={plan ? 'floor' : 'room'} x={r.x} y={r.y} width={r.w} height={r.h} fill={plan ? zoneColour(r.room) : undefined} />
      ))}

      {scene.furniture.map((f, i) => (
        <g key={i} className={`f-box f-${f.kind}`}>
          <rect x={f.x - NOGO_CM} y={f.y - NOGO_CM} width={f.w + 2 * NOGO_CM} height={f.d + 2 * NOGO_CM} fill={C.nogo} />
          <rect x={f.x} y={f.y} width={f.w} height={f.d} fill={C.furniture} />
        </g>
      ))}

      {scene.walls.map(([x1, y1, x2, y2, t], i) => (
        <line key={i} className="wall" x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={t} />
      ))}

      {scene.doors.map(([x1, y1, x2, y2, t], i) => (
        <line key={`door-${i}`} className="door" x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={t * 0.6} />
      ))}

      {scene.rooms.map((r, i) =>
        r.label === false ? null : (
          <text key={i} className="room-label" x={r.x + 14} y={r.y + 28}>{r.room}</text>
        ),
      )}
    </g>
  )
}
