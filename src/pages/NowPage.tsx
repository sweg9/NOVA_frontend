import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from '../api/client'
import { useDevices } from '../api/hooks'
import { Icon } from '../components/Icon'
import { useOpenFailures, useRuns } from '../live/runs'
import { useLive } from '../live/LiveProvider'
import { acted, visitsOf } from '../live/live'
import { CONTROL_KIND_LABEL, CONTROL_KINDS, ROBOT_STATE, SITUATION_STATUS, STEP_LABEL, sentence } from '../live/labels'
import { LiveBar } from './LiveBar'
import { Notifications } from './Notifications'
import { MapView } from '../map/MapView'
import { robotPoint, spotStops, visitStops } from '../map/model'
import { useScene } from '../map/useScene'
import { useEffect, useState } from 'react'
import { START_FLOW, StoryView } from './StoryPage'

// Home: what is happening right now, as square tiles two per row (situation, robot, what waits
// for the resident, and the three control kinds NOVA maps). Each tile leads to the page that tells more.

export function NowPage() {
  // The flow starts from a click on the Home title (Layout), with no visible button: each click
  // starts it again from the beginning.
  const [run, setRun] = useState(0)
  useEffect(() => {
    const go = () => setRun((n) => n + 1)
    window.addEventListener(START_FLOW, go)
    return () => window.removeEventListener(START_FLOW, go)
  }, [])
  if (run) return <StoryView key={run} autoStart />
  return <Home />
}

function Home() {
  const live = useLive()
  const devices = useDevices()
  const map = useScene()
  const controls = useQuery({ queryKey: ['controls'], queryFn: () => unwrap(api.GET('/controls')) }).data ?? []
  const verified = new Set(map.mappings.filter((m) => m.status === 'Verified').map((m) => m.control_id))
  const runs = useRuns()
  const waiting = useOpenFailures()
  const situation = live.situations[0]
  const items = situation ? acted(situation) : []
  const active = items.filter((i) => !i.result)
  const finished = items.filter((i) => i.result)
  const robot = live.robot
  const task = robot.task
  const visits = situation ? visitsOf(live, situation.situation_id) : []
  const tone = robot.state === 'stopped' || robot.ral.state === 'error' ? 'tone-red' : robot.state === 'idle' && !task ? 'tone-gray' : 'tone-green'

  return (
    <section className="home mh">
      <LiveBar />

      {/* The home app layout the team chose: a dark card for the situation, then summary tiles,
          then the map. White cards, no borders; colours white, lime, green, black, dark grey. */}
      <Link to="/flow" className="mh-status" aria-label="Situation">
        <span className="mh-status-chip">{situation ? (situation.status === 'waiting_for_answer' ? 'Answer' : SITUATION_STATUS[situation.status]) : 'Situation'}</span>
        <p className="mh-status-text">{situation ? situation.summary : 'Waiting for a situation.'}</p>
        {situation && <span className="mh-status-time">{new Date(situation.received_at).toLocaleTimeString()}</span>}
      </Link>

      <div className="mh-summary">
        <Link to="/robot" className={`mh-sum${tone === 'tone-green' ? ' on' : ''}`} aria-label="Robot">
          <span className="mh-sum-icon"><Icon name="robot" size={24} /></span>
          <span className="mh-sum-text">
            <strong>Robot</strong>
            <span>{robot.ral.state === 'error' ? 'Error: check the robot' : task?.step ? STEP_LABEL[task.step] : ROBOT_STATE[robot.state]}</span>
            {task?.text && <span className="mh-sum-extra">{sentence(task.text)}{task.device_id && ` · ${devices.name(task.device_id)}`}</span>}
          </span>
        </Link>
        <Link to="/failures" className={`mh-sum${waiting ? ' attention' : ''}`} aria-label="Needs you">
          <span className="mh-sum-icon"><Icon name="alert" size={24} /></span>
          <span className="mh-sum-text">
            <strong>Needs you {waiting > 0 && <b className="mh-count">{waiting}</b>}</strong>
            <span>{waiting ? `${waiting === 1 ? 'run waits' : 'runs wait'} for your choice` : 'Nothing is waiting for you'}</span>
          </span>
        </Link>
        {CONTROL_KINDS.map((kind) => {
          const mine = controls.filter((c) => c.kind === kind)
          const ok = mine.filter((c) => verified.has(c.control_id)).length
          return (
            <Link key={kind} to="/mappings" className={`mh-sum${ok ? ' on' : ''}`} aria-label={`${CONTROL_KIND_LABEL[kind]}: ${ok} of ${mine.length} Verified`}>
              <span className="mh-sum-icon"><Icon name={kind} size={24} /></span>
              <span className="mh-sum-text">
                <strong>{CONTROL_KIND_LABEL[kind]}</strong>
                <span>{ok} of {mine.length} verified</span>
              </span>
            </Link>
          )
        })}
      </div>

      <h3 className="mh-section"><span className="mh-section-icon"><Icon name="map" size={18} /></span>Home map<Link className="mh-section-link" to="/mappings">Devices<Icon name="chevron" size={16} /></Link></h3>
      <div className="mh-card mh-map">
        {map.scene ? (
          <MapView
            scene={map.scene}
            robot={robotPoint(map.scene, robot)}
            route={visits.some((v) => !['done', 'failed', 'cancelled'].includes(v.status)) ? visitStops(map.scene, visits) : spotStops(map.scene, robot.plan)}
            label="The robot and its route on the home map"
          />
        ) : (
          <p className="muted">{map.noMap ? 'The home map is not set up yet.' : map.error ? `Could not load the map: ${map.error.message}` : 'Loading the map…'}</p>
        )}
        <p className="mh-note">The robot's camera stays at home: no video leaves the home (C-05).</p>
      </div>

      <h3 className="mh-section"><span className="mh-section-icon"><Icon name="flow" size={18} /></span>Running or waiting ({active.length})</h3>
      {active.length === 0 ? (
        <p className="empty">Nothing is running.</p>
      ) : (
        <ul className="tiles">
          {active.map((i) => {
            const last = live.runs[i.run_id]?.steps.at(-1)
            return (
              <li key={i.run_id} className="tile">
                <span className="chip">{last?.stage ?? 'S4'}</span>
                <strong>{i.name ?? devices.name(i.device_id)}</strong>
                <span>{last ? STEP_LABEL[last.step] : 'Waiting'}</span>
                {(last?.channel ?? i.wireless.channel) && <span className="muted small">{last?.channel ?? i.wireless.channel}</span>}
              </li>
            )
          })}
        </ul>
      )}

      <h3 className="mh-section"><span className="mh-section-icon"><Icon name="activity" size={18} /></span>Finished ({finished.length})</h3>
      {finished.length > 0 && (
        <ul className="list-card results">
          {finished.map((i) => {
            const run = live.runs[i.run_id]?.result ?? runs.byId.get(i.run_id)
            return (
              <li key={i.run_id} className={`result ${i.result}`}>
                <span className={`status-dot ${i.result}`} aria-hidden="true" />
                <div>
                  <strong>{i.name ?? devices.name(i.device_id)}</strong> <span className="badge">{i.result}</span>
                  <p>{run?.explanation ?? i.reason}</p>
                </div>
                <span className="muted small">{run?.channel}</span>
              </li>
            )
          })}
        </ul>
      )}

      <Notifications />
    </section>
  )
}
