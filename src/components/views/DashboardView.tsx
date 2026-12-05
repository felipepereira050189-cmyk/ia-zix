import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clapperboard,
  Edit3,
  FileText,
  Layers,
  Plus,
  Trash2,
  Tv,
  Wallet,
} from 'lucide-react';
import { DEMO_WEEKLY_PRODUCTION } from '../../data/demoData';
import { useStudio } from '../../context/StudioContext';
import { Project, ProjectStage } from '../../types/studio';

const STAGE_ORDER: ProjectStage[] = [
  'Roteiro',
  'Imagens',
  'Vídeo',
  'Edição',
  'Finalizado',
  'Publicado',
];

function getNextStage(stage: ProjectStage): ProjectStage | null {
  const idx = STAGE_ORDER.indexOf(stage);
  if (idx === -1 || idx >= STAGE_ORDER.length - 1) return null;
  return STAGE_ORDER[idx + 1];
}

function formatDateTimeBR(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const DashboardView: React.FC = () => {
  const {
    state,
    openProjectModal,
    openChannelModal,
    updateProjectStage,
    deleteProject,
    setActiveSection,
    setSelectedProjectId,
    openProjectDetail,
    openChannelProjects,
  } = useStudio();

  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const totalChannels = state.channels.length;
  const inProductionCount = state.projects.filter(
    (p) => p.stage !== 'Finalizado' && p.stage !== 'Publicado'
  ).length;
  const finishedCount = state.projects.filter((p) => p.stage === 'Finalizado').length;
  const publishedCount =
    state.projects.filter((p) => p.stage === 'Publicado').length +
    state.publications.filter((pub) => pub.status === 'Publicado').length;
  const upcomingCount = state.publications.filter((pub) => pub.status === 'Agendado').length;
  const estimatedTotalBRL = state.projects.reduce((acc, p) => acc + p.estimatedCostBRL, 0);

  const youtubeChannels = state.channels.filter(
    (c) => c.platform === 'YouTube' || c.platform === 'YouTube & TikTok'
  ).length;
  const tiktokChannels = state.channels.filter(
    (c) => c.platform === 'TikTok' || c.platform === 'YouTube & TikTok'
  ).length;

  const youtubeProjects = state.projects.filter((p) => {
    const ch = state.channels.find((c) => c.id === p.channelId);
    return p.format.includes('16:9') || p.format.includes('Shorts') || ch?.platform === 'YouTube';
  }).length;
  const tiktokProjects = state.projects.filter((p) => {
    const ch = state.channels.find((c) => c.id === p.channelId);
    return p.format.includes('TikTok') || ch?.platform === 'TikTok';
  }).length;

  const maxWeeklyBar = Math.max(
    ...DEMO_WEEKLY_PRODUCTION.map((d) => d.youtube + d.tiktok),
    6
  );

  const queueProjects = state.projects.filter(
    (p) => p.stage !== 'Finalizado' && p.stage !== 'Publicado'
  );

  const openInScriptEditor = (project: Project) => {
    setSelectedProjectId(project.id);
    setActiveSection('scripts');
  };

  const getChannelName = (channelId: string) =>
    state.channels.find((c) => c.id === channelId)?.name ?? 'Canal removido';

  return (
    <div className="space-y-6">
      {state.settings.showDemoWatermarkNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#222631] bg-[#14161B] px-5 py-3 text-xs text-[#9CA3AF]">
          <p>
            Ambiente local v1 · Registros iniciais são{' '}
            <span className="font-medium text-[#E5E7EB]">exemplos demonstrativos</span>. Todas as
            edições ficam salvas automaticamente neste navegador.
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => openChannelModal(null)}
              className="font-medium text-[#3B82F6] hover:text-[#60A5FA] whitespace-nowrap"
            >
              + Adicionar canal
            </button>
            <button
              type="button"
              onClick={() => openProjectModal(null)}
              className="font-medium text-[#3B82F6] hover:text-[#60A5FA] whitespace-nowrap"
            >
              + Novo projeto
            </button>
          </div>
        </div>
      )}

      {/* 6 Cards KPI */}
      <section aria-label="Indicadores gerais" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
            <span>Total de canais</span>
            <Tv className="h-4 w-4 text-[#3B82F6]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-white tabular-nums">
            {totalChannels}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">YouTube e TikTok</p>
        </div>

        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
            <span>Projetos em produção</span>
            <Layers className="h-4 w-4 text-[#3B82F6]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-white tabular-nums">
            {inProductionCount}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Em andamento na fila</p>
        </div>

        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
            <span>Vídeos finalizados</span>
            <Clapperboard className="h-4 w-4 text-[#10B981]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-white tabular-nums">
            {finishedCount}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Prontos para agendar</p>
        </div>

        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
            <span>Vídeos publicados</span>
            <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-white tabular-nums">
            {publishedCount}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Histórico registrado</p>
        </div>

        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
            <span>Próximas publicações</span>
            <CalendarClock className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-white tabular-nums">
            {upcomingCount}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">No calendário editorial</p>
        </div>

        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
            <span>Consumo estimado</span>
            <Wallet className="h-4 w-4 text-[#3B82F6]" />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-white tabular-nums">
            R$ {estimatedTotalBRL.toFixed(2).replace('.', ',')}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Projeção local (exemplo)</p>
        </div>
      </section>

      {/* Linha 2: Gráfico de produção semanal + Indicadores YouTube e TikTok */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7 rounded-xl border border-[#222631] bg-[#14161B] p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Produção semanal
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Volume demonstrativo de vídeos produzidos nos últimos 7 dias
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#9CA3AF]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#2563EB]" />
                YouTube
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#60A5FA]" />
                TikTok
              </span>
            </div>
          </div>

          <div className="mt-6">
            <div className="grid grid-cols-7 gap-3 items-end h-48 pt-6">
              {DEMO_WEEKLY_PRODUCTION.map((point) => {
                const total = point.youtube + point.tiktok;
                const ytHeightPct = (point.youtube / maxWeeklyBar) * 100;
                const ttHeightPct = (point.tiktok / maxWeeklyBar) * 100;
                const isHovered = hoveredDay === point.day;

                return (
                  <div
                    key={point.day}
                    onMouseEnter={() => setHoveredDay(point.day)}
                    onMouseLeave={() => setHoveredDay(null)}
                    className="relative flex h-full flex-col items-center justify-end"
                  >
                    {isHovered && (
                      <div className="absolute -top-2 z-10 whitespace-nowrap rounded-md border border-[#2D3342] bg-[#0D0F13] px-2.5 py-1 text-[11px] text-[#E5E7EB] shadow-lg font-mono tabular-nums">
                        YT: {point.youtube} · TT: {point.tiktok}
                      </div>
                    )}
                    <div className="flex w-full max-w-[44px] flex-col justify-end gap-0.5 h-36">
                      <div
                        style={{ height: `${Math.max(ttHeightPct, 6)}%` }}
                        className="w-full rounded-t-sm bg-[#60A5FA]/85 transition-opacity hover:opacity-100"
                        title={`TikTok: ${point.tiktok}`}
                      />
                      <div
                        style={{ height: `${Math.max(ytHeightPct, 6)}%` }}
                        className="w-full rounded-b-sm bg-[#2563EB] transition-opacity hover:opacity-100"
                        title={`YouTube: ${point.youtube}`}
                      />
                    </div>
                    <div className="mt-2.5 flex flex-col items-center">
                      <span className="text-xs font-medium text-[#D1D5DB]">{point.day}</span>
                      <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                        {total}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Indicadores de YouTube e TikTok */}
        <section className="xl:col-span-5 rounded-xl border border-[#222631] bg-[#14161B] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">
                Indicadores de YouTube e TikTok
              </h2>
              <span className="text-xs text-[#6B7280]">Base demonstrativa</span>
            </div>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Distribuição operacional entre formatos longos e verticais
            </p>
          </div>

          <div className="mt-5 divide-y divide-[#222631]">
            <div className="pb-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">YouTube</span>
                <span className="font-mono text-xs text-[#93C5FD] tabular-nums">
                  {youtubeChannels} canais · {youtubeProjects} projetos
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="block text-[#6B7280]">Retenção média</span>
                  <span className="mt-0.5 block font-mono text-sm font-medium text-[#E5E7EB] tabular-nums">
                    54,2%
                  </span>
                </div>
                <div>
                  <span className="block text-[#6B7280]">CTR exemplo</span>
                  <span className="mt-0.5 block font-mono text-sm font-medium text-[#E5E7EB] tabular-nums">
                    6,8%
                  </span>
                </div>
                <div>
                  <span className="block text-[#6B7280]">Cadência</span>
                  <span className="mt-0.5 block font-mono text-sm font-medium text-[#E5E7EB] tabular-nums">
                    2–3/sem
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">TikTok</span>
                <span className="font-mono text-xs text-[#93C5FD] tabular-nums">
                  {tiktokChannels} canais · {tiktokProjects} projetos
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="block text-[#6B7280]">Conclusão 100%</span>
                  <span className="mt-0.5 block font-mono text-sm font-medium text-[#E5E7EB] tabular-nums">
                    38,5%
                  </span>
                </div>
                <div>
                  <span className="block text-[#6B7280]">Tempo médio</span>
                  <span className="mt-0.5 block font-mono text-sm font-medium text-[#E5E7EB] tabular-nums">
                    41s
                  </span>
                </div>
                <div>
                  <span className="block text-[#6B7280]">Cadência</span>
                  <span className="mt-0.5 block font-mono text-sm font-medium text-[#E5E7EB] tabular-nums">
                    Diária
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#222631] flex justify-end">
            <button
              type="button"
              onClick={() => setActiveSection('analytics')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA]"
            >
              <span>Abrir painel de Analytics</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Linha 3: Lista de Projetos Recentes */}
      <section className="rounded-xl border border-[#222631] bg-[#14161B]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#222631] px-6 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Projetos recentes</h2>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Gerencie seus vídeos e acesse rapidamente roteiro, edição ou atualização de status
            </p>
          </div>
          <button
            type="button"
            onClick={() => openProjectModal(null)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Novo projeto</span>
          </button>
        </div>

        {state.projects.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-[#9CA3AF]">Nenhum projeto cadastrado até o momento.</p>
            <button
              type="button"
              onClick={() => openProjectModal(null)}
              className="mt-3 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
            >
              Criar primeiro projeto
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#222631] text-xs font-medium text-[#9CA3AF]">
                <tr>
                  <th className="px-6 py-3">Projeto</th>
                  <th className="px-4 py-3">Canal</th>
                  <th className="px-4 py-3">Formato · Duração</th>
                  <th className="px-4 py-3">Estilo visual</th>
                  <th className="px-4 py-3">Etapa</th>
                  <th className="px-6 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222631]">
                {state.projects.slice(0, 7).map((project) => (
                  <tr
                    key={project.id}
                    className="transition-colors hover:bg-[#181B22]"
                  >
                    <td className="px-6 py-3.5">
                      <button
                        type="button"
                        onClick={() => openProjectDetail(project.id, null)}
                        className="block font-medium text-[#F3F4F6] hover:text-[#60A5FA] max-w-[300px] truncate text-left transition-colors"
                      >
                        {project.title}
                      </button>
                      <div className="mt-0.5 text-xs text-[#6B7280] max-w-[300px] truncate">
                        {project.theme} {project.isDemo ? '· Exemplo' : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#D1D5DB] whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openChannelProjects(project.channelId)}
                        className="hover:text-[#60A5FA] transition-colors"
                      >
                        {getChannelName(project.channelId)}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#9CA3AF] whitespace-nowrap">
                      <span>{project.format}</span>
                      <span className="mx-1.5 text-[#4B5563]">·</span>
                      <span className="font-mono tabular-nums text-[#D1D5DB]">
                        {project.duration}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#9CA3AF] whitespace-nowrap">
                      {project.visualStyle}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <select
                        value={project.stage}
                        onChange={(e) =>
                          updateProjectStage(project.id, e.target.value as ProjectStage)
                        }
                        aria-label={`Etapa de ${project.title}`}
                        className="rounded-md border border-[#262B37] bg-[#0D0F13] px-2.5 py-1 text-xs font-medium text-[#E5E7EB] focus:border-[#3B82F6] focus:outline-none"
                      >
                        {STAGE_ORDER.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      {confirmDeleteId === project.id ? (
                        <div className="inline-flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              deleteProject(project.id);
                              setConfirmDeleteId(null);
                            }}
                            className="font-medium text-red-400 hover:text-red-300"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[#9CA3AF] hover:text-white"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openProjectDetail(project.id, null)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#262B37] bg-[#181B22] px-2.5 py-1 text-xs font-medium text-[#E5E7EB] hover:border-[#3B82F6]/60 hover:text-white mr-1"
                            title="Abrir detalhes do projeto"
                          >
                            <span>Abrir projeto</span>
                            <ArrowUpRight className="h-3 w-3 text-[#60A5FA]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openInScriptEditor(project)}
                            className="rounded-md p-1.5 text-[#9CA3AF] hover:bg-[#222631] hover:text-[#60A5FA]"
                            title="Abrir no editor de roteiro"
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openProjectModal(project)}
                            className="rounded-md p-1.5 text-[#9CA3AF] hover:bg-[#222631] hover:text-white"
                            title="Editar projeto"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(project.id)}
                            className="rounded-md p-1.5 text-[#9CA3AF] hover:bg-[#222631] hover:text-red-400"
                            title="Excluir projeto"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Linha 4: Fila de Produção + Atividades Recentes */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7 rounded-xl border border-[#222631] bg-[#14161B]">
          <div className="border-b border-[#222631] px-6 py-4">
            <h2 className="font-display text-base font-semibold text-white">Fila de produção</h2>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Projetos ativos aguardando avanço de etapa
            </p>
          </div>
          {queueProjects.length === 0 ? (
            <div className="p-6 text-xs text-[#9CA3AF]">
              Todos os projetos cadastrados já foram finalizados ou publicados.
            </div>
          ) : (
            <div className="divide-y divide-[#222631]">
              {queueProjects.map((project) => {
                const next = getNextStage(project.stage);
                return (
                  <div
                    key={project.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => openProjectDetail(project.id, null)}
                        className="block truncate text-sm font-medium text-[#F3F4F6] hover:text-[#60A5FA] text-left transition-colors"
                      >
                        {project.title}
                      </button>
                      <p className="mt-0.5 text-xs text-[#6B7280]">
                        {getChannelName(project.channelId)} · Etapa atual:{' '}
                        <span className="text-[#D1D5DB]">{project.stage}</span> ·{' '}
                        {project.duration}
                      </p>
                    </div>
                    {next && (
                      <button
                        type="button"
                        onClick={() => updateProjectStage(project.id, next)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#181B22] px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:border-[#3B82F6]/60 hover:text-white whitespace-nowrap"
                      >
                        <span>Avançar para {next}</span>
                        <ArrowRight className="h-3 w-3 text-[#3B82F6]" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="xl:col-span-5 rounded-xl border border-[#222631] bg-[#14161B]">
          <div className="border-b border-[#222631] px-6 py-4">
            <h2 className="font-display text-base font-semibold text-white">
              Atividades recentes
            </h2>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Registro cronológico de ações no estúdio local
            </p>
          </div>
          <div className="divide-y divide-[#222631]">
            {state.activities.slice(0, 6).map((act) => (
              <div key={act.id} className="px-6 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#E5E7EB]">{act.action}</span>
                  <span className="font-mono text-[11px] text-[#6B7280] tabular-nums whitespace-nowrap">
                    {formatDateTimeBR(act.timestamp)}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-[#9CA3AF]">{act.target}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
