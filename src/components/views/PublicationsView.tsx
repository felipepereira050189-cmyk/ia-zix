import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { PublicationItem } from '../../types/studio';

export const PublicationsView: React.FC = () => {
  const { state, savePublication, updatePublicationStatus, deletePublication } = useStudio();
  const [statusFilter, setStatusFilter] = useState<'Todos' | PublicationItem['status']>('Todos');
  const [platformFilter, setPlatformFilter] = useState<'Todas' | 'YouTube' | 'TikTok'>('Todas');
  const [showNewForm, setShowNewForm] = useState(false);

  const [projectId, setProjectId] = useState(state.projects[0]?.id ?? '');
  const [platform, setPlatform] = useState<'YouTube' | 'TikTok'>('YouTube');
  const [scheduledDate, setScheduledDate] = useState('2026-12-12');
  const [scheduledTime, setScheduledTime] = useState('19:00');
  const [caption, setCaption] = useState('');

  const filtered = state.publications.filter((item) => {
    if (statusFilter !== 'Todos' && item.status !== statusFilter) return false;
    if (platformFilter !== 'Todas' && item.platform !== platformFilter) return false;
    return true;
  });

  const getChannelName = (channelId: string) =>
    state.channels.find((c) => c.id === channelId)?.name ?? 'Canal';

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const proj = state.projects.find((p) => p.id === projectId);
    if (!proj) return;
    savePublication({
      projectId: proj.id,
      channelId: proj.channelId,
      title: proj.title,
      platform,
      scheduledDate,
      scheduledTime,
      status: 'Agendado',
      caption: caption.trim() || proj.theme,
    });
    setCaption('');
    setShowNewForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Publicações</h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Controle local de rascunhos, agendamentos e histórico de publicações (sem envio automático nesta v1)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Agendar publicação</span>
        </button>
      </div>

      {showNewForm && (
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-4 rounded-xl border border-[#262B37] bg-[#14161B] p-5 sm:grid-cols-2 lg:grid-cols-5 items-end"
        >
          <div className="lg:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">Projeto</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
            >
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">Plataforma</label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as 'YouTube' | 'TikTok')}
              className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
            >
              <option value="YouTube">YouTube</option>
              <option value="TikTok">TikTok</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">Data e hora</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-2 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
              />
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-24 rounded-lg border border-[#262B37] bg-[#0D0F13] px-2 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
          >
            Salvar agendamento
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#222631] bg-[#14161B] p-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#222631] bg-[#0D0F13] p-1">
          {(['Todos', 'Rascunho', 'Agendado', 'Publicado'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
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

      <div className="rounded-xl border border-[#222631] bg-[#14161B] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#9CA3AF]">
            Nenhuma publicação encontrada para os filtros atuais.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#222631] text-xs font-medium text-[#9CA3AF]">
                <tr>
                  <th className="px-6 py-3">Título e legenda</th>
                  <th className="px-4 py-3">Canal · Plataforma</th>
                  <th className="px-4 py-3">Data prevista</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222631]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#181B22]">
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-[#F3F4F6] max-w-[340px] truncate">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#6B7280] max-w-[340px] truncate">
                        {item.caption}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#D1D5DB] whitespace-nowrap">
                      <span>{getChannelName(item.channelId)}</span>
                      <span className="mx-1.5 text-[#4B5563]">·</span>
                      <span className="text-[#60A5FA]">{item.platform}</span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#D1D5DB] tabular-nums whitespace-nowrap">
                      {item.scheduledDate.split('-').reverse().join('/')} · {item.scheduledTime}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <select
                        value={item.status}
                        onChange={(e) =>
                          updatePublicationStatus(
                            item.id,
                            e.target.value as PublicationItem['status']
                          )
                        }
                        className="rounded-md border border-[#262B37] bg-[#0D0F13] px-2.5 py-1 text-xs text-[#E5E7EB] focus:border-[#3B82F6] focus:outline-none"
                      >
                        <option value="Rascunho">Rascunho</option>
                        <option value="Agendado">Agendado</option>
                        <option value="Publicado">Publicado</option>
                      </select>
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => deletePublication(item.id)}
                        className="rounded-md p-1.5 text-[#9CA3AF] hover:bg-[#222631] hover:text-red-400"
                        title="Remover publicação"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
