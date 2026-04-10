import { useState, useEffect } from 'react'
import './App.css'

const STORAGE_KEY = 'pm-dashboard-data'
const DEFAULT_PROJECTS = [
  { id: 1, name: 'CTTH', color: '#2563eb' },
  { id: 2, name: 'Tactical Tactics', color: '#059669' },
  { id: 3, name: 'ASSORS', color: '#d97706' },
  { id: 4, name: 'Freelance', color: '#7c3aed' },
]
const STATUSES = ['À faire', 'En cours', 'En attente client', 'Terminé']
const STATUS_ICONS = ['📋', '⚡', '⏳', '✅']

const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
const fmt = d => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })
const daysUntil = d => {
  const diff = Math.ceil((new Date(d) - new Date()) / 86400000)
  if (diff < 0) return `${Math.abs(diff)}j retard`
  if (diff === 0) return "Aujourd'hui"
  if (diff === 1) return 'Demain'
  return `${diff}j`
}
const dlClass = d => {
  const diff = Math.ceil((new Date(d) - new Date()) / 86400000)
  if (diff < 0) return 'overdue'
  if (diff <= 2) return 'urgent'
  if (diff <= 5) return 'soon'
  return 'ok'
}

const load = () => { try { const r = localStorage.getItem(STORAGE_KEY); return r ? JSON.parse(r) : null } catch { return null } }
const save = d => localStorage.setItem(STORAGE_KEY, JSON.stringify(d))

function Modal({ open, onClose, title, children }) {
  if (!open) return null
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-head"><h3>{title}</h3><button onClick={onClose}>×</button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

function TaskForm({ projects, onSave, onClose, task }) {
  const [t, setT] = useState(task?.title || '')
  const [pId, setPId] = useState(task?.projectId || projects[0]?.id)
  const [st, setSt] = useState(task?.status || 'À faire')
  const [dl, setDl] = useState(task?.deadline || '')
  const [note, setNote] = useState(task?.note || '')

  const submit = () => {
    if (!t.trim()) return
    onSave({ id: task?.id || genId(), title: t.trim(), projectId: pId, status: st, deadline: dl || null, note: note.trim(), createdAt: task?.createdAt || new Date().toISOString() })
    onClose()
  }

  return (
    <div className="form">
      <input placeholder="Titre du livrable..." value={t} onChange={e => setT(e.target.value)} autoFocus />
      <div className="row">
        <select value={pId} onChange={e => setPId(Number(e.target.value))}>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select value={st} onChange={e => setSt(e.target.value)}>{STATUSES.map(s => <option key={s} value={s}>{s}</option>)}</select>
      </div>
      <input type="date" value={dl} onChange={e => setDl(e.target.value)} />
      <textarea placeholder="Note..." value={note} onChange={e => setNote(e.target.value)} rows={2} />
      <div className="row end">
        <button className="btn sec" onClick={onClose}>Annuler</button>
        <button className="btn pri" onClick={submit}>{task ? 'Modifier' : 'Ajouter'}</button>
      </div>
    </div>
  )
}

function Board({ tasks, projects, onStatus, onEdit, onDel }) {
  return (
    <div className="board">
      {STATUSES.map((s, i) => {
        const col = tasks.filter(t => t.status === s)
        return (
          <div className="col" key={s}>
            <div className="col-head"><span>{STATUS_ICONS[i]} {s}</span><span className="badge">{col.length}</span></div>
            {col.map(task => {
              const p = projects.find(pr => pr.id === task.projectId)
              return (
                <div className="card" key={task.id}>
                  <div className="card-top">
                    <span className="tag" style={{ background: p?.color }}>{p?.name}</span>
                    <span>
                      <button onClick={() => onEdit(task)}>✏️</button>
                      <button onClick={() => onDel(task.id)}>🗑</button>
                    </span>
                  </div>
                  <p className="card-title">{task.title}</p>
                  {task.deadline && <span className={`dl ${dlClass(task.deadline)}`}>{fmt(task.deadline)} — {daysUntil(task.deadline)}</span>}
                  {task.note && <p className="card-note">{task.note}</p>}
                  <div className="moves">
                    {STATUSES.filter(x => x !== s).map(x => (
                      <button key={x} onClick={() => onStatus(task.id, x)}>→ {x}</button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

function Timeline({ tasks, projects }) {
  const list = tasks.filter(t => t.deadline && t.status !== 'Terminé').sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
  if (!list.length) return <p className="empty">Aucune deadline à venir.</p>
  return (
    <div className="timeline">
      {list.map(t => {
        const p = projects.find(pr => pr.id === t.projectId)
        return (
          <div className={`tl-item ${dlClass(t.deadline)}`} key={t.id}>
            <div className="tl-date">{fmt(t.deadline)}</div>
            <div className="tl-dot" style={{ background: p?.color }} />
            <div className="tl-body">
              <span className="tag sm" style={{ background: p?.color }}>{p?.name}</span>
              <strong>{t.title}</strong>
              <span className="tl-cd">{daysUntil(t.deadline)}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Report({ tasks, projects }) {
  const active = tasks.filter(t => t.status !== 'Terminé')
  const [checked, setChecked] = useState({})
  const [notes, setNotes] = useState('')
  const [copied, setCopied] = useState(false)

  const gen = () => {
    const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    const done = active.filter(t => checked[t.id])
    const rest = active.filter(t => !checked[t.id])
    let r = `📊 DAILY REPORT — ${today}\n\n✅ RÉALISÉ :\n`
    done.length ? done.forEach(t => { const p = projects.find(pr => pr.id === t.projectId); r += `• [${p?.name}] ${t.title}\n` }) : r += '• (aucun)\n'
    r += `\n📋 EN COURS / À VENIR :\n`
    rest.forEach(t => { const p = projects.find(pr => pr.id === t.projectId); r += `• [${p?.name}] ${t.title}${t.deadline ? ` (${fmt(t.deadline)})` : ''}\n` })
    if (notes.trim()) r += `\n📝 NOTES :\n${notes.trim()}\n`
    return r
  }

  const copy = () => { navigator.clipboard.writeText(gen()); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="report">
      <p className="hint">Coche ce que tu as fait aujourd'hui :</p>
      {projects.map(p => {
        const pt = active.filter(t => t.projectId === p.id)
        if (!pt.length) return null
        return (
          <div key={p.id} className="rg">
            <h4 style={{ color: p.color }}>{p.name}</h4>
            {pt.map(t => (
              <label key={t.id}><input type="checkbox" checked={!!checked[t.id]} onChange={() => setChecked(prev => ({ ...prev, [t.id]: !prev[t.id] }))} />{t.title}</label>
            ))}
          </div>
        )
      })}
      <textarea placeholder="Notes additionnelles..." value={notes} onChange={e => setNotes(e.target.value)} rows={3} />
      <button className="btn pri" onClick={copy}>{copied ? '✅ Copié !' : '📋 Générer & Copier'}</button>
      {Object.values(checked).some(Boolean) && <pre className="preview">{gen()}</pre>}
    </div>
  )
}

function Projects({ projects, onUpdate }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState('#6366f1')
  const add = () => { if (!name.trim()) return; onUpdate([...projects, { id: Date.now(), name: name.trim(), color }]); setName('') }
  return (
    <div className="proj-mgr">
      {projects.map(p => (
        <div key={p.id} className="proj-item">
          <span className="dot" style={{ background: p.color }} /><span>{p.name}</span>
          <button onClick={() => onUpdate(projects.filter(x => x.id !== p.id))}>×</button>
        </div>
      ))}
      <div className="row">
        <input placeholder="Nouveau projet..." value={name} onChange={e => setName(e.target.value)} />
        <input type="color" value={color} onChange={e => setColor(e.target.value)} />
        <button className="btn pri" onClick={add}>+</button>
      </div>
    </div>
  )
}

export default function App() {
  const [data, setData] = useState(() => load() || { projects: DEFAULT_PROJECTS, tasks: [] })
  const [view, setView] = useState('board')
  const [modal, setModal] = useState(false)
  const [edit, setEdit] = useState(null)
  const [filter, setFilter] = useState('all')

  useEffect(() => save(data), [data])

  const upTasks = fn => setData(p => ({ ...p, tasks: fn(p.tasks) }))
  const saveTask = task => upTasks(ts => { const i = ts.findIndex(t => t.id === task.id); if (i >= 0) { const c = [...ts]; c[i] = task; return c } return [...ts, task] })
  const delTask = id => { if (!confirm('Supprimer ?')) return; upTasks(ts => ts.filter(t => t.id !== id)) }
  const chStatus = (id, s) => upTasks(ts => ts.map(t => t.id === id ? { ...t, status: s } : t))

  const filtered = filter === 'all' ? data.tasks : data.tasks.filter(t => t.projectId === Number(filter))
  const stats = {
    total: data.tasks.filter(t => t.status !== 'Terminé').length,
    late: data.tasks.filter(t => t.deadline && t.status !== 'Terminé' && new Date(t.deadline) < new Date()).length,
    wait: data.tasks.filter(t => t.status === 'En attente client').length,
  }

  return (
    <div className="app">
      <header>
        <div>
          <h1>⚡ PM Dashboard</h1>
          <div className="stats">
            <span className="st">{stats.total} actifs</span>
            {stats.late > 0 && <span className="st red">{stats.late} en retard</span>}
            {stats.wait > 0 && <span className="st yellow">{stats.wait} en attente</span>}
          </div>
        </div>
        <button className="btn pri" onClick={() => { setEdit(null); setModal(true) }}>+ Livrable</button>
      </header>
      <nav>
        <div className="tabs">
          {[['board','📋 Board'],['timeline','📅 Timeline'],['report','📊 Rapport'],['projects','⚙️ Projets']].map(([k,l]) => (
            <button key={k} className={view === k ? 'active' : ''} onClick={() => setView(k)}>{l}</button>
          ))}
        </div>
        {view !== 'projects' && (
          <select value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">Tous</option>
            {data.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
      </nav>
      <main>
        {view === 'board' && <Board tasks={filtered} projects={data.projects} onStatus={chStatus} onEdit={t => { setEdit(t); setModal(true) }} onDel={delTask} />}
        {view === 'timeline' && <Timeline tasks={filtered} projects={data.projects} />}
        {view === 'report' && <Report tasks={data.tasks} projects={data.projects} />}
        {view === 'projects' && <Projects projects={data.projects} onUpdate={p => setData(prev => ({ ...prev, projects: p }))} />}
      </main>
      <Modal open={modal} onClose={() => { setModal(false); setEdit(null) }} title={edit ? 'Modifier' : 'Nouveau livrable'}>
        <TaskForm projects={data.projects} task={edit} onSave={saveTask} onClose={() => { setModal(false); setEdit(null) }} />
      </Modal>
    </div>
  )
}
