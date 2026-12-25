import React, { useState } from 'react';
import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import type {
  BookProject,
  SeriesContextPayload,
  SystemPromptPreset,
} from '../types/studio';

interface PromptLibraryViewProps {
  prompts: SystemPromptPreset[];
  activePromptId: string;
  activeBook: BookProject;
  seriesContext?: SeriesContextPayload | null;
  onSelectActivePrompt: (promptId: string) => void;
  onAddPrompt: () => string;
  onDuplicatePrompt: (prompt: SystemPromptPreset) => string;
  onUpdatePrompt: (id: string, patch: Partial<SystemPromptPreset>) => void;
  onDeletePrompt: (id: string) => void;
}

export const PromptLibraryView: React.FC<PromptLibraryViewProps> = ({
  prompts,
  activePromptId,
  activeBook,
  seriesContext,
  onSelectActivePrompt,
  onAddPrompt,
  onDuplicatePrompt,
  onUpdatePrompt,
  onDeletePrompt,
}) => {
  const [editingId, setEditingId] = useState<string>(
    activePromptId || prompts[0]?.id || ''
  );

  const selectedPrompt =
    prompts.find((p) => p.id === editingId) || prompts[0] || null;

  const activeChars = activeBook.characters.filter((c) => c.includeInContext);
  const activeChapter = activeBook.chapters.find(
    (c) => c.id === activeBook.activeChapterId
  );

  return (
    <div className="flex-1 min-w-0 h-full flex bg-[#FAFAFA] dark:bg-[#0E0E10] overflow-hidden">
      {/* Left Preset List */}
      <div className="w-[300px] shrink-0 h-full flex flex-col border-r border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215]">
        <div className="p-5 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
              System Prompts
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Voice & editorial personas
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const id = onAddPrompt();
              setEditingId(id);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
          {prompts.map((preset) => {
            const isEditing = selectedPrompt?.id === preset.id;
            const isActiveForBook = activePromptId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setEditingId(preset.id)}
                className={`w-full text-left px-5 py-3.5 transition-colors ${
                  isEditing
                    ? 'bg-zinc-100/90 dark:bg-zinc-800/70'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/35'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {preset.name || 'Untitled Prompt'}
                  </span>
                  {isActiveForBook && (
                    <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 shrink-0">
                      Active
                    </span>
                  )}
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                  {preset.category || 'Custom'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Prompt Editor + Live Story Context Inspector */}
      <div className="flex-1 min-w-0 h-full overflow-y-auto">
        {selectedPrompt && (
          <div className="max-w-3xl mx-auto px-8 sm:px-12 py-10 space-y-8">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
              <div className="flex-1 min-w-[240px]">
                <input
                  type="text"
                  value={selectedPrompt.name}
                  onChange={(e) =>
                    onUpdatePrompt(selectedPrompt.id, { name: e.target.value })
                  }
                  placeholder="Prompt Name"
                  className="w-full bg-transparent font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100 focus:outline-none"
                />
                <div className="mt-2 flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                  <input
                    type="text"
                    value={selectedPrompt.category}
                    onChange={(e) =>
                      onUpdatePrompt(selectedPrompt.id, {
                        category: e.target.value,
                      })
                    }
                    placeholder="Category (e.g. Drafting, Revision)"
                    className="bg-transparent border-b border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 text-zinc-700 dark:text-zinc-300 focus:outline-none py-0.5"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectActivePrompt(selectedPrompt.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    activePromptId === selectedPrompt.id
                      ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300 border border-blue-600/30'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {activePromptId === selectedPrompt.id && (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {activePromptId === selectedPrompt.id
                      ? 'Active for Manuscript'
                      : 'Set as Active'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const id = onDuplicatePrompt(selectedPrompt);
                    setEditingId(id);
                  }}
                  title="Duplicate prompt"
                  className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Copy className="w-4 h-4" />
                </button>

                {prompts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeletePrompt(selectedPrompt.id)}
                    title="Delete prompt"
                    className="p-2 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Description
              </label>
              <input
                type="text"
                value={selectedPrompt.description}
                onChange={(e) =>
                  onUpdatePrompt(selectedPrompt.id, {
                    description: e.target.value,
                  })
                }
                placeholder="When should you use this editorial persona?"
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                System Instruction
              </label>
              <textarea
                rows={9}
                value={selectedPrompt.content}
                onChange={(e) =>
                  onUpdatePrompt(selectedPrompt.id, { content: e.target.value })
                }
                placeholder="Write the exact system prompt sent to Gemini, Local LLM, OpenAI, or Grok..."
                className="w-full px-4 py-3 text-sm font-mono leading-relaxed rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
              />
            </div>

            {/* Live Automatic Story Bible Context Preview */}
            <div className="pt-6 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
              <div>
                <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                  Compiled Manuscript Context
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Automatically appended to your system prompt whenever you chat,
                  draft alternative scenes, or generate plot twists.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80 text-xs text-zinc-600 dark:text-zinc-400 space-y-2">
                <div className="flex items-center justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/80">
                  <span>Active Manuscript</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-200">
                    {activeBook.metadata.title}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/80">
                  <span>Active Chapter</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-200">
                    {activeChapter?.title || 'None'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/80">
                  <span>Included Character Bibles</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-200 tabular-nums">
                    {activeChars.length > 0
                      ? activeChars.map((c) => c.name).join(', ')
                      : 'None enabled'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span>Story Outline Beats</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-200 tabular-nums">
                    {activeBook.outline.length} beats
                  </span>
                </div>
                {seriesContext && (
                  <div className="flex items-center justify-between py-1 border-t border-zinc-100 dark:border-zinc-800/80">
                    <span>Series Continuity</span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-200 tabular-nums">
                      {seriesContext.series.title} ·{' '}
                      {
                        seriesContext.series.continuityLedger.filter(
                          (e) => e.includeInContext
                        ).length
                      }{' '}
                      notes · {seriesContext.priorBooks.length} prior vol
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
