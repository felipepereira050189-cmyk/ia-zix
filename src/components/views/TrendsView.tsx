import React, { useState } from 'react';
import { Flame, Plus, Search } from 'lucide-react';
import { DEMO_TRENDS } from '../../data/demoData';
import { useStudio } from '../../context/StudioContext';

export const TrendsView: React.FC = () => {
  const { openProjectModal, state } = useStudio();
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'Todas' | 'YouTube' | 'TikTok'>('Todas');

  const filtered = DEMO_TRENDS.filter((trend) => {
    if (platformFilter !== 'Todas' && trend.platform !== platformFilter) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      trend.topic.toLowerCase().includes(term) ||
      trend.niche.toLowerCase().includes(term) ||
      trend.hookIdea.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Pesquisa de tendências
          </h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Exemplos demonstrativos de pautas em alta para transformar diretamente em novos projetos
          </p>
        </div>
        <span className="text-xs text-[#6B7280]">Base demonstrativa local</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#222631] bg-[#14161B] p-4">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar tema, nicho ou ideia de gancho..."
            className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] py-2 pl-9 pr-3 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#222631] bg-[#0D0F13] p-1">
          {(['Todas', 'YouTube', 'TikTok'] as const).map((plat) => (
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
      </div>

      <div className="divide-y divide-[#222631] rounded-xl border border-[#222631] bg-[#14161B]">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#9CA3AF]">
            Nenhuma tendência encontrada para a busca informada.
          </div>
        ) : (
          filtered.map((trend) => (
            <div
              key={trend.id}
              className="flex flex-col justify-between gap-4 p-6 lg:flex-row lg:items-center"
            >
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                  <span className="inline-flex items-center gap-1 font-medium text-[#60A5FA]">
                    <Flame className="h-3.5 w-3.5" />
                    {trend.platform}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{trend.niche}</span>
                  <span aria-hidden="true">·</span>
                  <span>{trend.region}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[#D1D5DB]">{trend.growthLabel}</span>
                </div>

                <h3 className="font-display text-base font-semibold text-white">
                  {trend.topic}
                </h3>

                <p className="text-sm text-[#9CA3AF]">
                  <span className="text-[#D1D5DB]">Gancho sugerido:</span> {trend.hookIdea}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    openProjectModal(null, {
                      channelId: state.channels[0]?.id ?? '',
                      title: trend.topic,
                      theme: trend.hookIdea,
                      format: trend.format,
                      duration: trend.format.includes('9:16') ? '60 segundos' : '10 minutos',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Criar projeto com este tema</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
