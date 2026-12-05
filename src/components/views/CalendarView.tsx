import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const CalendarView: React.FC = () => {
  const { state, savePublication } = useStudio();
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(11); // Dezembro (0-indexed)

  const [selectedProjectId, setSelectedProjectId] = useState(state.projects[0]?.id ?? '');
  const [scheduledDate, setScheduledDate] = useState('2026-12-10');
  const [scheduledTime, setScheduledTime] = useState('18:00');
  const [platform, setPlatform] = useState<'YouTube' | 'TikTok'>('YouTube');

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: Array<number | null> = [];
  for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleQuickSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const project = state.projects.find((p) => p.id === selectedProjectId);
    if (!project) return;
    savePublication({
      projectId: project.id,
      channelId: project.channelId,
      title: project.title,
      platform,
      scheduledDate,
      scheduledTime,
      status: 'Agendado',
      caption: project.theme,
    });
  };

  const formatIsoDay = (dayNum: number) =>
    `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Calendário editorial
          </h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Planejamento mensal de publicações do YouTube e TikTok
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-[#222631] bg-[#14161B] p-1">
          <button
            type="button"
            onClick={prevMonth}
            className="rounded-md p-1.5 text-[#9CA3AF] hover:bg-[#1E222B] hover:text-white"
            aria-label="Mês anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center text-xs font-semibold text-white">
            {MONTHS_PT[month]} {year}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            className="rounded-md p-1.5 text-[#9CA3AF] hover:bg-[#1E222B] hover:text-white"
            aria-label="Próximo mês"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Grade Mensal */}
        <div className="xl:col-span-9 rounded-xl border border-[#222631] bg-[#14161B] overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[#222631] bg-[#101217]">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="px-3 py-2.5 text-center text-xs font-medium text-[#9CA3AF]"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[#222631]">
            {cells.map((dayNum, idx) => {
              if (!dayNum) {
                return <div key={`empty-${idx}`} className="min-h-[104px] bg-[#0E1014]" />;
              }
              const iso = formatIsoDay(dayNum);
              const dayPubs = state.publications.filter((p) => p.scheduledDate === iso);

              return (
                <div
                  key={iso}
                  onClick={() => setScheduledDate(iso)}
                  className={`min-h-[104px] p-2.5 cursor-pointer transition-colors ${
                    scheduledDate === iso ? 'bg-[#192030]' : 'hover:bg-[#181B22]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-medium text-[#D1D5DB] tabular-nums">
                      {dayNum}
                    </span>
                    {dayPubs.length > 0 && (
                      <span className="font-mono text-[10px] text-[#60A5FA] tabular-nums">
                        {dayPubs.length}
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 space-y-1">
                    {dayPubs.slice(0, 3).map((pub) => (
                      <div
                        key={pub.id}
                        className="truncate rounded-sm border border-[#262B37] bg-[#0D0F13] px-1.5 py-1 text-[11px] text-[#E5E7EB]"
                        title={`${pub.scheduledTime} · ${pub.platform} · ${pub.title}`}
                      >
                        <span className="font-mono text-[#60A5FA] mr-1">
                          {pub.scheduledTime}
                        </span>
                        <span>{pub.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Agendamento Rápido */}
        <form
          onSubmit={handleQuickSchedule}
          className="xl:col-span-3 space-y-4 rounded-xl border border-[#222631] bg-[#14161B] p-5 self-start"
        >
          <h3 className="font-display text-sm font-semibold text-white">
            Agendar no calendário
          </h3>
          <p className="text-xs text-[#9CA3AF]">
            Clique em um dia do calendário ou escolha a data abaixo.
          </p>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">Projeto</label>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">Data</label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-2.5 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">Horário</label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-2.5 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={state.projects.length === 0}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar ao calendário</span>
          </button>
        </form>
      </div>
    </div>
  );
};
