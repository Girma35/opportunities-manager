import React, { useMemo, useState } from 'react';
import { FileText, Plus, Search, Trash2 } from 'lucide-react';
import type { NoteEntityType, NoteItem, WorkspaceData } from '../types.ts';
import { formatDateShort } from '../lib/dateUtils.ts';

interface NotesViewProps {
  data: WorkspaceData;
  onCreateNote: (payload: Partial<NoteItem>) => Promise<void>;
  onUpdateNote: (id: string, patch: Partial<NoteItem>) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
}

const ENTITY_TYPES: NoteEntityType[] = [
  'General Research',
  'Opportunity',
  'Application',
  'Company',
  'Competition',
  'AI Training',
];

// Safe Markdown line-by-line renderer without raw HTML injection
function renderMarkdownSafe(content: string): React.ReactNode {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
      {lines.map((line, i) => {
        if (line.startsWith('### ')) {
          return (
            <h4 key={i} className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 pt-2">
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={i} className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 pt-2">
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith('# ')) {
          return (
            <h2 key={i} className="font-display font-bold text-lg text-slate-900 dark:text-slate-100 pt-2">
              {line.slice(2)}
            </h2>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={i} className="flex gap-2 pl-2">
              <span className="text-slate-400">•</span>
              <span>{line.slice(2)}</span>
            </div>
          );
        }
        if (!line.trim()) {
          return <div key={i} className="h-1" />;
        }
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
}

export const NotesView: React.FC<NotesViewProps> = ({ data, onCreateNote, onUpdateNote, onDeleteNote }) => {
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(data.notes[0]?.id ?? null);
  const [previewMode, setPreviewMode] = useState(false);

  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [entityType, setEntityType] = useState<NoteEntityType>('General Research');
  const [relatedLabel, setRelatedLabel] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [content, setContent] = useState('');

  const filteredNotes = useMemo(() => {
    return data.notes.filter((n) => {
      if (entityFilter !== 'ALL' && n.entityType !== entityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.relatedLabel.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [data.notes, entityFilter, search]);

  const activeNote = data.notes.find((n) => n.id === selectedId) ?? filteredNotes[0] ?? null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateNote({
      title: title.trim(),
      entityType,
      relatedLabel: relatedLabel.trim(),
      tags: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      content,
    });
    setShowNew(false);
    setTitle('');
    setRelatedLabel('');
    setTagsText('');
    setContent('');
  };

  const inputClass =
    'w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, tags, or topics..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="ALL">All Types</option>
            {ENTITY_TYPES.map((et) => (
              <option key={et} value={et}>
                {et}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>{showNew ? 'Close' : 'New Note'}</span>
        </button>
      </div>

      {showNew && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">Note Title *</label>
              <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Linked Type</label>
              <select value={entityType} onChange={(e) => setEntityType(e.target.value as NoteEntityType)} className={inputClass}>
                {ENTITY_TYPES.map((et) => (
                  <option key={et} value={et}>
                    {et}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Related Record / Company</label>
              <input
                type="text"
                value={relatedLabel}
                onChange={(e) => setRelatedLabel(e.target.value)}
                placeholder="e.g., Anthropic, Kaggle Tabular..."
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Tags (comma-separated)</label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="rlhf, evaluation, interview-prep"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Content (Markdown headings & lists supported)</label>
            <textarea rows={5} value={content} onChange={(e) => setContent(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNew(false)} className="px-3.5 py-2 rounded border border-slate-200 dark:border-slate-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-blue-600 text-white font-semibold">
              Save Note
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
          {filteredNotes.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No notes found. Capture research, company intel, or competition ideas.
            </div>
          ) : (
            filteredNotes.map((note) => (
              <button
                key={note.id}
                type="button"
                onClick={() => setSelectedId(note.id)}
                className={`w-full text-left p-4 transition-colors ${
                  activeNote?.id === note.id
                    ? 'bg-blue-50/70 dark:bg-blue-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="text-[11px] text-slate-500">
                  {note.entityType}
                  {note.relatedLabel ? ` · ${note.relatedLabel}` : ''}
                </div>
                <div className="font-medium text-sm text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                  {note.title}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                  <span className="truncate">{note.tags.join(', ') || 'No tags'}</span>
                  <span>{formatDateShort(note.updatedAt)}</span>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Right Editor / Preview */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6">
          {!activeNote ? (
            <div className="py-20 text-center text-xs text-slate-400 space-y-2">
              <FileText className="w-6 h-6 mx-auto" />
              <div>Select a note or create one to start documenting research.</div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <div className="text-xs text-slate-500">
                    {activeNote.entityType}
                    {activeNote.relatedLabel ? ` · ${activeNote.relatedLabel}` : ''} · Updated{' '}
                    <span className="font-mono">{formatDateShort(activeNote.updatedAt)}</span>
                  </div>
                  <h2 className="font-display font-semibold text-lg mt-0.5">{activeNote.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewMode((v) => !v)}
                    className="px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {previewMode ? 'Edit Markdown' : 'Preview'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(activeNote.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                    aria-label="Delete note"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {previewMode ? (
                <div className="min-h-[320px]">{renderMarkdownSafe(activeNote.content)}</div>
              ) : (
                <textarea
                  key={activeNote.id}
                  rows={14}
                  defaultValue={activeNote.content}
                  onBlur={(e) => {
                    if (e.target.value !== activeNote.content) {
                      onUpdateNote(activeNote.id, { content: e.target.value });
                    }
                  }}
                  placeholder="Write markdown notes (changes auto-save when leaving field)..."
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono leading-relaxed"
                />
              )}

              {activeNote.tags.length > 0 && (
                <div className="text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                  Tags: {activeNote.tags.join(' · ')}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
