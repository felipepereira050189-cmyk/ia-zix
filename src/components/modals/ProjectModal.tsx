import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ProjectFormInput, useStudio } from '../../context/StudioContext';
import { ProductionMode, ProjectFormat, ProjectStage, VisualStyle } from '../../types/studio';

const FORMATS: ProjectFormat[] = [
  'Vídeo Longo 16:9',
  'YouTube Shorts 9:16',
  'TikTok Vertical 9:16',
  'Série Episódica 16:9',
];

const DURATIONS = [
  '45 segundos',
  '60 segundos',
  '3 minutos',
  '8 minutos',
  '10 minutos',
  '12 minutos',
  '18 minutos',
];

const VISUAL_STYLES: VisualStyle[] = [
  'Cinematográfico Realista',
  'Documentário Editorial',
  'Animação 3D Estilizada',
  'Minimalista Corporativo',
  'Dark Storytelling',
];

const STAGES: ProjectStage[] = [
  'Roteiro',
  'Imagens',
  'Vídeo',
  'Edição',
  'Finalizado',
  'Publicado',
];

const LANGUAGES = [
  'Português (BR)',
  'Inglês (US)',
  'Espanhol (LATAM)',
  'Português (PT)',
];

export const ProjectModal: React.FC = () => {
  const {
    state,
    projectModalOpen,
    editingProject,
    projectPrefill,
    closeProjectModal,
    saveProject,
    openChannelModal,
  } = useStudio();

  const [form, setForm] = useState<ProjectFormInput>({
    channelId: state.channels[0]?.id ?? '',
    title: '',
    theme: '',
    language: state.settings.defaultLanguage,
    format: 'Vídeo Longo 16:9',
    duration: '8 minutos',
    visualStyle: 'Cinematográfico Realista',
    productionMode: 'free',
    stage: 'Roteiro',
    scheduledDate: '',
  });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!projectModalOpen) return;
    setError('');
    if (editingProject) {
      setForm({
        channelId: editingProject.channelId,
        title: editingProject.title,
        theme: editingProject.theme,
        language: editingProject.language,
        format: editingProject.format,
        duration: editingProject.duration,
        visualStyle: editingProject.visualStyle,
        productionMode: editingProject.productionMode ?? 'free',
        stage: editingProject.stage,
        scheduledDate: editingProject.scheduledDate ?? '',
      });
    } else {
      setForm({
        channelId: projectPrefill?.channelId ?? state.channels[0]?.id ?? '',
        title: projectPrefill?.title ?? '',
        theme: projectPrefill?.theme ?? '',
        language: projectPrefill?.language ?? state.settings.defaultLanguage,
        format: projectPrefill?.format ?? 'Vídeo Longo 16:9',
        duration: projectPrefill?.duration ?? '8 minutos',
        visualStyle: projectPrefill?.visualStyle ?? 'Cinematográfico Realista',
        productionMode: projectPrefill?.productionMode ?? 'free',
        stage: 'Roteiro',
        scheduledDate: projectPrefill?.scheduledDate ?? '',
      });
    }
  }, [projectModalOpen, editingProject, projectPrefill, state.channels, state.settings]);

  if (!projectModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.channelId) {
      setError('Selecione ou cadastre um canal antes de criar o projeto.');
      return;
    }
    if (!form.title.trim() || !form.theme.trim()) {
      setError('Preencha o título e o tema do projeto.');
      return;
    }
    saveProject(
      {
        ...form,
        title: form.title.trim(),
        theme: form.theme.trim(),
      },
      editingProject?.id
    );
    closeProjectModal();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-[#262B37] bg-[#14161B] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#222631] px-6 py-4">
          <h2 id="project-modal-title" className="font-display text-base font-semibold text-white">
            {editingProject ? 'Editar projeto' : 'Novo projeto'}
          </h2>
          <button
            type="button"
            onClick={closeProjectModal}
            className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-[#1E222B] hover:text-white"
            aria-label="Fechar janela"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          {state.channels.length === 0 ? (
            <div className="rounded-lg border border-[#262B37] bg-[#0D0F13] p-4 text-sm text-[#D1D5DB]">
              <p className="mb-3">Você ainda não possui canais cadastrados para vincular este projeto.</p>
              <button
                type="button"
                onClick={() => {
                  closeProjectModal();
                  openChannelModal(null);
                }}
                className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
              >
                Adicionar primeiro canal
              </button>
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Canal de destino *
                </label>
                <select
                  value={form.channelId}
                  onChange={(e) => setForm((f) => ({ ...f, channelId: e.target.value }))}
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  {state.channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name} ({ch.platform})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Título do projeto *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Ex.: Como Operam os Centros Logísticos Autônomos"
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Tema / Abordagem *
                </label>
                <input
                  type="text"
                  value={form.theme}
                  onChange={(e) => setForm((f) => ({ ...f, theme: e.target.value }))}
                  placeholder="Ex.: Infraestrutura robótica e eficiência energética"
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">Idioma</label>
                  <select
                    value={form.language}
                    onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">Formato</label>
                  <select
                    value={form.format}
                    onChange={(e) => setForm((f) => ({ ...f, format: e.target.value as ProjectFormat }))}
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    {FORMATS.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">Duração</label>
                  <select
                    value={form.duration}
                    onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    {DURATIONS.map((dur) => (
                      <option key={dur} value={dur}>
                        {dur}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                    Estilo visual
                  </label>
                  <select
                    value={form.visualStyle}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, visualStyle: e.target.value as VisualStyle }))
                    }
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    {VISUAL_STYLES.map((style) => (
                      <option key={style} value={style}>
                        {style}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                    Etapa na fila
                  </label>
                  <select
                    value={form.stage}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, stage: e.target.value as ProjectStage }))
                    }
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    {STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                    Data prevista (opcional)
                  </label>
                  <input
                    type="date"
                    value={form.scheduledDate}
                    onChange={(e) => setForm((f) => ({ ...f, scheduledDate: e.target.value }))}
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Modo de produção padrão
                </label>
                <select
                  value={form.productionMode ?? 'free'}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, productionMode: e.target.value as ProductionMode }))
                  }
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="free">
                    Modo Gratuito (Padrão · R$ 0,00 — Imagens + Animação FFmpeg + TTS Gratuito)
                  </option>
                  <option value="paid-manual">
                    Provedores Pagos (Manual sob confirmação explícita de custo)
                  </option>
                </select>
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-[#222631] pt-4">
            <button
              type="button"
              onClick={closeProjectModal}
              className="rounded-lg border border-[#262B37] bg-[#181B22] px-4 py-2 text-xs font-medium text-[#D1D5DB] hover:bg-[#1F232C]"
            >
              Cancelar
            </button>
            {state.channels.length > 0 && (
              <button
                type="submit"
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
              >
                {editingProject ? 'Salvar alterações' : 'Criar projeto'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
