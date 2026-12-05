import React, { useEffect, useState } from 'react';
import { Check, FileText, Plus } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { NarrationStudioPanel } from '../studio/NarrationStudioPanel';

const SCRIPT_TEMPLATES = [
  {
    id: 'doc',
    label: 'Estrutura Documentário (YouTube)',
    hook: 'Nos primeiros 15 segundos, apresente o contraste visual e a pergunta central que guia o episódio.',
    body: 'Bloco 1: Contexto histórico ou técnico.\nBloco 2: Mecanismo principal e dados concretos.\nBloco 3: Implicações práticas e conclusão editorial.',
    cta: 'Convite direto para comentar o próximo tema da série.',
  },
  {
    id: 'short',
    label: 'Roteiro Curto Dinâmico (TikTok / Shorts)',
    hook: 'Afirmação direta de 1 frase nos primeiros 2 segundos sem introdução genérica.',
    body: 'Desenvolvimento em 3 pontos objetivos de 12 segundos cada, com transição visual clara entre cortes.',
    cta: 'Salve o vídeo para consultar depois.',
  },
];

export const ScriptsView: React.FC = () => {
  const {
    state,
    selectedProjectId,
    setSelectedProjectId,
    updateProjectScript,
    openProjectModal,
  } = useStudio();

  const currentProject =
    state.projects.find((p) => p.id === selectedProjectId) ?? state.projects[0] ?? null;

  const [hook, setHook] = useState('');
  const [body, setBody] = useState('');
  const [cta, setCta] = useState('');
  const [voiceNotes, setVoiceNotes] = useState('');
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    if (!currentProject) return;
    setHook(currentProject.script.hook);
    setBody(currentProject.script.body);
    setCta(currentProject.script.cta);
    setVoiceNotes(currentProject.script.voiceNotes);
    setSavedFeedback(false);
  }, [currentProject?.id]);

  const totalWords = `${hook} ${body} ${cta}`
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const estimatedSeconds = Math.max(5, Math.round((totalWords / 135) * 60));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProject) return;
    updateProjectScript(currentProject.id, {
      hook,
      body,
      cta,
      voiceNotes,
      updatedAt: new Date().toISOString(),
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2500);
  };

  const applyTemplate = (tplId: string) => {
    const tpl = SCRIPT_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setHook(tpl.hook);
    setBody(tpl.body);
    setCta(tpl.cta);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Criar roteiro</h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Escreva gancho, desenvolvimento, CTA e notas de narração vinculados ao projeto
          </p>
        </div>

        <button
          type="button"
          onClick={() => openProjectModal(null)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#14161B] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] hover:bg-[#1B1E26]"
        >
          <Plus className="h-3.5 w-3.5 text-[#3B82F6]" />
          <span>Novo projeto</span>
        </button>
      </div>

      {!currentProject ? (
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-10 text-center">
          <FileText className="mx-auto h-8 w-8 text-[#4B5563]" />
          <p className="mt-3 text-sm text-[#E5E7EB]">Crie um projeto para começar a escrever o roteiro.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <form
            onSubmit={handleSave}
            className="xl:col-span-8 space-y-5 rounded-xl border border-[#222631] bg-[#14161B] p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#222631] pb-4">
              <div className="min-w-[240px] flex-1">
                <label className="mb-1.5 block text-xs font-medium text-[#9CA3AF]">
                  Projeto selecionado
                </label>
                <select
                  value={currentProject.id}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  {state.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.format})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-6 text-xs">
                <div>
                  <span className="block text-[#6B7280]">Palavras</span>
                  <span className="font-mono text-sm font-semibold text-white tabular-nums">
                    {totalWords}
                  </span>
                </div>
                <div>
                  <span className="block text-[#6B7280]">Leitura estimada</span>
                  <span className="font-mono text-sm font-semibold text-white tabular-nums">
                    {estimatedSeconds >= 60
                      ? `${Math.floor(estimatedSeconds / 60)}m ${estimatedSeconds % 60}s`
                      : `${estimatedSeconds}s`}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Gancho inicial (Hook — primeiros 3 a 10 segundos)
              </label>
              <textarea
                rows={2}
                value={hook}
                onChange={(e) => setHook(e.target.value)}
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3.5 py-2.5 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Corpo do roteiro
              </label>
              <textarea
                rows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Chamada para ação (CTA)
                </label>
                <textarea
                  rows={3}
                  value={cta}
                  onChange={(e) => setCta(e.target.value)}
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Notas de locução e ritmo
                </label>
                <textarea
                  rows={3}
                  value={voiceNotes}
                  onChange={(e) => setVoiceNotes(e.target.value)}
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[#222631] pt-4">
              <span className="text-xs text-[#6B7280]">
                {savedFeedback ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <Check className="h-3.5 w-3.5" />
                    Roteiro salvo localmente
                  </span>
                ) : (
                  'Alterações salvas localmente por projeto'
                )}
              </span>

              <button
                type="submit"
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
              >
                Salvar roteiro
              </button>
            </div>
          </form>

          <aside className="xl:col-span-4 space-y-4">
            <div className="rounded-xl border border-[#222631] bg-[#14161B] p-6">
              <h3 className="font-display text-sm font-semibold text-white">
                Briefing do projeto
              </h3>
              <dl className="mt-4 space-y-3 text-xs">
                <div>
                  <dt className="text-[#6B7280]">Tema</dt>
                  <dd className="mt-0.5 text-[#E5E7EB]">{currentProject.theme}</dd>
                </div>
                <div>
                  <dt className="text-[#6B7280]">Formato e duração alvo</dt>
                  <dd className="mt-0.5 text-[#E5E7EB]">
                    {currentProject.format} · {currentProject.duration}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6B7280]">Estilo visual</dt>
                  <dd className="mt-0.5 text-[#E5E7EB]">{currentProject.visualStyle}</dd>
                </div>
                <div>
                  <dt className="text-[#6B7280]">Idioma</dt>
                  <dd className="mt-0.5 text-[#E5E7EB]">{currentProject.language}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-[#222631] bg-[#14161B] p-6">
              <h3 className="font-display text-sm font-semibold text-white">
                Modelos de estrutura
              </h3>
              <p className="mt-1 text-xs text-[#9CA3AF]">
                Aplique um esqueleto inicial no editor ao lado.
              </p>
              <div className="mt-4 space-y-2.5">
                {SCRIPT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl.id)}
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3.5 py-2.5 text-left text-xs font-medium text-[#E5E7EB] hover:border-[#3B82F6]/60 hover:text-white"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {currentProject && (
        <NarrationStudioPanel
          project={currentProject}
          overrideScriptText={[hook, body, cta].filter((p) => p.trim().length > 0).join('\n\n')}
          stepTitle="Gerar narração deste roteiro em voz natural (.WAV)"
        />
      )}
    </div>
  );
};
