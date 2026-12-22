
'use client';

import React, { useEffect, useMemo, useState } from 'react';

type Assignment = {
  id: string;
  title: string;
  course_name?: string | null;
  url?: string | null;
  due_at?: string | null;
  source?: string | null;
  status?: string | null;
  completed_at?: string | null;
  external_uid?: string | null;
};

type StatusFilter = 'ALL' | 'PENDING' | 'OVERDUE' | 'FINISHED';
const ARCHIVE_STORAGE_KEY = 'thinke.archivedCourses';

function normalizeCourse(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  return trimmed.length > 0 ? trimmed : 'Uncategorized';
}

function levenshtein(a: string, b: string): number {
  const s = a.toLowerCase(), t = b.toLowerCase();
  const dp = Array.from({ length: s.length + 1 }, (_, i) => i);
  for (let j = 1; j <= t.length; j++) {
    let prev = dp[0]; dp[0] = j;
    for (let i = 1; i <= s.length; i++) {
      const temp = dp[i];
      dp[i] = Math.min(dp[i] + 1, dp[i - 1] + 1, prev + (s[i - 1] === t[j - 1] ? 0 : 1));
      prev = temp;
    }
  }
  return dp[s.length];
}

function findCourseSuggestion(input: string, existing: string[]): string | null {
  const clean = input.trim();
  if (!clean || existing.some((c) => c.toLowerCase() === clean.toLowerCase())) return null;
  const compact = clean.replace(/[\s_-]+/g, '').toLowerCase();
  const match = existing.find((c) => c.replace(/[\s_-]+/g, '').toLowerCase() === compact);
  if (match) return match;
  let best: { course: string; dist: number } | null = null;
  for (const c of existing) {
    const dist = levenshtein(clean, c);
    const maxAllowed = Math.max(1, Math.floor(Math.min(clean.length, c.length) * 0.35));
    if (dist <= maxAllowed && (!best || dist < best.dist)) best = { course: c, dist };
  }
  return best ? best.course : null;
}

const isFinishedItem = (i: Assignment) => (i.status ?? '').toUpperCase() === 'FINISHED' || Boolean(i.completed_at);
const isOverdueItem = (i: Assignment, nowMs: number) => {
  if (isFinishedItem(i) || !i.due_at) return false;
  const due = new Date(i.due_at).getTime();
  return !Number.isNaN(due) && due < nowMs;
};
const formatDue = (dueAt?: string | null) => {
  if (!dueAt) return 'No due date';
  const d = new Date(dueAt);
  return Number.isNaN(d.getTime()) ? 'No due date' : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};
export default function Home() {
  const [items, setItems] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [icsModalOpen, setIcsModalOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [entryMode, setEntryMode] = useState<'manual' | 'classroom' | 'teams'>('manual');
  const [title, setTitle] = useState('');
  const [courseName, setCourseName] = useState('');
  const [courseSuggestion, setCourseSuggestion] = useState<string | null>(null);
  const [bypassTypoCheck, setBypassTypoCheck] = useState(false);
  const [url, setUrl] = useState('');
  const [dueLocal, setDueLocal] = useState('');
  const [icsUrl, setIcsUrl] = useState('');
  const [icsLabel, setIcsLabel] = useState('Calendar Feed');
  const [icsText, setIcsText] = useState('');
  const [icsStatus, setIcsStatus] = useState<string | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [archivedCourses, setArchivedCourses] = useState<string[]>([]);
  const [archiveHydrated, setArchiveHydrated] = useState(false);
  const [showFinished, setShowFinished] = useState(true);
  const [nowMs, setNowMs] = useState<number>(0);

  useEffect(() => { setNowMs(Date.now()); const iv = window.setInterval(() => setNowMs(Date.now()), 60_000); return () => window.clearInterval(iv); }, []);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(ARCHIVE_STORAGE_KEY);
      if (raw) { const p = JSON.parse(raw); if (Array.isArray(p)) setArchivedCourses(p.map((c) => normalizeCourse(String(c)))); }
    } catch {} finally { setArchiveHydrated(true); }
  }, []);
  useEffect(() => { if (!archiveHydrated) return; try { window.localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(archivedCourses)); } catch {} }, [archivedCourses, archiveHydrated]);

  async function loadItems() {
    setLoading(true); setError(null);
    try {
      const res = await fetch('/api/assignments', { cache: 'no-store' });
      if (!res.ok) throw new Error(`Failed to load (${res.status})`);
      const data = await res.json();
      setItems(Array.isArray(data) ? data : data.assignments ?? data.items ?? []);
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed to load assignments'); }
    finally { setLoading(false); }
  }
  useEffect(() => { loadItems(); }, []);

  function toggleArchiveCourse(course: string) {
    const c = normalizeCourse(course);
    setArchivedCourses((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }

  const folders = useMemo(() => {
    const map = new Map<string, Assignment[]>();
    for (const item of items) { const c = normalizeCourse(item.course_name); map.set(c, [...(map.get(c) ?? []), item]); }
    return Array.from(map.entries()).map(([course, list]) => ({
      course, items: list,
      overdue: list.filter((i) => isOverdueItem(i, nowMs)),
      pending: list.filter((i) => !isFinishedItem(i) && !isOverdueItem(i, nowMs)),
      finished: list.filter((i) => isFinishedItem(i)),
    })).sort((a, b) => a.course.localeCompare(b.course));
  }, [items, nowMs]);

  const activeFolders = useMemo(() => folders.filter((f) => !archivedCourses.includes(f.course)), [folders, archivedCourses]);
  const archivedFolderList = useMemo(() => folders.filter((f) => archivedCourses.includes(f.course)), [folders, archivedCourses]);
  const visibleFolders = useMemo(() => {
    const base = showArchived ? archivedFolderList : activeFolders;
    return selectedCourse === 'ALL' ? base : base.filter((f) => f.course === selectedCourse);
  }, [showArchived, archivedFolderList, activeFolders, selectedCourse]);

  const counts = useMemo(() => {
    const activeItems = items.filter((i) => !archivedCourses.includes(normalizeCourse(i.course_name)));
    const overdue = activeItems.filter((i) => isOverdueItem(i, nowMs)).length;
    const finished = activeItems.filter((i) => isFinishedItem(i)).length;
    return { total: activeItems.length, pending: activeItems.length - finished, overdue, finished };
  }, [items, archivedCourses, nowMs]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (!bypassTypoCheck && courseName.trim()) {
      const suggestion = findCourseSuggestion(courseName, Array.from(new Set(items.map((a) => normalizeCourse(a.course_name)))));
      if (suggestion) { setCourseSuggestion(suggestion); return; }
    }
    setSubmitting(true); setError(null);
    try {
      const res = await fetch('/api/assignments', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), course_name: courseName.trim() || null, url: url.trim() || null, due_at: dueLocal ? new Date(dueLocal).toISOString() : null, source: entryMode === 'manual' ? 'MANUAL' : entryMode.toUpperCase() }),
      });
      if (!res.ok) throw new Error(`Save failed (${res.status})`);
      setTitle(''); setCourseName(''); setCourseSuggestion(null); setBypassTypoCheck(false); setUrl(''); setDueLocal(''); setAddModalOpen(false);
      await loadItems();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not add item'); }
    finally { setSubmitting(false); }
  }

  async function handleToggleDone(item: Assignment) {
    const next = !isFinishedItem(item);
    setItems((prev) => prev.map((r) => (r.id === item.id ? { ...r, status: next ? 'FINISHED' : 'PENDING', completed_at: next ? new Date().toISOString() : null } : r)));
    try { await fetch('/api/assignments', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: item.id, status: next ? 'FINISHED' : 'PENDING', completed_at: next ? new Date().toISOString() : null }) }); }
    catch { await loadItems(); }
  }

  async function handleDelete(id: string) {
    setItems((prev) => prev.filter((r) => r.id !== id));
    try { const res = await fetch(`/api/assignments?id=${encodeURIComponent(id)}`, { method: 'DELETE' }); if (!res.ok) await loadItems(); }
    catch { await loadItems(); }
  }

  async function handleSyncClassroom() { setSyncing(true); setError(null); try { await loadItems(); } finally { setSyncing(false); } }

  async function handleImportIcs(e: React.FormEvent) {
    e.preventDefault(); setSubmitting(true); setIcsStatus(null);
    try {
      const res = await fetch('/api/assignments/import-ics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: icsUrl.trim() || null, label: icsLabel.trim() || 'Calendar Feed', icsText: icsText.trim() || null }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Import failed (${res.status})`);
      setIcsStatus(`Imported ${data.imported ?? 0} item(s).`); setIcsText(''); await loadItems();
    } catch (e) { setIcsStatus(e instanceof Error ? e.message : 'ICS import failed'); }
    finally { setSubmitting(false); }
  }
  return (
    <div className="min-h-screen bg-[#fff5f7] text-[#3d262f]">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#f5d5dc] bg-white/90 px-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setSidebarOpen((v) => !v)} className="rounded-lg border border-[#f5d5dc] px-2.5 py-1.5 text-xs text-[#3d262f] hover:bg-[#fff0f3] lg:hidden">Menu</button>
          <span className="text-base font-semibold tracking-tight text-[#3d262f]">thinke</span>
          <span className="hidden text-xs text-[#856874] sm:inline">{counts.pending} pending · {counts.overdue} overdue · {counts.finished} finished</span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleSyncClassroom} disabled={syncing} className="rounded-lg border border-[#f5d5dc] bg-[#fff5f7] px-3 py-1.5 text-xs font-medium text-[#3d262f] hover:bg-[#f3ecf8] disabled:opacity-50">{syncing ? 'Syncing...' : 'Sync'}</button>
          <button type="button" onClick={() => { setIcsStatus(null); setIcsModalOpen(true); }} className="rounded-lg border border-[#f5d5dc] bg-[#fff5f7] px-3 py-1.5 text-xs font-medium text-[#3d262f] hover:bg-[#f3ecf8]">Import ICS</button>
          <button type="button" onClick={() => { setError(null); setCourseSuggestion(null); setAddModalOpen(true); }} className="rounded-lg bg-[#f4a7b9] px-3.5 py-1.5 text-xs font-medium text-[#3d262f] hover:bg-[#e3829a]">+ New Task</button>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl">
        <aside className={`${sidebarOpen ? 'fixed inset-y-14 left-0 z-20 block w-64 bg-white lg:static lg:z-auto' : 'hidden'} shrink-0 border-r border-[#f5d5dc] p-4 lg:block lg:w-64`}>
          <div className="space-y-6">
            <div>
              <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-[#856874]">Views</p>
              <nav className="space-y-1 text-sm">
                {([['ALL', 'All Queue', counts.total], ['PENDING', 'Pending', counts.pending], ['OVERDUE', 'Overdue', counts.overdue], ['FINISHED', 'Finished', counts.finished]] as const).map(([key, label, count]) => (
                  <button key={key} type="button" onClick={() => { setShowArchived(false); setStatusFilter(key); setSidebarOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition ${!showArchived && statusFilter === key ? 'bg-[#f4a7b9]/20 text-[#a63d58] font-medium' : 'text-[#3d262f] hover:bg-[#fff0f3]'}`}>
                    <span>{label}</span><span className="text-xs text-[#856874]">{count}</span>
                  </button>
                ))}
              </nav>
            </div>
            <div>
              <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-[#856874]">Courses</p>
              <div className="space-y-1 text-sm">
                <button type="button" onClick={() => { setShowArchived(false); setSelectedCourse('ALL'); setSidebarOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left ${!showArchived && selectedCourse === 'ALL' ? 'bg-[#f3ecf8] text-[#3d262f]' : 'text-[#3d262f] hover:bg-[#fff0f3]'}`}>
                  <span>All Courses</span><span className="text-xs text-[#856874]">{activeFolders.length}</span>
                </button>
                {activeFolders.map((folder) => (
                  <button key={folder.course} type="button" onClick={() => { setShowArchived(false); setSelectedCourse(folder.course); setSidebarOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left ${!showArchived && selectedCourse === folder.course ? 'bg-[#f3ecf8] text-[#3d262f]' : 'text-[#3d262f] hover:bg-[#fff0f3]'}`}>
                    <span className="truncate">{folder.course}</span><span className="text-xs text-[#856874]">{folder.items.length}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="border-t border-[#f5d5dc] pt-4">
              <button type="button" onClick={() => { setShowArchived((p) => !p); setSelectedCourse('ALL'); setSidebarOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm transition ${showArchived ? 'bg-amber-500/15 text-[#8a5324]' : 'text-[#856874] hover:bg-[#fff0f3] hover:text-[#3d262f]'}`}>
                <span>{showArchived ? 'Back to Active' : 'Archived'}</span><span className="rounded-full bg-[#f3ecf8] px-2 py-0.5 text-xs">{archivedFolderList.length}</span>
              </button>
            </div>
          </div>
        </aside>
        <main className="min-w-0 flex-1 p-5 sm:p-7">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-[#3d262f]">{showArchived ? 'Archived Courses' : selectedCourse === 'ALL' ? (statusFilter === 'ALL' ? 'All Queue' : `${statusFilter[0]}${statusFilter.slice(1).toLowerCase()}`) : selectedCourse}</h1>
              <p className="text-xs text-[#856874]">{showArchived ? 'Folders hidden from your active queue. Unarchive to restore.' : 'Focused course folders with instant archive, completion, and delete.'}</p>
            </div>
            {!showArchived && statusFilter === 'FINISHED' && (
              <button type="button" onClick={() => setShowFinished((v) => !v)} className="rounded-lg border border-[#f5d5dc] px-3 py-1.5 text-xs text-[#3d262f] hover:bg-[#fff0f3]">{showFinished ? 'Hide finished' : 'Show finished'}</button>
            )}
          </div>
          {error && <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">{error}</div>}
          {loading ? (
            <div className="rounded-2xl border border-[#f5d5dc] bg-white/[0.02] p-8 text-center text-sm text-[#856874]">Loading your queue...</div>
          ) : visibleFolders.length === 0 ? (
            <div className="rounded-2xl border border-[#f5d5dc] bg-white/[0.02] p-10 text-center">
              <p className="text-sm font-medium text-[#3d262f]">{showArchived ? 'No archived folders yet.' : 'Nothing here right now.'}</p>
              <p className="mt-1 text-xs text-[#856874]">{showArchived ? 'Click Archive on any course folder to move it here.' : 'Add a task with + New Task or import an .ics feed.'}</p>
            </div>
          ) : (
            <div className="space-y-5">
              {visibleFolders.map((folder) => {
                const isArchived = archivedCourses.includes(folder.course);
                const filteredItems = folder.items.filter((item) => {
                  if (showArchived) return true;
                  if (statusFilter === 'OVERDUE') return isOverdueItem(item, nowMs);
                  if (statusFilter === 'FINISHED') return showFinished && isFinishedItem(item);
                  if (statusFilter === 'PENDING') return !isFinishedItem(item);
                  return true;
                });
                if (!showArchived && filteredItems.length === 0) return null;
                return (
                  <section key={folder.course} className="overflow-hidden rounded-2xl border border-[#f5d5dc] bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f5d5dc] px-4 py-3">
                      <div className="flex items-center gap-2.5"><h2 className="text-sm font-semibold text-[#3d262f]">{folder.course}</h2><span className="rounded-full bg-[#f3ecf8] px-2 py-0.5 text-[11px] text-[#3d262f]">{filteredItems.length}</span></div>
                      <div className="flex items-center gap-3 text-xs text-[#856874]">
                        <span className="hidden sm:inline">{folder.overdue.length} overdue · {folder.pending.length} pending · {folder.finished.length} finished</span>
                        <button type="button" onClick={() => toggleArchiveCourse(folder.course)} className="rounded-lg border border-[#f5d5dc] bg-[#fff5f7] px-2.5 py-1 text-xs text-[#3d262f] hover:bg-[#f3ecf8]">{isArchived ? 'Unarchive' : 'Archive'}</button>
                      </div>
                    </div>
                    <div className="divide-y divide-[#f5d5dc]">
                      {filteredItems.map((item) => {
                        const done = isFinishedItem(item), overdue = isOverdueItem(item, nowMs);
                        return (
                          <div key={item.id} className="group flex items-center justify-between gap-4 px-4 py-3 transition hover:bg-[#fff0f3]">
                            <div className="flex min-w-0 items-start gap-3">
                              <input type="checkbox" checked={done} onChange={() => handleToggleDone(item)} aria-label={`Mark ${item.title} done`} className="mt-1 h-4 w-4 rounded border-[#e3829a] bg-[#fff5f7] accent-[#e3829a]" />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  {item.url ? <a href={item.url} target="_blank" rel="noreferrer" className={`truncate text-sm font-medium hover:underline ${done ? 'text-[#856874] line-through' : 'text-[#3d262f]'}`}>{item.title}</a> : <span className={`truncate text-sm font-medium ${done ? 'text-[#856874] line-through' : 'text-[#3d262f]'}`}>{item.title}</span>}
                                  {item.source && <span className="rounded bg-[#f3ecf8] px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-[#3d262f]">{item.source}</span>}
                                  {overdue && <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-medium text-rose-300">Overdue</span>}
                                </div>
                                <p className="mt-0.5 text-xs text-[#856874]">Due: {formatDue(item.due_at)}</p>
                              </div>
                            </div>
                            <button type="button" onClick={() => handleDelete(item.id)} className="rounded-lg border border-rose-500/20 px-2.5 py-1 text-xs text-rose-300 opacity-80 transition hover:bg-rose-500/15 group-hover:opacity-100">Delete</button>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </main>
      </div>
      {addModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#3d262f]/30 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#f5d5dc] bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-base font-semibold text-[#3d262f]">Add Pending Work</h2><button type="button" onClick={() => setAddModalOpen(false)} className="text-xs text-[#856874] hover:text-[#3d262f]">Close</button></div>
            <form onSubmit={handleAdd} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input required placeholder="Activity title (e.g., Lab 4 Reflection)" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-[#f5d5dc] bg-[#fff5f7] px-3.5 py-2.5 text-sm text-[#3d262f] placeholder:text-[#856874] focus:border-[#e3829a] focus:outline-none" />
                <input placeholder="Course code (e.g., INTE-201)" value={courseName} onChange={(e) => { setCourseName(e.target.value); setCourseSuggestion(null); setBypassTypoCheck(false); }} className="rounded-xl border border-[#f5d5dc] bg-[#fff5f7] px-3.5 py-2.5 text-sm text-[#3d262f] placeholder:text-[#856874] focus:border-[#e3829a] focus:outline-none" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input placeholder="Link (Forms, Drive, Teams, Classroom)" value={url} onChange={(e) => setUrl(e.target.value)} className="rounded-xl border border-[#f5d5dc] bg-[#fff5f7] px-3.5 py-2.5 text-sm text-[#3d262f] placeholder:text-[#856874] focus:border-[#e3829a] focus:outline-none" />
                <input type="datetime-local" value={dueLocal} onChange={(e) => setDueLocal(e.target.value)} className="rounded-xl border border-[#f5d5dc] bg-[#fff5f7] px-3.5 py-2.5 text-sm text-[#3d262f] focus:border-[#e3829a] focus:outline-none" />
              </div>
              <div className="flex items-center justify-between pt-1">
                <select value={entryMode} onChange={(e) => setEntryMode(e.target.value as 'manual' | 'classroom' | 'teams')} className="rounded-xl border border-[#f5d5dc] bg-[#fff5f7] px-3 py-2 text-xs text-[#3d262f]"><option value="manual">Manual / Link</option><option value="classroom">Google Classroom</option><option value="teams">Microsoft Teams</option></select>
                <button type="submit" disabled={submitting} className="rounded-xl bg-[#f4a7b9] px-4 py-2 text-sm font-medium text-[#3d262f] hover:bg-[#e3829a] disabled:opacity-50">{submitting ? 'Saving...' : 'Add to thinke'}</button>
              </div>
              {courseSuggestion && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f2c6a0] bg-[#fff6ed] px-3.5 py-2.5 text-xs text-[#8a5324]">
                  <span>Did you mean <strong>{courseSuggestion}</strong> instead of <strong>{courseName.trim()}</strong>?</span>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setCourseName(courseSuggestion); setCourseSuggestion(null); setBypassTypoCheck(true); }} className="rounded-lg bg-[#fde8d2] px-2.5 py-1 font-medium text-[#6e3f18] hover:bg-[#fbd5b0]">Use {courseSuggestion}</button>
                    <button type="button" onClick={() => { setCourseSuggestion(null); setBypassTypoCheck(true); }} className="rounded-lg border border-[#f5d5dc] px-2.5 py-1 text-[#3d262f] hover:bg-[#f3ecf8]">Keep</button>
                  </div>
                </div>
              )}
              {error && <p className="text-xs text-[#c04a5e]">{error}</p>}
            </form>
          </div>
        </div>
      )}
      {icsModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#3d262f]/30 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-[#f5d5dc] bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between"><div><h2 className="text-base font-semibold text-[#3d262f]">Import ICS Feed / Paste .ics</h2><p className="text-xs text-[#856874]">Deduplicated by UID</p></div><button type="button" onClick={() => setIcsModalOpen(false)} className="text-xs text-[#856874] hover:text-[#3d262f]">Close</button></div>
            <form onSubmit={handleImportIcs} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input placeholder="Feed URL (https://.../calendar.ics)" value={icsUrl} onChange={(e) => setIcsUrl(e.target.value)} className="rounded-xl border border-[#f5d5dc] bg-[#fff5f7] px-3.5 py-2.5 text-sm text-[#3d262f] placeholder:text-[#856874] focus:border-[#e3829a] focus:outline-none" />
                <input placeholder="Calendar Feed" value={icsLabel} onChange={(e) => setIcsLabel(e.target.value)} className="rounded-xl border border-[#f5d5dc] bg-[#fff5f7] px-3.5 py-2.5 text-sm text-[#3d262f] placeholder:text-[#856874] focus:border-[#e3829a] focus:outline-none" />
              </div>
              <textarea rows={5} placeholder="Or paste raw VCALENDAR / VEVENT .ics text here..." value={icsText} onChange={(e) => setIcsText(e.target.value)} className="w-full rounded-xl border border-[#f5d5dc] bg-[#fff5f7] px-3.5 py-2.5 text-sm text-[#3d262f] placeholder:text-[#856874] focus:border-[#e3829a] focus:outline-none" />
              <div className="flex items-center justify-between"><span className="text-xs text-[#856874]">{icsStatus ?? ''}</span><button type="submit" disabled={submitting} className="rounded-xl bg-[#f4a7b9] px-4 py-2 text-sm font-medium text-[#3d262f] hover:bg-[#e3829a] disabled:opacity-50">{submitting ? 'Importing...' : 'Import ICS'}</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


