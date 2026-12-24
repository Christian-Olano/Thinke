
'use client';
import DashboardNotes, { type NoteEntry } from '@/components/DashboardNotes';
import React, { useEffect, useMemo, useState , useRef} from 'react';
import OnboardingModal from "@/components/OnboardingModal";
import { STORAGE_KEYS, getLocalItem, setLocalItem } from "@/lib/localStore";
type Assignment = { id: string; title: string; course_name?: string | null; url?: string | null; due_at?: string | null; source?: string | null; status?: string | null; completed_at?: string | null; external_uid?: string | null; };
type StatusFilter = 'ALL' | 'PENDING' | 'OVERDUE' | 'FINISHED';
const ARCHIVE_STORAGE_KEY = 'thinke.archivedCourses'; const TRASH_KEY = 'thinke_recently_deleted_v1'; const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000;const norm = (c?: string | null) => (c ?? '').trim() || 'Uncategorized';
const isDone = (i: Assignment) => (i.status ?? '').toUpperCase() === 'FINISHED' || Boolean(i.completed_at);
const isOverdue = (i: Assignment, now: number) => !isDone(i) && Boolean(i.due_at) && now > 0 && new Date(i.due_at!).getTime() < now;
const fmtDue = (d?: string | null) => d && !Number.isNaN(new Date(d).getTime()) ? new Date(d).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'No due date';function guessCourse(raw: string, list: string[]): string | null {
  const s = raw.trim().toLowerCase();
  if (!s || list.some((c) => c.toLowerCase() === s)) return null;
  const dp = Array.from({ length: s.length + 1 }, (_, i) => i);
  for (const c of list) {
    const t = c.toLowerCase();
    const row = Array.from({ length: t.length + 1 }, (_, j) => j);
    for (let i = 1; i <= s.length; i++) { let prev = i; for (let j = 1; j <= t.length; j++) { const tmp = row[j]; row[j] = Math.min(row[j] + 1, prev + 1, dp[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1)); prev = tmp; } dp[0] = i; }
    if (row[t.length] <= 2) return c;
  }
  return null;
}export default function Home() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);
  const [items, setItems] = useState<Assignment[]>([]);
  const [itemsHydrated, setItemsHydrated] = useState(false);
  useEffect(() => {
    try {
      setItems(getLocalItem(STORAGE_KEYS.TASKS, []));
    } finally {
      setItemsHydrated(true);
    }
  }, []);
  useEffect(() => {
    if (!itemsHydrated) return;
    setLocalItem(STORAGE_KEYS.TASKS, items);
  }, [items, itemsHydrated]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(0);
  const [archived, setArchived] = useState<string[]>([]);
  const [dashTab, setDashTab] = useState<'tasks'|'notes'>('tasks');
  const [notes, setNotes] = useState<Record<string,string>>({});
  const [noteEntries, setNoteEntries] = useState<NoteEntry[]>([]);
  const noteEntriesHydratedRef = useRef(false);
  const updateNote = (k:string,v:string) => setNotes((prev)=>({...prev,[k]:v}));
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { try { const r = localStorage.getItem('thinke_notes_v1'); if (r) setNotes(JSON.parse(r)); const er = localStorage.getItem('thinke_note_entries_v1'); if (er) setNoteEntries(JSON.parse(er)); } catch (err) { console.warn('Notes load failed:', err); } finally { noteEntriesHydratedRef.current = true; } }, []);
  useEffect(() => { if (!noteEntriesHydratedRef.current) return; try { localStorage.setItem('thinke_notes_v1', JSON.stringify(notes)); } catch (err) { console.warn('Quick notes save failed:', err); } }, [notes]);
  useEffect(() => { if (!noteEntriesHydratedRef.current) return; if (noteEntries.length === 0) return; try { localStorage.setItem('thinke_note_entries_v1', JSON.stringify(noteEntries)); } catch (err) { console.warn('Note entries save failed:', err); } }, [noteEntries]);
  useEffect(() => { const iv = setInterval(() => setNowMs(Date.now()), 60_000); return () => clearInterval(iv); }, []);
  
  useEffect(() => { try { const raw = localStorage.getItem(ARCHIVE_STORAGE_KEY); if (raw) setArchived(JSON.parse(raw)); } catch {} finally { setHydrated(true); } }, []);
  useEffect(() => { if (hydrated) try { localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(archived)); } catch {} }, [archived, hydrated]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(TRASH_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const now = Date.now();
      const valid = parsed.filter((x: any) => now - x.deletedAt < FIFTEEN_DAYS_MS);
      setTrash(valid);
      localStorage.setItem(TRASH_KEY, JSON.stringify(valid));
    } catch {}
  }, []);
  const saveTrash = (next: typeof trash) => { setTrash(next); try { localStorage.setItem(TRASH_KEY, JSON.stringify(next)); } catch {} };  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [course, setCourse] = useState('ALL');
const [archivedView, setArchivedView] = useState(false); const [trashView, setTrashView] = useState(false); const [trash, setTrash] = useState<Array<{ id: string; kind: 'task' | 'note'; name: string; deletedAt: number; assignments?: Assignment[]; entries?: NoteEntry[] }>>([]);
  const [addOpen, setAddOpen] = useState(false);
  
  const load = async () => { setLoading(true); try { const r = await Promise.resolve({ ok: true, json: async () => ({ assignments: [] }) }); const d = await r.json(); setItems(Array.isArray(d) ? d : (Array.isArray((d as any)?.assignments) ? (d as any).assignments : [])); } finally { setLoading(false); } };
  useEffect(() => { let active = true; (async () => { setLoading(true); try { const r = await Promise.resolve({ ok: true, json: async () => ({ assignments: [] }) }); const d = await r.json(); if (active) setItems(Array.isArray(d) ? d : (Array.isArray((d as any)?.assignments) ? (d as any).assignments : [])); } finally { if (active) setLoading(false); } })(); return () => { active = false; }; }, []);
    const [title, setTitle] = useState('');
  const [cName, setCName] = useState('');
  const [url, setUrl] = useState('');
  const [due, setDue] = useState('');
  const [busy, setBusy] = useState(false);
  const [customCourse, setCustomCourse] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [userName, setUserName] = useState('');
  const [nameHydrated, setNameHydrated] = useState(false);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.USER_NAME) ?? "";
      if (saved) setUserName(saved);
    } finally {
      setNameHydrated(true);
    }
  }, []);
  const handleOnboardingComplete = (name: string) => { window.localStorage.setItem(STORAGE_KEYS.USER_NAME, name); setUserName(name); };
  useEffect(() => { const sync = () => setIsActive(document.visibilityState === 'visible' && document.hasFocus()); sync(); window.addEventListener('focus', sync); window.addEventListener('blur', sync); document.addEventListener('visibilitychange', sync); return () => { window.removeEventListener('focus', sync); window.removeEventListener('blur', sync); document.removeEventListener('visibilitychange', sync); }; }, []);
  const toggleDone = async (i: Assignment) => { const n = !isDone(i); setItems((p) => p.map((r) => (r.id === i.id ? { ...r, status: n ? 'FINISHED' : 'PENDING', completed_at: n ? new Date().toISOString() : null } : r))); await Promise.resolve({ ok: true, json: async () => ({ assignments: [] }) }); };
  const del = async (id: string) => { setItems((p) => p.filter((r) => r.id !== id)); await Promise.resolve({ ok: true, json: async () => ({ assignments: [] }) }); };
  const toggleArch = (c: string) => setArchived((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const moveTaskFolderToTrash = (c: string) => {
    if (!window.confirm(`Move folder "${c}" to Recently Deleted? It will be permanently deleted after 15 days.`)) return;
    const targets = items.filter((i) => norm(i.course_name) === c);
    setItems((prev) => prev.filter((i) => norm(i.course_name) !== c));
    setArchived((prev) => prev.filter((x) => x !== c));
    if (course === c) setCourse('ALL'); setSidebarOpen(false);
    saveTrash([{ id: 'task-' + c + '-' + Date.now(), kind: 'task', name: c, deletedAt: Date.now(), assignments: targets }, ...trash]);
  };
  const moveNoteFolderToTrash = (folder: string) => {
    const key = folder.trim().toUpperCase();
    if (!window.confirm(`Move notes folder "${key}" to Recently Deleted? It will be permanently deleted after 15 days.`)) return;
    const targets = noteEntries.filter((e) => e.course.trim().toUpperCase() === key);
    const nextEntries = noteEntries.filter((e) => e.course.trim().toUpperCase() !== key);
    setNoteEntries(nextEntries);
    try { localStorage.setItem('thinke_note_entries_v1', JSON.stringify(nextEntries)); } catch {}
    saveTrash([{ id: 'note-' + key + '-' + Date.now(), kind: 'note', name: key, deletedAt: Date.now(), entries: targets }, ...trash]);
  };
  const restoreTrashItem = (id: string) => {
    const item = trash.find((x) => x.id === id);
    if (!item) return;
    if (item.kind === 'task' && item.assignments) {
      setItems((prev) => [...prev, ...item.assignments!]);
    } else if (item.kind === 'note' && item.entries) {
      const nextEntries = [...item.entries, ...noteEntries];
      setNoteEntries(nextEntries);
      try { localStorage.setItem('thinke_note_entries_v1', JSON.stringify(nextEntries)); } catch {}
    }
    saveTrash(trash.filter((x) => x.id !== id));
  };
  const purgeTrashItem = async (id: string) => {
    const item = trash.find((x) => x.id === id);
    if (!item) return;
    if (!window.confirm(`Permanently delete "${item.name}"? This cannot be undone.`)) return;
    if (item.kind === 'task' && item.assignments) {
      await Promise.all(item.assignments.map((a) => Promise.resolve()));
    }
    saveTrash(trash.filter((x) => x.id !== id));
  };  const folders = useMemo(() => { const m = new Map<string, Assignment[]>(); for (const i of items) { const c = norm(i.course_name); m.set(c, [...(m.get(c) ?? []), i]); } return [...m.entries()].map(([c, list]) => ({ course: c, items: list, over: list.filter((i) => isOverdue(i, nowMs)), fin: list.filter(isDone), pend: list.filter((i) => !isDone(i) && !isOverdue(i, nowMs)) })).sort((a, b) => a.course.localeCompare(b.course)); }, [items, nowMs]);
  const active = useMemo(() => folders.filter((f) => !archived.includes(f.course)), [folders, archived]);
  const archList = useMemo(() => folders.filter((f) => archived.includes(f.course)), [folders, archived]);
  const visible = useMemo(() => { const b = archivedView ? archList : active; return course === 'ALL' ? b : b.filter((f) => f.course === course); }, [archivedView, archList, active, course]);
  const counts = useMemo(() => { const a = items.filter((i) => !archived.includes(norm(i.course_name))); const fin = a.filter(isDone).length; return { total: a.length, pend: a.length - fin, over: a.filter((i) => isOverdue(i, nowMs)).length, fin }; }, [items, archived, nowMs]);  return (
    <div className="min-h-screen bg-[#fdf2f4] text-slate-800">
      <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-2 border-b border-rose-100 bg-white/95 px-3 py-2 backdrop-blur sm:px-5">
        <button type="button" onClick={() => setSidebarOpen((v) => !v)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50/50">☰ Menu</button>
        <span className="text-lg font-bold tracking-tight text-slate-900"><span className="flex items-center gap-2"><img src="/thinke-logo.webp" alt="Thinke logo" className="h-7 w-7 rounded-lg object-contain" /><span>Thinke</span></span></span>
      <span className="ml-auto hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-500 sm:inline-flex sm:px-3 sm:text-xs"><span className="h-1.5 w-1.5 rounded-full bg-rose-400" />{userName ? `${userName}\x27s personal buddy` : "Personal buddy"}</span></header>
      <div className="flex w-full">
        {sidebarOpen && <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-20 bg-slate-900/15 lg:hidden" aria-hidden="true" />}
        <aside className={`${sidebarOpen ? 'fixed inset-y-14 left-0 z-20 block w-60 bg-white lg:static lg:z-auto' : 'hidden'} max-h-[calc(100dvh-3.5rem)] min-h-[calc(100dvh-3.5rem)] overflow-y-auto pb-8 shrink-0 border-r border-rose-100/80 bg-white/90 p-4 space-y-5`}>
          {(['ALL', 'PENDING', 'OVERDUE', 'FINISHED'] as const).map((k) => (
            <button key={k} type="button" onClick={() => { setArchivedView(false); setTrashView(false); setStatus(k); setSidebarOpen(false); }} className={`flex w-full justify-between rounded-xl px-3 py-2 text-sm ${!archivedView && status === k ? 'bg-rose-50 font-medium text-rose-700' : 'text-slate-600 hover:bg-slate-50'}`}><span>{k === 'ALL' ? 'Dashboard' : k[0] + k.slice(1).toLowerCase()}</span><span>{k === 'ALL' ? counts.total : k === 'PENDING' ? counts.pend : k === 'OVERDUE' ? counts.over : counts.fin}</span></button>
          ))}
          <button type="button" onClick={() => { setTrashView(false); setArchivedView((p) => !p); setCourse('ALL'); setSidebarOpen(false); }} className="flex w-full justify-between rounded-xl px-3 py-2 text-sm text-slate-500 hover:bg-slate-50"><span>{archivedView ? 'Back to Active' : 'Archived'}</span><span>{archList.length}</span></button>
        
          <button type="button" onClick={() => { setArchivedView(false); setTrashView((prev) => !prev); setCourse('ALL'); setSidebarOpen(false); }} className={`flex w-full justify-between rounded-xl px-3 py-2 text-sm ${trashView ? 'bg-rose-50 font-medium text-rose-700' : 'text-slate-500 hover:bg-slate-50'}`}><span>{trashView ? 'Back to Active' : 'Recently Deleted'}</span><span>{trash.length}</span></button>
        </aside>        <main className="min-w-0 flex-1 space-y-5 p-5 sm:p-8">
          <section className="flex flex-col justify-between gap-4 rounded-3xl border border-rose-100/80 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:px-8">
            <div className="space-y-3">
              <h1 className="text-xl font-bold leading-snug text-slate-900 sm:text-2xl">{archivedView ? (userName ? `All tucked away, ${userName}.` : "Archived Courses") : course !== "ALL" ? course : status === "OVERDUE" ? (userName ? `Oh no ${userName}, let\x27s finish this asap!` : "Overdue") : status === "PENDING" ? (userName ? `You\x27ve got this, ${userName} - let\x27s chip away at these.` : "Pending") : status === "FINISHED" ? (userName ? `Awesome job, ${userName}! Look at all that progress.` : "Finished") : (userName ? `Hi, ${userName}! Ready to tackle today?` : "Dashboard")}</h1>
              <div className="flex flex-wrap gap-2 text-xs font-medium">
                <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-700">{counts.pend} pending</span>
                <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-600">{counts.over} overdue</span>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">{counts.fin} finished</span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                
                
                {!archivedView && course === 'ALL' && status === 'ALL' && <button type="button" onClick={() => setAddOpen(true)} className="rounded-xl bg-[#f48fb1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#ec769d]">+ New Task</button>}
              </div>
            </div>
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center self-center sm:h-40 sm:w-40"><div className="thinke-pink-glow thinke-pink-glow pointer-events-none absolute inset-2 rounded-full bg-gradient-to-tr from-rose-300/60 via-pink-200/70 to-amber-100/60 blur-xl ring-8 ring-pink-300/30" /><img src={archivedView ? "/thinke-archive.webp" : status === "PENDING" ? "/thinke-pending.webp" : status === "OVERDUE" ? "/thinke-overdue.webp" : status === "FINISHED" ? "/thinke-finished.webp" : "/thinke-allQueue.webp"} alt="thinke corgi mascot" className="relative z-10 h-32 w-32 rounded-2xl object-contain drop-shadow-[0_0_14px_rgba(244,143,177,0.45)] sm:h-36 sm:w-36" /></div>
          </section>
          {!archivedView && course === "ALL" && status === "ALL" && (<div className="flex items-center gap-1.5 rounded-2xl border border-rose-100 bg-white p-1 shadow-sm lg:hidden"><button type="button" onClick={() => setDashTab("tasks")} className={dashTab === "tasks" ? "flex-1 rounded-xl bg-[#f48fb1] py-2 text-xs font-semibold text-white shadow-sm" : "flex-1 rounded-xl py-2 text-xs font-semibold text-slate-600 hover:bg-rose-50"}>Tasks</button><button type="button" onClick={() => setDashTab("notes")} className={dashTab === "notes" ? "flex-1 rounded-xl bg-[#f48fb1] py-2 text-xs font-semibold text-white shadow-sm" : "flex-1 rounded-xl py-2 text-xs font-semibold text-slate-600 hover:bg-rose-50"}>Notes</button></div>)}
          {trashView ? (
          <section className="space-y-4">
            <div className="rounded-3xl border border-amber-200 bg-amber-50/80 px-5 py-4 text-xs text-amber-800 shadow-sm">
              <strong className="font-semibold">Warning:</strong> Folders in Recently Deleted will be <strong>permanently deleted after 15 days</strong>. Restore any folder before then to keep its tasks or notes.
            </div>
            {trash.length === 0 ? (
              <div className="rounded-3xl border border-rose-100 bg-white p-10 text-center text-sm text-slate-400">Recently Deleted is empty.</div>
            ) : (
              trash.map((item) => {
                const daysLeft = Math.max(0, Math.ceil((FIFTEEN_DAYS_MS - (Date.now() - item.deletedAt)) / (24 * 60 * 60 * 1000)));
                const count = item.kind === 'task' ? (item.assignments?.length ?? 0) : (item.entries?.length ?? 0);
                return (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-rose-100 bg-white px-6 py-4 shadow-sm">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-800">{item.name} <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium uppercase text-slate-500">{item.kind}</span></h3>
                      <p className="text-xs text-slate-400">{count} item(s) · {daysLeft} day(s) left before permanent deletion</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => restoreTrashItem(item.id)} className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100">Restore</button>
                      <button type="button" onClick={() => purgeTrashItem(item.id)} className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50">Delete Forever</button>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        ) : (!archivedView && course === "ALL" && status === "ALL" ? (<div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"><div className={dashTab === "notes" ? "space-y-4 lg:col-span-5" : "hidden space-y-4 lg:col-span-5 lg:block"}><DashboardNotes courses={Array.from(new Set(folders.map((x) => x.course)))} notes={notes} onChangeNote={updateNote} entries={noteEntries} onSaveEntry={(e) => setNoteEntries((prev) => { const next = [{ ...e, id: String(Date.now()), updatedAt: new Date().toISOString() }, ...prev]; try { localStorage.setItem('thinke_note_entries_v1', JSON.stringify(next)); } catch (err) { console.warn('Direct note save failed:', err); } return next; })} onDeleteEntry={(id) => setNoteEntries((prev) => { const next = prev.filter((x) => x.id !== id); try { localStorage.setItem('thinke_note_entries_v1', JSON.stringify(next)); } catch {} return next; })} deletedFolders={trash.filter((x) => x.kind === 'note').map((x) => x.name)} onDeleteFolder={moveNoteFolderToTrash} /></div><div className={dashTab === "tasks" ? "space-y-4 lg:col-span-7" : "hidden space-y-4 lg:col-span-7 lg:block"}><div className="flex items-center justify-between px-1"><h2 className="text-sm font-bold tracking-wide text-slate-800">TASKS BY SUBJECT</h2><span className="text-xs text-slate-400">{visible.length} folders</span></div>{loading ? <div className="rounded-3xl border border-rose-100 bg-white p-10 text-center text-sm text-slate-400">Loading...</div> : visible.map((f) => (
            <section key={f.course} className="overflow-hidden rounded-3xl border border-rose-100/80 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <div><h2 className="text-base font-semibold text-slate-800">{f.course}</h2><p className="text-xs text-slate-400">{f.over.length} overdue · {f.pend.length} pending · {f.fin.length} finished</p></div>
                <div className="flex items-center gap-2"><button type="button" onClick={() => toggleArch(f.course)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600">{archived.includes(f.course) ? 'Unarchive' : 'Archive'}</button><button type="button" onClick={() => moveTaskFolderToTrash(f.course)} className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50">Delete</button></div>
              </div>
              <div className="divide-y divide-slate-100">
                {f.items.filter((i) => archivedView || status === 'ALL' || (status === 'FINISHED' ? isDone(i) : status === 'OVERDUE' ? isOverdue(i, nowMs) : !isDone(i))).map((i) => (
                  <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5">
                    <div className="flex items-center gap-3"><input type="checkbox" checked={isDone(i)} onChange={() => toggleDone(i)} className="h-4 w-4 accent-rose-400" /><span className={`text-sm font-medium ${isDone(i) ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{i.title}</span>{isOverdue(i, nowMs) && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-600">Overdue</span>}</div>
                    <div className="flex items-center gap-3"><span className="text-xs text-slate-400">Due: {fmtDue(i.due_at)}</span><button type="button" onClick={() => del(i.id)} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-500 hover:text-rose-600">Delete</button></div>
                  </div>
                ))}
              </div>
            </section>
          ))}
          </div>
        </div>
      ) : (
        visible.map((f) => (
          <section key={f.course} className="overflow-hidden rounded-3xl border border-rose-100/80 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div><h2 className="text-base font-semibold text-slate-800">{f.course}</h2><p className="text-xs text-slate-400">{f.over.length} overdue · {f.pend.length} pending · {f.fin.length} finished</p></div>
              <div className="flex items-center gap-2"><button type="button" onClick={() => toggleArch(f.course)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600">{archived.includes(f.course) ? 'Unarchive' : 'Archive'}</button><button type="button" onClick={() => moveTaskFolderToTrash(f.course)} className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50">Delete</button></div>
            </div>
            <div className="divide-y divide-slate-100">
              {f.items.filter((i) => archivedView || status === 'ALL' || (status === 'FINISHED' ? isDone(i) : status === 'OVERDUE' ? isOverdue(i, nowMs) : !isDone(i))).map((i) => (
                <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5">
                  <div className="flex items-center gap-3"><input type="checkbox" checked={isDone(i)} onChange={() => toggleDone(i)} className="h-4 w-4 accent-rose-400" /><span className={`text-sm font-medium ${isDone(i) ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{i.title}</span>{isOverdue(i, nowMs) && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-600">Overdue</span>}</div>
                  <div className="flex items-center gap-3"><span className="text-xs text-slate-400">Due: {fmtDue(i.due_at)}</span><button type="button" onClick={() => del(i.id)} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-500 hover:text-rose-600">Delete</button></div>
                </div>
              ))}
            </div>
          </section>
        ))
      )
      )}      </main>
      </div>
      {nameHydrated && !userName && <OnboardingModal onComplete={handleOnboardingComplete} />}
      {addOpen && <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/30 p-4"><form onSubmit={async (e) => { e.preventDefault(); if (!title.trim()) return; setBusy(true); const s = guessCourse(cName, folders.map((x) => x.course)); const newTask: Assignment = { id: crypto.randomUUID(), title: title.trim(), course_name: (s || cName).trim().toUpperCase() || null, url: url.trim() || null, due_at: due ? new Date(due).toISOString() : null, source: 'manual', status: 'PENDING', completed_at: null }; setItems((prev) => [newTask, ...prev]); setTitle(''); setCName(''); setUrl(''); setDue(''); setCustomCourse(false); setAddOpen(false); setBusy(false); }} className="w-full max-w-md space-y-3 rounded-3xl bg-white p-6 shadow-xl"><h2 className="text-base font-semibold">Add Pending Work</h2><input required placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-xl border px-3 py-2 text-sm" /><select value={customCourse ? "__CUSTOM__" : cName} onChange={(e) => { if (e.target.value === "__CUSTOM__") { setCustomCourse(true); setCName(""); } else { setCustomCourse(false); setCName(e.target.value); } }} className="w-full rounded-xl border px-3 py-2 text-sm bg-white"><option value="">Select existing course folder</option>{Array.from(new Set(folders.map((x) => x.course.trim().toUpperCase()))).map((code) => (<option key={code} value={code}>{code}</option>))}<option value="__CUSTOM__">+ Add new course folder...</option></select>{customCourse && <input required placeholder="New course code (e.g. INTE-201)" value={cName} onChange={(e) => setCName(e.target.value)} className="w-full rounded-xl border px-3 py-2 text-sm" />}<input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="w-full rounded-xl border px-3 py-2 text-sm" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setAddOpen(false)} className="rounded-xl border px-3 py-2 text-xs">Cancel</button><button disabled={busy} className="rounded-xl bg-[#f48fb1] px-4 py-2 text-xs font-semibold text-white">Save</button></div></form></div>}
          </div>
  );
}