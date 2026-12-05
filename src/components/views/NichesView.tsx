import React, { useState } from 'react';
import { Bookmark, BookmarkCheck, Plus, Search } from 'lucide-react';
import { DEMO_NICHES } from '../../data/demoData';
import { useStudio } from '../../context/StudioContext';

export const NichesView: React.FC = () => {
  const { state, toggleSavedNiche, openChannelModal } = useStudio();
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'Todos' | 'YouTube' | 'TikTok' | 'Ambos'>('Todos');
  const [onlySaved, setOnlySaved] = useState(false);

  const filtered = DEMO_NICHES.filter((niche) => {
    const isSaved = state.savedNicheIds.includes(niche.id);
    if (onlySaved && !isSaved) return false;
    if (platformFilter !== 'Todos' && niche.platformFocus !== platformFilter) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      niche.name.toLowerCase().includes(term) ||
      niche.category.toLowerCase().includes(term) ||
      niche.summary.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Descobrir nichos</h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Catálogo demonstrativo de nichos com potencial editorial para YouTube e TikTok
          </p>
        </div>
        <span className="text-xs text-[#6B7280]">
          Dados demonstrativos locais · {state.savedNicheIds.length} salvos
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#222631] bg-[#14161B] p-4">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar nicho, categoria ou tema..."
            className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] py-2 pl-9 pr-3 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-[#222631] bg-[#0D0F13] p-1">
            {(['Todos', 'YouTube', 'TikTok', 'Ambos'] as const).map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setPlatformFilter(plat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  platformFilter === plat
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                {plat}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setOnlySaved((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              onlySaved
                ? 'border-[#3B82F6] bg-[#2563EB]/15 text-white'
                : 'border-[#262B37] bg-[#0D0F13] text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>Apenas salvos</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-8 text-center text-sm text-[#9CA3AF]">
          Nenhum nicho encontrado com os filtros selecionados.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((niche) => {
            const isSaved = state.savedNicheIds.includes(niche.id);
            return (
              <article
                key={niche.id}
                className="flex flex-col justify-between rounded-xl border border-[#222631] bg-[#14161B] p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                        <span className="text-[#60A5FA] font-medium">{niche.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{niche.platformFocus}</span>
                        <span aria-hidden="true">·</span>
                        <span>Concorrência {niche.competition}</span>
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-semibold text-white">
                        {niche.name}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSavedNiche(niche.id)}
                      className={`rounded-lg p-2 transition-colors ${
                        isSaved
                          ? 'bg-[#2563EB]/15 text-[#60A5FA]'
                          : 'text-[#6B7280] hover:bg-[#1E222B] hover:text-white'
                      }`}
                      title={isSaved ? 'Remover dos salvos' : 'Salvar nicho'}
                    >
                      {isSaved ? (
                        <BookmarkCheck className="h-4 w-4" />
                      ) : (
                        <Bookmark className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[#9CA3AF]">
                    {niche.summary}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#222631] pt-4 text-xs">
                  <div className="text-[#9CA3AF]">
                    <span>Formato: </span>
                    <span className="text-[#E5E7EB]">{niche.recommendedFormat}</span>
                    <span className="mx-2 text-[#4B5563]">·</span>
                    <span className="font-mono text-[#D1D5DB]">{niche.rpmEstimate}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      openChannelModal(null, {
                        niche: niche.name,
                        language: niche.language,
                        platform:
                          niche.platformFocus === 'Ambos'
                            ? 'YouTube & TikTok'
                            : niche.platformFocus,
                        description: niche.summary,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#181B22] px-3 py-1.5 font-medium text-[#E5E7EB] hover:border-[#3B82F6]/60 hover:text-white whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#3B82F6]" />
                    <span>Criar canal neste nicho</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
