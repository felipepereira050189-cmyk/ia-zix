import React, { useState } from 'react';
import { useStudio } from '../../context/StudioContext';

const SERIES_7D = [
  { label: 'Seg', youtube: 4200, tiktok: 12800 },
  { label: 'Ter', youtube: 5100, tiktok: 15400 },
  { label: 'Qua', youtube: 4800, tiktok: 14100 },
  { label: 'Qui', youtube: 6400, tiktok: 19200 },
  { label: 'Sex', youtube: 7900, tiktok: 21500 },
  { label: 'Sáb', youtube: 8300, tiktok: 24900 },
  { label: 'Dom', youtube: 7100, tiktok: 20400 },
];

const SERIES_30D = [
  { label: 'Sem 1', youtube: 28400, tiktok: 74200 },
  { label: 'Sem 2', youtube: 33900, tiktok: 86500 },
  { label: 'Sem 3', youtube: 39200, tiktok: 95100 },
  { label: 'Sem 4', youtube: 44800, tiktok: 112400 },
];

export const AnalyticsView: React.FC = () => {
  const { state } = useStudio();
  const [period, setPeriod] = useState<'7d' | '30d'>('7d');
  const [platformFilter, setPlatformFilter] = useState<'Todas' | 'YouTube' | 'TikTok'>('Todas');

  const data = period === '7d' ? SERIES_7D : SERIES_30D;
  const maxVal = Math.max(
    ...data.map((d) =>
      platformFilter === 'YouTube'
        ? d.youtube
        : platformFilter === 'TikTok'
        ? d.tiktok
        : d.youtube + d.tiktok
    ),
    1
  );

  const totalYT = data.reduce((s, d) => s + d.youtube, 0);
  const totalTT = data.reduce((s, d) => s + d.tiktok, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Analytics</h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Dados demonstrativos de exemplo — sem conexão com APIs oficiais nesta etapa
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-[#222631] bg-[#14161B] p-1">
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

          <div className="flex items-center gap-1 rounded-lg border border-[#222631] bg-[#14161B] p-1">
            <button
              type="button"
              onClick={() => setPeriod('7d')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                period === '7d' ? 'bg-[#2563EB] text-white' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              7 dias
            </button>
            <button
              type="button"
              onClick={() => setPeriod('30d')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                period === '30d' ? 'bg-[#2563EB] text-white' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              30 dias
            </button>
          </div>
        </div>
      </div>

      {/* Resumo Numérico Demonstrativo */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <span className="text-xs text-[#9CA3AF]">Visualizações YouTube (exemplo)</span>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {totalYT.toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <span className="text-xs text-[#9CA3AF]">Visualizações TikTok (exemplo)</span>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {totalTT.toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <span className="text-xs text-[#9CA3AF]">Retenção média combinada</span>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            46,8%
          </p>
        </div>
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <span className="text-xs text-[#9CA3AF]">Canais monitorados</span>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {state.channels.length}
          </p>
        </div>
      </div>

      {/* Gráfico Comparativo */}
      <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Evolução de alcance demonstrativo
            </h3>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Comparativo simulado para visualização de layout
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#9CA3AF]">
            {platformFilter !== 'TikTok' && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#2563EB]" />
                YouTube
              </span>
            )}
            {platformFilter !== 'YouTube' && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#60A5FA]" />
                TikTok
              </span>
            )}
          </div>
        </div>

        <div
          className={`mt-6 grid gap-4 items-end h-52 ${
            period === '7d' ? 'grid-cols-7' : 'grid-cols-4'
          }`}
        >
          {data.map((pt) => {
            const ytH = platformFilter === 'TikTok' ? 0 : (pt.youtube / maxVal) * 100;
            const ttH = platformFilter === 'YouTube' ? 0 : (pt.tiktok / maxVal) * 100;
            const total =
              (platformFilter === 'TikTok' ? 0 : pt.youtube) +
              (platformFilter === 'YouTube' ? 0 : pt.tiktok);

            return (
              <div key={pt.label} className="flex h-full flex-col items-center justify-end">
                <div className="flex h-40 w-full max-w-[56px] items-end justify-center gap-1.5">
                  {platformFilter !== 'TikTok' && (
                    <div
                      style={{ height: `${Math.max(ytH, 6)}%` }}
                      className="w-1/2 rounded-t-sm bg-[#2563EB]"
                      title={`YouTube: ${pt.youtube.toLocaleString('pt-BR')}`}
                    />
                  )}
                  {platformFilter !== 'YouTube' && (
                    <div
                      style={{ height: `${Math.max(ttH, 6)}%` }}
                      className="w-1/2 rounded-t-sm bg-[#60A5FA]/85"
                      title={`TikTok: ${pt.tiktok.toLocaleString('pt-BR')}`}
                    />
                  )}
                </div>
                <span className="mt-2 text-xs text-[#D1D5DB]">{pt.label}</span>
                <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                  {(total / 1000).toFixed(1)}k
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Tabela por Canal Cadastrado */}
      <section className="rounded-xl border border-[#222631] bg-[#14161B] overflow-hidden">
        <div className="border-b border-[#222631] px-6 py-4">
          <h3 className="font-display text-base font-semibold text-white">
            Desempenho por canal cadastrado (exemplo)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#222631] text-xs font-medium text-[#9CA3AF]">
              <tr>
                <th className="px-6 py-3">Canal</th>
                <th className="px-4 py-3">Plataforma</th>
                <th className="px-4 py-3">Projetos</th>
                <th className="px-4 py-3 text-right">Alcance exemplo</th>
                <th className="px-6 py-3 text-right">Retenção exemplo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222631]">
              {state.channels.map((ch, idx) => {
                const count = state.projects.filter((p) => p.channelId === ch.id).length;
                const demoReach = (idx + 1) * 18400 + count * 4200;
                const demoRetention = 42 + ((idx * 7) % 18);
                return (
                  <tr key={ch.id} className="hover:bg-[#181B22]">
                    <td className="px-6 py-3.5 font-medium text-[#F3F4F6]">{ch.name}</td>
                    <td className="px-4 py-3.5 text-xs text-[#60A5FA]">{ch.platform}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#D1D5DB] tabular-nums">
                      {count}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-[#D1D5DB] tabular-nums">
                      {demoReach.toLocaleString('pt-BR')}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono text-xs text-[#D1D5DB] tabular-nums">
                      {demoRetention}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
