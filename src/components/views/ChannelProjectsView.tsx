import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Edit3,
  FolderOpen,
  Globe,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { ProjectStage } from '../../types/studio';

const STAGE_ORDER: ProjectStage[] = [
  'Roteiro',
  'Imagens',
  'Vídeo',
  'Edição',
  'Finalizado',
  'Publicado',
];

export const ChannelProjectsView: React.FC<{ channelId: string }> = ({ channelId }) => {
  const {
    state,
    closeChannelProjects,
    openProjectDetail,
    openProjectModal,
    openChannelModal,
    updateProjectStage,
    deleteProject,
  } = useStudio();

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'Todas' | ProjectStage>('Todas');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const channel = state.channels.find((c) => c.id === channelId) ?? null;
  const channelProjects = state.projects.filter((p) => p.channelId === channelId);

  const filteredProjects = channelProjects.filter((project) => {
    const matchesStage = stageFilter === 'Todas' || project.stage === stageFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      project.title.toLowerCase().includes(term) ||
      project.theme.toLowerCase().includes(term) ||
      project.format.toLowerCase().includes(term);
    return matchesStage && matchesSearch;
  });

  if (!channel) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={closeChannelProjects}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#9CA3AF] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Voltar para Meus canais</span>
        </button>

        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-10 text-center">
          <p className="text-sm text-[#E5E7EB]">Canal não encontrado.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Barra de retorno e ações */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={closeChannelProjects}
          className="inline-flex items-center gap-2 rounded-lg border border-[#262B37] bg-[#14161B] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] hover:border-[#343B4C] hover:text-white whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Voltar para Meus canais</span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => openChannelModal(channel)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#14161B] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] hover:bg-[#1A1D25] whitespace-nowrap"
          >
            <Edit3 className="h-3.5 w-3.5 text-[#9CA3AF]" />
            <span>Editar canal</span>
          </button>

          <button
            type="button"
            onClick={() =>
              openProjectModal(null, {
                channelId: channel.id,
                language: channel.language,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Novo projeto</span>
          </button>
        </div>
      </div>

      {/* Cabeçalho do Canal */}
      <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
              <span className="font-medium text-[#60A5FA]">{channel.platform}</span>
              <span aria-hidden="true">·</span>
              <span>{channel.niche}</span>
              <span aria-hidden="true">·</span>
              <span>{channel.frequency}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Globe className="h-3.5 w-3.5 text-[#6B7280]" />
                {channel.language} / {channel.country}
              </span>
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">
              Projetos de {channel.name}
            </h2>
            {channel.description && (
              <p className="mt-1.5 text-sm text-[#9CA3AF]">{channel.description}</p>
            )}
          </div>

          <div className="text-right">
            <span className="block text-xs text-[#6B7280]">Total neste canal</span>
            <span className="mt-1 block font-mono text-2xl font-semibold text-white tabular-nums">
              {channelProjects.length}
            </span>
          </div>
        </div>
      </section>

      {/* Filtros e Busca */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#222631] bg-[#14161B] p-4">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar projeto por título, tema ou formato..."
            className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] py-2 pl-9 pr-3 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#222631] bg-[#0D0F13] p-1">
          {(['Todas', ...STAGE_ORDER] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStageFilter(st)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                stageFilter === st
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Projetos do Canal */}
      {filteredProjects.length === 0 ? (
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-10 text-center">
          <FolderOpen className="mx-auto h-8 w-8 text-[#4B5563]" />
          <p className="mt-3 text-sm font-medium text-[#E5E7EB]">
            {channelProjects.length === 0
              ? 'Este canal ainda não possui projetos cadastrados'
              : 'Nenhum projeto encontrado para este filtro'}
          </p>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Crie um novo projeto vinculado a {channel.name} para iniciar a produção.
          </p>
          <button
            type="button"
            onClick={() =>
              openProjectModal(null, {
                channelId: channel.id,
                language: channel.language,
              })
            }
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Novo projeto neste canal</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#222631] rounded-xl border border-[#222631] bg-[#14161B]">
          {filteredProjects.map((project) => (
            <div
              key={project.id}
              className="flex flex-col justify-between gap-4 p-6 lg:flex-row lg:items-center"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                  <span className="font-medium text-[#60A5FA]">{project.format}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#D1D5DB]">
                    {project.duration}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{project.visualStyle}</span>
                  <span aria-hidden="true">·</span>
                  <span>{project.language}</span>
                  {project.isDemo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Exemplo</span>
                    </>
                  )}
                </div>

                <h3 className="font-display text-base font-semibold text-white">
                  <button
                    type="button"
                    onClick={() => openProjectDetail(project.id, channel.id)}
                    className="text-left hover:text-[#60A5FA] transition-colors"
                  >
                    {project.title}
                  </button>
                </h3>

                <p className="text-sm text-[#9CA3AF]">{project.theme}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <select
                  value={project.stage}
                  onChange={(e) =>
                    updateProjectStage(project.id, e.target.value as ProjectStage)
                  }
                  aria-label={`Etapa de ${project.title}`}
                  className="rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs font-medium text-[#E5E7EB] focus:border-[#3B82F6] focus:outline-none"
                >
                  {STAGE_ORDER.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => openProjectDetail(project.id, channel.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
                >
                  <span>Abrir projeto</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => openProjectModal(project)}
                  className="rounded-lg border border-[#262B37] bg-[#181B22] p-2 text-[#9CA3AF] hover:border-[#343B4C] hover:text-white"
                  title="Editar projeto"
                  aria-label={`Editar ${project.title}`}
                >
                  <Edit3 className="h-4 w-4" />
                </button>

                {confirmDeleteId === project.id ? (
                  <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        deleteProject(project.id);
                        setConfirmDeleteId(null);
                      }}
                      className="font-semibold text-red-400 hover:text-red-300"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-[#D1D5DB] hover:text-white"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(project.id)}
                    className="rounded-lg border border-[#262B37] bg-[#181B22] p-2 text-[#9CA3AF] hover:border-red-500/40 hover:text-red-400"
                    title="Excluir projeto"
                    aria-label={`Excluir ${project.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
