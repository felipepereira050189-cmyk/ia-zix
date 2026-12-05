import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, PlugZap } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { ConnectorStatusItem, mediaApi } from '../../services/mediaApi';
import { CostConfig } from '../../types/studio';

export const CostsView: React.FC = () => {
  const { state, updateCostConfig } = useStudio();
  const [config, setConfig] = useState<CostConfig>(state.costConfig);
  const [saved, setSaved] = useState(false);
  const [connectors, setConnectors] = useState<ConnectorStatusItem[]>([]);

  useEffect(() => {
    mediaApi
      .getIntegrationsStatus()
      .then(setConnectors)
      .catch(() => setConnectors([]));
  }, []);

  const totalEstimated = state.projects.reduce(
    (sum, p) => sum + (p.productionMode === 'paid-manual' ? p.estimatedCostBRL : 0),
    0
  );
  const budgetPct = Math.min(
    100,
    Math.round((totalEstimated / Math.max(config.monthlyBudgetBRL, 1)) * 100)
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateCostConfig(config);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-white">
          Custos e Conectores de Produção
        </h2>
        <p className="mt-0.5 text-xs text-[#9CA3AF]">
          Prioridade para fluxos gratuitos e locais, com transparência total de custo antes de qualquer uso pago
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <span className="text-xs text-[#9CA3AF]">Consumo estimado dos projetos</span>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            R$ {totalEstimated.toFixed(2).replace('.', ',')}
          </p>
        </div>

        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <span className="text-xs text-[#9CA3AF]">Teto mensal planejado</span>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            R$ {config.monthlyBudgetBRL.toFixed(2).replace('.', ',')}
          </p>
        </div>

        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-5">
          <span className="text-xs text-[#9CA3AF]">Utilização do orçamento local</span>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#60A5FA] tabular-nums">
            {budgetPct}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#222631]">
            <div
              style={{ width: `${budgetPct}%` }}
              className="h-full bg-[#2563EB] transition-all"
            />
          </div>
        </div>
      </div>

      {/* Tabela de Conectores Reais & Prioridade Gratuita */}
      <section className="rounded-xl border border-[#222631] bg-[#14161B] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222631] px-6 py-4">
          <div className="flex items-center gap-2">
            <PlugZap className="h-4 w-4 text-[#3B82F6]" />
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Conectores de Mídia e Tabela de Custos Unitários
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Recursos gratuitos e locais executam sem cobrança; integrações pagas exigem autorização explícita e configuração no servidor
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#222631] text-[#9CA3AF]">
              <tr>
                <th className="px-6 py-3 font-medium">Provedor / Motor</th>
                <th className="px-4 py-3 font-medium">Etapa</th>
                <th className="px-4 py-3 font-medium">Custo unitário</th>
                <th className="px-6 py-3 font-medium">Status no servidor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222631]">
              {connectors.map((c) => (
                <tr key={c.id} className="hover:bg-[#181B22]">
                  <td className="px-6 py-3.5">
                    <p className="font-medium text-white">{c.name}</p>
                    <p className="font-mono text-[11px] text-[#6B7280]">{c.modelOrEngine}</p>
                  </td>
                  <td className="px-4 py-3.5 text-[#D1D5DB]">{c.category}</td>
                  <td className="px-4 py-3.5 font-mono">
                    <span
                      className={
                        c.tier === 'paid' ? 'text-amber-300' : 'text-emerald-400'
                      }
                    >
                      {c.estimatedCostLabel}
                    </span>
                  </td>
                  <td className="px-6 py-3.5">
                    {c.configured ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{c.statusLabel}</span>
                      </span>
                    ) : (
                      <div className="space-y-0.5">
                        <span className="inline-flex items-center gap-1.5 text-amber-300">
                          <AlertCircle className="h-3.5 w-3.5" />
                          <span>{c.statusLabel}</span>
                        </span>
                        {c.missingReason && (
                          <p className="text-[11px] text-[#9CA3AF]">{c.missingReason}</p>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7 rounded-xl border border-[#222631] bg-[#14161B] overflow-hidden">
          <div className="border-b border-[#222631] px-6 py-4">
            <h3 className="font-display text-base font-semibold text-white">
              Estimativa por projeto
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#222631] text-xs font-medium text-[#9CA3AF]">
                <tr>
                  <th className="px-6 py-3">Projeto</th>
                  <th className="px-4 py-3">Modo</th>
                  <th className="px-4 py-3">Formato · Duração</th>
                  <th className="px-6 py-3 text-right">Custo estimado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222631]">
                {state.projects.map((p) => {
                  const isPaid = p.productionMode === 'paid-manual';
                  const cost = isPaid ? p.estimatedCostBRL : 0;
                  return (
                    <tr key={p.id} className="hover:bg-[#181B22]">
                      <td className="px-6 py-3.5 font-medium text-[#F3F4F6] max-w-[240px] truncate">
                        {p.title}
                      </td>
                      <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                        {isPaid ? (
                          <span className="text-amber-300">Manual Pago</span>
                        ) : (
                          <span className="text-emerald-400">Gratuito</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#9CA3AF] whitespace-nowrap">
                        {p.format} · {p.duration}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-xs text-white tabular-nums">
                        R$ {cost.toFixed(2).replace('.', ',')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <form
          onSubmit={handleSave}
          className="xl:col-span-5 space-y-4 rounded-xl border border-[#222631] bg-[#14161B] p-6 self-start"
        >
          <h3 className="font-display text-base font-semibold text-white">
            Parâmetros de referência (R$)
          </h3>
          <p className="text-xs text-[#9CA3AF]">
            Ajuste os valores unitários usados no cálculo de previsão dos projetos quando utilizar provedores pagos.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Roteiro por projeto (R$)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={config.scriptUnitBRL}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, scriptUnitBRL: Number(e.target.value) || 0 }))
                }
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Cena visual (R$)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={config.imageSceneBRL}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, imageSceneBRL: Number(e.target.value) || 0 }))
                }
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Minuto de vídeo (R$)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={config.videoMinuteBRL}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, videoMinuteBRL: Number(e.target.value) || 0 }))
                }
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Edição automática (R$)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={config.autoEditUnitBRL}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, autoEditUnitBRL: Number(e.target.value) || 0 }))
                }
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
              Orçamento mensal de referência (R$)
            </label>
            <input
              type="number"
              step="10"
              min="50"
              value={config.monthlyBudgetBRL}
              onChange={(e) =>
                setConfig((c) => ({ ...c, monthlyBudgetBRL: Number(e.target.value) || 100 }))
              }
              className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between border-t border-[#222631] pt-4">
            <span className="text-xs text-[#6B7280]">
              {saved ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                  Parâmetros salvos
                </span>
              ) : (
                'Sem cobranças ocultas'
              )}
            </span>
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
            >
              Salvar parâmetros
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
