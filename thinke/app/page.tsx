'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Assignment, AssignmentSource } from '@/lib/types';

function formatDue(iso: string | null) {
  if (!iso) return 'No due date';
  return new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

function isOverdue(a: Assignment) {
  if (!a.due_at || a.status !== 'pending') return false;
  return new Date(a.due_at).getTime() < Date.now();
}

export default function Home() {
  const [items, setItems] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Quick-add form state
  const [title, setTitle] = useState('');
  const [courseName, setCourseName] = useState('');
  const [url, setUrl] = useState('');
  const [dueLocal, setDueLocal] = useState('');
  const [source, setSource] = useState<AssignmentSource>('manual');
  const [error, setError] = useState<string | null>(null);

  // ICS importer state
  const [icsCourse, setIcsCourse] = useState('Calendar Feed');
  const [icsUrl, setIcsUrl] = useState('');
  const [icsText, setIcsText] = useState('');
  const [icsStatus, setIcsStatus] = useState<string | null>(null);
  const [importingIcs, setImportingIcs] = useState(false);

  async function loadAssignments() {
    setLoading(true);
    try {
      const res = await fetch('/api/assignments');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load');
      setItems(data.assignments ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load items');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAssignments();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          course_name: courseName || null,
          url: url || null,
          due_at: dueLocal ? new Date(dueLocal).toISOString() : null,
          source,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');

      setItems((prev) => [data.assignment, ...prev]);
      setTitle('');
      setCourseName('');
      setUrl('');
      setDueLocal('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save item');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleIcsImport(e: React.FormEvent) {
    e.preventDefault();
    setImportingIcs(true);
    setIcsStatus(null);

    try {
      const res = await fetch('/api/ingest/ics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          feedUrl: icsUrl || undefined,
          icsText: icsText || undefined,
          courseName: icsCourse || 'Calendar Feed',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ICS import failed');

      setIcsStatus(`Imported ${data.imported} event(s) from ICS.`);
      setIcsText('');
      await loadAssignments();
    } catch (err) {
      setIcsStatus(err instanceof Error ? err.message : 'ICS import failed');
    } finally {
      setImportingIcs(false);
    }
  }

  async function toggleStatus(item: Assignment) {
    const nextStatus = item.status === 'pending' ? 'submitted' : 'pending';
    const res = await fetch('/api/assignments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, status: nextStatus }),
    });
    if (res.ok) {
      const data = await res.json();
      setItems((prev) =>
        prev.map((a) => (a.id === item.id ? data.assignment : a))
      );
    }
  }

  const pending = useMemo(
    () => items.filter((a) => a.status === 'pending'),
    [items]
  );
  const overdueCount = useMemo(
    () => pending.filter(isOverdue).length,
    [pending]
  );
  const submitted = useMemo(
    () => items.filter((a) => a.status === 'submitted'),
    [items]
  );

  return (
    <main className="min-h-screen bg-[#0d0a1a] text-slate-100 px-6 py-10">
      <div className="mx-auto max-w-4xl space-y-8">
        {/* Header */}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              thinke
            </h1>
            <p className="text-sm text-slate-400">
              One queue for Classroom, Teams, and every stray deadline link.
            </p>
          </div>
          <div className="flex gap-3 text-xs">
            <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-violet-200">
              {pending.length} pending
            </span>
            <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-rose-200">
              {overdueCount} overdue
            </span>
          </div>
        </header>

        {/* Quick-Add Form */}
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-md space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-violet-200">
              Quick-Add Pending Work
            </h2>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as AssignmentSource)}
              className="rounded-lg border border-white/10 bg-[#161229] px-2.5 py-1 text-xs text-slate-200"
            >
              <option value="manual">Manual / Link</option>
              <option value="classroom">Google Classroom</option>
              <option value="teams">Microsoft Teams</option>
              <option value="ics">ICS Feed</option>
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              placeholder="Activity title (e.g., Lab 4 Reflection)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161229] px-3.5 py-2.5 text-sm placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
            <input
              placeholder="Course / Subject (optional)"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161229] px-3.5 py-2.5 text-sm placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
            <input
              type="url"
              placeholder="Link (Forms, Drive, Teams, Classroom)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161229] px-3.5 py-2.5 text-sm placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
            <input
              type="datetime-local"
              value={dueLocal}
              onChange={(e) => setDueLocal(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161229] px-3.5 py-2.5 text-sm text-slate-200 focus:border-violet-400 focus:outline-none"
            />
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-violet-500 disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Add to thinke'}
          </button>
        </form>

        {/* ICS Importer Form */}
        <form
          onSubmit={handleIcsImport}
          className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-md space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-violet-200">
              Import ICS Feed / Paste .ics
            </h2>
            <span className="text-xs text-slate-400">Deduplicated by UID</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Feed URL (https://.../calendar.ics)"
              value={icsUrl}
              onChange={(e) => setIcsUrl(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161229] px-3.5 py-2 text-sm placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
            <input
              placeholder="Course / Label (e.g., Outlook / Teams)"
              value={icsCourse}
              onChange={(e) => setIcsCourse(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161229] px-3.5 py-2 text-sm placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
          </div>

          <textarea
            rows={3}
            placeholder="Or paste raw VCALENDAR / VEVENT .ics text here..."
            value={icsText}
            onChange={(e) => setIcsText(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#161229] px-3.5 py-2 text-xs font-mono placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
          />

          {icsStatus && <p className="text-xs text-violet-200">{icsStatus}</p>}

          <button
            type="submit"
            disabled={importingIcs}
            className="rounded-xl border border-violet-400/40 bg-violet-500/20 px-4 py-2 text-sm font-medium text-violet-100 transition hover:bg-violet-500/30 disabled:opacity-50"
          >
            {importingIcs ? 'Importing...' : 'Import ICS'}
          </button>
        </form>

        {/* Pending List */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            Pending Queue
          </h2>

          {loading ? (
            <p className="text-sm text-slate-500">Loading assignments...</p>
          ) : pending.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-400">
              All clear. Add a deadline link above to test your queue.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pending.map((item) => {
                const overdue = isOverdue(item);
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 transition ${
                      overdue
                        ? 'border-rose-500/40 bg-rose-500/5'
                        : 'border-white/10 bg-white/[0.03] hover:border-violet-400/40'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-white">
                          {item.title}
                        </span>
                        <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-slate-300">
                          {item.source}
                        </span>
                        {overdue && (
                          <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-medium text-rose-300">
                            Overdue
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {item.course_name ? `${item.course_name} · ` : ''}
                        Due: {formatDue(item.due_at)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-violet-300 hover:bg-white/5"
                        >
                          Open Link
                        </a>
                      )}
                      <button
                        onClick={() => toggleStatus(item)}
                        className="rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-600/30"
                      >
                        Mark Done
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Submitted List */}
        {submitted.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Submitted ({submitted.length})
            </h2>
            {submitted.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3 opacity-60"
              >
                <span className="text-sm line-through text-slate-300">
                  {item.title}
                </span>
                <button
                  onClick={() => toggleStatus(item)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Reopen
                </button>
              </div>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}