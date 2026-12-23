'use client';
import { useEffect, useState } from 'react';
import { getNoteImageUrl, saveNoteImages } from '@/lib/noteImages';
export type NoteEntry = { id: string; title: string; course: string; body: string; updatedAt: string; imageIds?: string[] };
type Props = { courses: string[]; notes: Record<string, string>; entries?: NoteEntry[]; onChangeNote: (key: string, value: string) => void; onSaveEntry?: (entry: Omit<NoteEntry, 'id' | 'updatedAt'>) => void; onDeleteEntry?: (id: string) => void; deletedFolders?: string[]; onDeleteFolder?: (folder: string) => void; };
export default function DashboardNotes({ courses, notes, onChangeNote, entries = [], onSaveEntry, onDeleteEntry, deletedFolders = [], onDeleteFolder }: Props) {
  const [openModal, setOpenModal] = useState(false);
  const [activeNote, setActiveNote] = useState<NoteEntry | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState(() => (courses[0] || 'GENERAL').trim().toUpperCase() || 'GENERAL');
  const [customCourse, setCustomCourse] = useState(false);
  const [body, setBody] = useState('');
  const [pickedFiles, setPickedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [modalUrls, setModalUrls] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  useEffect(() => { const urls = pickedFiles.map((f) => URL.createObjectURL(f)); setPreviews(urls); return () => urls.forEach((u) => URL.revokeObjectURL(u)); }, [pickedFiles]);
  useEffect(() => { let active = true; (async () => { if (!activeNote?.imageIds?.length) { setModalUrls([]); return; } const list = (await Promise.all(activeNote.imageIds.map((id) => getNoteImageUrl(id)))).filter((x): x is string => Boolean(x)); if (active) setModalUrls(list); })(); return () => { active = false; }; }, [activeNote]);
  const delSet = new Set(deletedFolders.map((c) => c.trim().toUpperCase()));
  const folderList = Array.from(new Set(['GENERAL', ...courses.map((c) => c.trim().toUpperCase()).filter(Boolean), ...entries.map((e) => e.course.trim().toUpperCase()).filter(Boolean)])).filter((f) => !delSet.has(f));
  useEffect(() => { if (!customCourse && folderList.length && !folderList.includes(course)) { setCourse(folderList[0]); } }, [customCourse, course, folderList]);
  const submitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCourse = (customCourse ? course : course || 'GENERAL').trim().toUpperCase() || 'GENERAL';
    if (!title.trim() && !body.trim() && !pickedFiles.length) return;
    setSaving(true);
    const noteId = String(Date.now());
    let imageIds: string[] = [];
    if (pickedFiles.length) {
      try {
        imageIds = await saveNoteImages(noteId, pickedFiles);
      } catch (err) {
        console.warn('Photo save failed, saving note without images:', err);
      }
    }
    if (onSaveEntry) {
      onSaveEntry({ title: title.trim() || (imageIds.length ? 'Board Photo Note' : 'Untitled Note'), course: targetCourse, body, imageIds });
    } else {
      const prev = notes[targetCourse] ?? '';
      onChangeNote(targetCourse, prev ? `${prev}\n\n# ${title.trim() || 'Note'}\n${body}` : `# ${title.trim() || 'Note'}\n${body}`);
    }
    setTitle(''); setBody(''); setPickedFiles([]); setSaving(false); setCustomCourse(false); setOpenModal(false);
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-rose-100/80 bg-white px-5 py-4 shadow-sm">
        <div>
          <h2 className="text-base font-semibold text-slate-800">Notes Folders</h2>
          <p className="text-xs text-slate-400">{entries.length} saved notes · {folderList.length} folders</p>
        </div>
        <button type="button" onClick={() => { setCustomCourse(false); setCourse(folderList[0] || 'GENERAL'); setOpenModal(true); }} className="rounded-full bg-[#f48fb1] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-400">+ New Note</button>
      </div>
      {folderList.map((folder) => {
        const list = entries.filter((n) => n.course.toUpperCase() === folder);
        const legacy = folder === 'GENERAL' ? notes['__GENERAL__'] : notes[folder];
        const isMin = !!collapsed[folder];
        return (
          <section key={folder} className="overflow-hidden rounded-3xl border border-rose-100/80 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">{folder}</h3>
                <p className="text-xs text-slate-400">{list.length} {list.length === 1 ? 'note' : 'notes'}{legacy ? ' · quick draft' : ''}</p>
              </div>
              <div className="flex items-center gap-2"><button type="button" onClick={() => setCollapsed((p) => ({ ...p, [folder]: !p[folder] }))} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50/60">{isMin ? 'Maximize' : 'Minimize'}</button>{onDeleteFolder && <button type="button" onClick={() => onDeleteFolder(folder)} className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50">Delete</button>}</div>
            </div>
            {!isMin && (
              <div className="divide-y divide-slate-100">
                {list.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{item.title}</p>
                      <p className="line-clamp-1 text-xs text-slate-400">{item.body || (item.imageIds?.length ? `${item.imageIds.length} photo(s) attached` : 'Empty note')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setActiveNote(item)} className="rounded-lg border border-rose-200 bg-rose-50/50 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-100/70">Maximize</button>
                      {onDeleteEntry && <button type="button" onClick={() => onDeleteEntry(item.id)} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-500 hover:text-rose-600">Delete</button>}
                    </div>
                  </div>
                ))}
                {list.length === 0 && (
                  <div className="px-5 py-3">
                    <textarea rows={2} value={legacy ?? ''} onChange={(e) => onChangeNote(folder === 'GENERAL' ? '__GENERAL__' : folder, e.target.value)} placeholder={`Quick note for ${folder}...`} className="w-full resize-y rounded-xl border border-slate-200/80 bg-rose-50/20 px-3 py-2 text-xs text-slate-700 outline-none focus:border-rose-300 focus:bg-white" />
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
      {openModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4">
          <form onSubmit={submitNew} className="w-full max-w-lg space-y-3 rounded-3xl border border-rose-100 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-800">New Note</h3>
            <input required placeholder="Note title (e.g. Lecture 4 - Eigenvalues)" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-rose-300" />
            <select value={customCourse ? '__CUSTOM__' : course} onChange={(e) => { if (e.target.value === '__CUSTOM__') { setCustomCourse(true); setCourse(''); } else { setCustomCourse(false); setCourse(e.target.value.trim().toUpperCase()); } }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-rose-300">
              {folderList.map((code) => (<option key={code} value={code}>{code}</option>))}
              <option value="__CUSTOM__">+ Add new folder...</option>
            </select>
            {customCourse && <input required placeholder="Folder name (e.g. INTE-201)" value={course} onChange={(e) => setCourse(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-rose-300" />}
            <textarea rows={4} placeholder="Optional notes, formulas, or blackboard reference..." value={body} onChange={(e) => setBody(e.target.value)} className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-rose-300" />
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100/70">Take Photo<input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setPickedFiles((p) => [...p, f]); e.currentTarget.value = ''; }} /></label>
              <label className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Upload Image<input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { const list = Array.from(e.target.files || []); if (list.length) setPickedFiles((p) => [...p, ...list]); e.currentTarget.value = ''; }} /></label>
            </div>
            {previews.length > 0 && (<div className="grid grid-cols-3 gap-2">{previews.map((src, idx) => (<img key={src} src={src} alt={`Preview ${idx + 1}`} className="h-24 w-full rounded-xl border border-rose-100 object-cover" />))}</div>)}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setOpenModal(false)} className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600">Cancel</button>
              <button type="submit" className="rounded-full bg-[#f48fb1] px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400">{saving ? 'Saving...' : 'Save to Folder'}</button>
            </div>
          </form>
        </div>
      )}
      {activeNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-3xl border border-rose-100 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600">{activeNote.course}</span>
                <h3 className="mt-1.5 text-lg font-semibold text-slate-800">{activeNote.title}</h3>
              </div>
              <button type="button" onClick={() => setActiveNote(null)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600">Minimize</button>
            </div>
            <div className="mt-4 flex-1 space-y-4 overflow-y-auto rounded-2xl bg-rose-50/25 p-4 text-sm leading-relaxed text-slate-700">{modalUrls.length > 0 && (<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{modalUrls.map((src, idx) => (<img key={src} src={src} alt={`${activeNote.title} photo ${idx + 1}`} className="max-h-[55vh] w-full rounded-2xl border border-rose-100 bg-white object-contain" />))}</div>)}{activeNote.body && <p className="whitespace-pre-wrap">{activeNote.body}</p>}</div>
          </div>
        </div>
      )}
    </div>
  );
}
