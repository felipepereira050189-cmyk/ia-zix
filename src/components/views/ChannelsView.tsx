import React, { useState } from 'react';
import { ArrowRight, Edit3, Globe, Plus, Search, Trash2, Tv } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { Platform } from '../../types/studio';

const PLATFORM_FILTERS: Array<'Todos' | Platform> = [
  'Todos',
  'YouTube',
  'TikTok',
  'YouTube & TikTok',
];

export const ChannelsView: React.FC = () => {
  const {
    state,
    openChannelModal,
    deleteChannel,
    openProjectModal,
    openChannelProjects,
  } = useStudio();
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'Todos' | Platform>('Todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredChannels = state.channels.filter((ch) => {
    const matchesPlatform =
      platformFilter === 'Todos' || ch.platform === platformFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      ch.name.toLowerCase().includes(term) ||
      ch.niche.toLowerCase().includes(term) ||
      ch.country.toLowerCase().includes(term);
    return matchesPlatform && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Meus canais</h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Cadastre e organize seus canais do YouTube e TikTok com nicho, idioma e frequência
          </p>
        </div>

        <button
          type="button"
          onClick={() => openChannelModal(null)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Adicionar canal</span>
        </button>
      </div>

      {/* Filtros e Busca */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#222631] bg-[#14161B] p-4">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, nicho ou país..."
            className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] py-2 pl-9 pr-3 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0D0F13] p-1 border border-[#222631]">
          {PLATFORM_FILTERS.map((flt) => (
            <button
              key={flt}
              type="button"
              onClick={() => setPlatformFilter(flt)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                platformFilter === flt
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              {flt}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Canais */}
      {filteredChannels.length === 0 ? (
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-10 text-center">
          <Tv className="mx-auto h-8 w-8 text-[#4B5563]" />
          <p className="mt-3 text-sm font-medium text-[#E5E7EB]">
            Nenhum canal encontrado para este filtro
          </p>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Cadastre um novo canal para iniciar a organização dos seus projetos.
          </p>
          <button
            type="button"
            onClick={() => openChannelModal(null)}
            className="mt-4 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
          >
            Adicionar canal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredChannels.map((channel) => {
            const projectsCount = state.projects.filter(
              (p) => p.channelId === channel.id
            ).length;

            return (
              <article
                key={channel.id}
                className="flex flex-col justify-between rounded-xl border border-[#222631] bg-[#14161B] p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                        <span className="font-medium text-[#60A5FA]">{channel.platform}</span>
                        <span aria-hidden="true">·</span>
                        <span>{channel.frequency}</span>
                        {channel.isDemo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Exemplo</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-semibold text-white">
                        <button
                          type="button"
                          onClick={() => openChannelProjects(channel.id)}
                          className="text-left hover:text-[#60A5FA] transition-colors"
                        >
                          {channel.name}
                        </button>
                      </h3>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openChannelModal(channel)}
                        className="rounded-lg p-2 text-[#9CA3AF] hover:bg-[#1E222B] hover:text-white"
                        title="Editar canal"
                        aria-label={`Editar ${channel.name}`}
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(channel.id)}
                        className="rounded-lg p-2 text-[#9CA3AF] hover:bg-[#1E222B] hover:text-red-400"
                        title="Excluir canal"
                        aria-label={`Excluir ${channel.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[#9CA3AF]">
                    {channel.description || 'Sem descrição editorial cadastrada.'}
                  </p>
                </div>

                <div className="mt-5 border-t border-[#222631] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#9CA3AF]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[#E5E7EB]">{channel.niche}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Globe className="h-3.5 w-3.5 text-[#6B7280]" />
                        {channel.language} / {channel.country}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openChannelProjects(channel.id)}
                        className="inline-flex items-center gap-1 font-mono text-[#60A5FA] hover:text-[#93C5FD] hover:underline underline-offset-4 tabular-nums whitespace-nowrap"
                        title={`Ver projetos de ${channel.name}`}
                      >
                        <span>
                          {projectsCount} {projectsCount === 1 ? 'projeto' : 'projetos'}
                        </span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openProjectModal(null, {
                            channelId: channel.id,
                            language: channel.language,
                          })
                        }
                        className="font-medium text-[#3B82F6] hover:text-[#60A5FA] whitespace-nowrap"
                      >
                        + Novo projeto
                      </button>
                    </div>
                  </div>

                  {confirmDeleteId === channel.id && (
                    <div className="mt-3 flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs">
                      <span className="text-red-200">
                        Confirmar exclusão do canal "{channel.name}"?
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            deleteChannel(channel.id);
                            setConfirmDeleteId(null);
                          }}
                          className="font-semibold text-red-400 hover:text-red-300"
                        >
                          Excluir
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[#D1D5DB] hover:text-white"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
