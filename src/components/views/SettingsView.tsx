import React, { useRef, useState } from 'react';
import { Check, Download, RotateCcw, Upload } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { storageService } from '../../services/storageService';
import { StudioSettings } from '../../types/studio';

export const SettingsView: React.FC = () => {
  const { state, updateSettings, resetDemoData, importBackup } = useStudio();
  const [form, setForm] = useState<StudioSettings>(state.settings);
  const [saved, setSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [backupMessage, setBackupMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleExport = () => {
    const json = storageService.exportBackupJSON(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vision-lab-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage('Backup JSON exportado.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = importBackup(text);
    setBackupMessage(
      ok
        ? 'Backup importado e salvo localmente com sucesso.'
        : 'Arquivo inválido. Selecione um backup JSON exportado pelo VISION LAB AI.'
    );
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-white">Configurações</h2>
        <p className="mt-0.5 text-xs text-[#9CA3AF]">
          Preferências do workspace, padrões de idioma e gerenciamento de backup local
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 space-y-4 rounded-xl border border-[#222631] bg-[#14161B] p-6"
        >
          <h3 className="font-display text-base font-semibold text-white">
            Preferências do estúdio
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Nome do workspace
              </label>
              <input
                type="text"
                value={form.workspaceName}
                onChange={(e) => setForm((f) => ({ ...f, workspaceName: e.target.value }))}
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Responsável pela produção
              </label>
              <input
                type="text"
                value={form.producerName}
                onChange={(e) => setForm((f) => ({ ...f, producerName: e.target.value }))}
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                Idioma padrão dos novos canais
              </label>
              <select
                value={form.defaultLanguage}
                onChange={(e) => setForm((f) => ({ ...f, defaultLanguage: e.target.value }))}
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
              >
                <option value="Português (BR)">Português (BR)</option>
                <option value="Inglês (US)">Inglês (US)</option>
                <option value="Espanhol (LATAM)">Espanhol (LATAM)</option>
                <option value="Português (PT)">Português (PT)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                País padrão
              </label>
              <input
                type="text"
                value={form.defaultCountry}
                onChange={(e) => setForm((f) => ({ ...f, defaultCountry: e.target.value }))}
                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
              Fuso horário de referência
            </label>
            <input
              type="text"
              value={form.timezone}
              onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
              className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <label className="flex items-center justify-between gap-4 rounded-lg border border-[#222631] bg-[#0D0F13] px-4 py-3 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#F3F4F6]">
                Exibir aviso de ambiente demonstrativo no Dashboard
              </span>
              <span className="text-xs text-[#6B7280]">
                Mantém visível a identificação de dados locais de exemplo
              </span>
            </div>
            <input
              type="checkbox"
              checked={form.showDemoWatermarkNotice}
              onChange={(e) =>
                setForm((f) => ({ ...f, showDemoWatermarkNotice: e.target.checked }))
              }
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>

          <div className="flex items-center justify-between border-t border-[#222631] pt-4">
            <span className="text-xs text-[#6B7280]">
              {saved ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                  Configurações salvas
                </span>
              ) : (
                'Persistência local ativa'
              )}
            </span>
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
            >
              Salvar preferências
            </button>
          </div>
        </form>

        <aside className="xl:col-span-5 space-y-4">
          <div className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">
              Dados locais e backup
            </h3>
            <p className="text-xs leading-relaxed text-[#9CA3AF]">
              Os canais, projetos, roteiros e agendamentos ficam armazenados localmente no navegador. Exporte um arquivo JSON para manter uma cópia de segurança.
            </p>

            {backupMessage && (
              <div className="rounded-lg border border-[#262B37] bg-[#0D0F13] px-3.5 py-2.5 text-xs text-[#E5E7EB]">
                {backupMessage}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 rounded-lg border border-[#262B37] bg-[#181B22] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] hover:bg-[#1E222B]"
              >
                <Download className="h-3.5 w-3.5 text-[#3B82F6]" />
                <span>Exportar backup JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#262B37] bg-[#181B22] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] hover:bg-[#1E222B]"
              >
                <Upload className="h-3.5 w-3.5 text-[#3B82F6]" />
                <span>Importar backup</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>

            <div className="border-t border-[#222631] pt-4">
              {confirmReset ? (
                <div className="space-y-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3.5 text-xs">
                  <p className="text-red-200">
                    Deseja restaurar os dados iniciais de demonstração? Os registros criados localmente serão substituídos.
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setConfirmReset(false);
                        setBackupMessage('Dados de demonstração restaurados.');
                      }}
                      className="font-semibold text-red-400 hover:text-red-300"
                    >
                      Confirmar restauração
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="text-[#D1D5DB] hover:text-white"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#9CA3AF] hover:text-red-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restaurar dados de demonstração iniciais</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#222631] bg-[#14161B] p-6">
            <h3 className="font-display text-sm font-semibold text-white">
              Conectores e variáveis de ambiente
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">
              As chaves de APIs externas (Gemini pago, Runway, Kling, Luma e ElevenLabs) são lidas exclusivamente no servidor via variáveis de ambiente. Os fluxos gratuitos (Storyboard, narração Gemini TTS, legendas SRT, thumbnails PNG e montagem MP4 via FFmpeg) operam diretamente sem cobrança adicional.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
