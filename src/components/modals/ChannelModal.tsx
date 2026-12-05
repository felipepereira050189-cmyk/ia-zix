import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ChannelFormInput, useStudio } from '../../context/StudioContext';
import { Platform } from '../../types/studio';

const PLATFORMS: Platform[] = ['YouTube', 'TikTok', 'YouTube & TikTok'];
const LANGUAGES = [
  'Português (BR)',
  'Inglês (US)',
  'Espanhol (LATAM)',
  'Português (PT)',
  'Francês',
];
const FREQUENCIES = [
  'Diário',
  '5x por semana',
  '3x por semana',
  '2x por semana',
  'Semanal',
  'Quinzenal',
];

export const ChannelModal: React.FC = () => {
  const {
    channelModalOpen,
    editingChannel,
    channelPrefill,
    closeChannelModal,
    saveChannel,
    state,
  } = useStudio();

  const [form, setForm] = useState<ChannelFormInput>({
    name: '',
    niche: '',
    language: state.settings.defaultLanguage,
    country: state.settings.defaultCountry,
    description: '',
    platform: 'YouTube',
    frequency: '3x por semana',
  });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!channelModalOpen) return;
    setError('');
    if (editingChannel) {
      setForm({
        name: editingChannel.name,
        niche: editingChannel.niche,
        language: editingChannel.language,
        country: editingChannel.country,
        description: editingChannel.description,
        platform: editingChannel.platform,
        frequency: editingChannel.frequency,
      });
    } else {
      setForm({
        name: channelPrefill?.name ?? '',
        niche: channelPrefill?.niche ?? '',
        language: channelPrefill?.language ?? state.settings.defaultLanguage,
        country: channelPrefill?.country ?? state.settings.defaultCountry,
        description: channelPrefill?.description ?? '',
        platform: channelPrefill?.platform ?? 'YouTube',
        frequency: channelPrefill?.frequency ?? '3x por semana',
      });
    }
  }, [channelModalOpen, editingChannel, channelPrefill, state.settings]);

  if (!channelModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.niche.trim()) {
      setError('Preencha pelo menos o nome do canal e o nicho.');
      return;
    }
    saveChannel(
      {
        ...form,
        name: form.name.trim(),
        niche: form.niche.trim(),
        country: form.country.trim() || 'Brasil',
        description: form.description.trim(),
      },
      editingChannel?.id
    );
    closeChannelModal();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="channel-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-[#262B37] bg-[#14161B] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#222631] px-6 py-4">
          <h2 id="channel-modal-title" className="font-display text-base font-semibold text-white">
            {editingChannel ? 'Editar canal' : 'Adicionar canal'}
          </h2>
          <button
            type="button"
            onClick={closeChannelModal}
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Nome do canal *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Ex.: Radar Tech BR"
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Nicho principal *
              </label>
              <input
                type="text"
                value={form.niche}
                onChange={(e) => setForm((f) => ({ ...f, niche: e.target.value }))}
                placeholder="Ex.: Tecnologia e Engenharia"
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Plataforma
              </label>
              <select
                value={form.platform}
                onChange={(e) => setForm((f) => ({ ...f, platform: e.target.value as Platform }))}
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Frequência de publicação
              </label>
              <select
                value={form.frequency}
                onChange={(e) => setForm((f) => ({ ...f, frequency: e.target.value }))}
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
              >
                {FREQUENCIES.map((freq) => (
                  <option key={freq} value={freq}>
                    {freq}
                  </option>
                ))}
              </select>
            </div>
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
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">País</label>
              <input
                type="text"
                value={form.country}
                onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
                placeholder="Ex.: Brasil"
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
              Descrição editorial do canal
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Descreva o posicionamento, público-alvo e estilo dos vídeos deste canal."
              className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#222631] pt-4">
            <button
              type="button"
              onClick={closeChannelModal}
              className="rounded-lg border border-[#262B37] bg-[#181B22] px-4 py-2 text-xs font-medium text-[#D1D5DB] hover:bg-[#1F232C]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
            >
              {editingChannel ? 'Salvar alterações' : 'Cadastrar canal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
