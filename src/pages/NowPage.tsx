import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from '../api/client'
import { useDevices } from '../api/hooks'
import { Icon } from '../components/Icon'
import { useOpenFailures, useRuns } from '../live/runs'
import { useLive } from '../live/LiveProvider'
import { acted, visitsOf } from '../live/live'
import { CONTROL_KIND_LABEL, CONTROL_KINDS, ROBOT_STATE, SITUATION_STATUS, STEP_LABEL, sentence } from '../live/labels'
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

  return (
    <section className="home fm">
      <p className="fm-kicker fm-home-kicker"><span className="fm-kicker-bar" aria-hidden="true" />WELCOME HOME<span className="fm-kicker-right">{situation ? 'Situation' : 'All quiet'}</span></p>
      <h2 className="fm-title">{situation ? <>Something is<br /><span>going on at home.</span></> : <>Your home,<br /><span>right now.</span></>}</h2>
      <p className="fm-sub">{waiting ? `${waiting} ${waiting === 1 ? 'run waits' : 'runs wait'} for your choice.` : 'Nothing is waiting for you.'}</p>

      <Link to="/flow" className="fm-situation fm-situation-link" aria-label="Situation">
        <span className="fm-situation-kicker">{situation ? 'SITUATION DETECTED' : 'NO SITUATION'}</span>
        <div className="fm-situation-row">
          <span className="fm-situation-icon"><Icon name="home" size={28} /></span>
          <div>
            <strong>{situation ? situation.summary : 'Waiting for a situation.'}</strong>
            <span>{situation ? `${new Date(situation.received_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ${situation.status === 'waiting_for_answer' ? 'Answer needed' : SITUATION_STATUS[situation.status]}` : 'The hub tells you when something happens.'}</span>
          </div>
        </div>
      </Link>

      <div className="fm-block">
        <div className="fm-row-head"><h3>Needs you</h3><span>{`${waiting} waiting`}</span></div>
        <div className="fm-task">
          <span className={`fm-task-icon${waiting ? '' : ' on'}`}><Icon name="alert" size={22} /></span>
          <div><strong>{waiting ? `${waiting} ${waiting === 1 ? 'run waits' : 'runs wait'} for your choice` : 'Nothing is waiting for you'}</strong><span>Each one waits until you choose.</span></div>
          <Link to="/failures" className="fm-pill" aria-label="Needs you">Review<Icon name="chevron" size={14} /></Link>
        </div>
      </div>

      <div className="fm-block">
        <div className="fm-row-head"><h3>Switches and strips</h3><span>{`${controls.length} found`}</span></div>
        {CONTROL_KINDS.map((kind) => {
          const mine = controls.filter((c) => c.kind === kind)
          const ok = mine.filter((c) => verified.has(c.control_id)).length
          return (
            <Link key={kind} to="/mappings" className="fm-task fm-task-link" aria-label={`${CONTROL_KIND_LABEL[kind]}: ${ok} of ${mine.length} Verified`}>
              <span className={`fm-task-icon${ok ? ' on' : ''}`}><Icon name={kind} size={22} /></span>
              <div><strong>{CONTROL_KIND_LABEL[kind]}</strong><span>{`${ok} of ${mine.length} verified`}</span></div>
              <Icon name="chevron" size={18} />
            </Link>
          )
        })}
        <Link to="/robot" className="fm-task fm-task-link" aria-label="Robot">
          <span className="fm-task-icon on"><Icon name="robot" size={22} /></span>
          <div>
            <strong>{robot.ral.state === 'error' ? 'Error: check the robot' : task?.step ? STEP_LABEL[task.step] : ROBOT_STATE[robot.state]}</strong>
            <span>{task?.text ? <>{sentence(task.text)}{task.device_id && ` · ${devices.name(task.device_id)}`}</> : 'Waiting at the dock'}</span>
          </div>
          <Icon name="chevron" size={18} />
        </Link>
      </div>

      <div className="fm-map">
        <div className="fm-map-top">
          <span className="fm-map-room"><span aria-hidden="true" />Home map</span>
          <span className="fm-map-pill">{robot.state === 'idle' ? 'Robot at the dock' : ROBOT_STATE[robot.state]}</span>
        </div>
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
        <div className="fm-map-foot"><span>Camera video never leaves the home (C-05).</span><Link to="/mappings" className="fm-map-link">Devices<Icon name="chevron" size={12} /></Link></div>
      </div>

      <div className="fm-row-head fm-sec"><h3>Running or waiting ({active.length})</h3></div>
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

      <div className="fm-row-head fm-sec"><h3>Finished ({finished.length})</h3></div>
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
