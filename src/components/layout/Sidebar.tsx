import React from 'react';
import {
  BarChart3,
  CalendarDays,
  Compass,
  FileText,
  Film,
  Flame,
  Image as ImageIcon,
  LayoutDashboard,
  Receipt,
  Send,
  Settings,
  SlidersHorizontal,
  Tv,
  X,
} from 'lucide-react';
import { STUDIO_ASSETS } from '../../data/demoData';
import { useStudio } from '../../context/StudioContext';
import { NavSection } from '../../types/studio';

export interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'channels', label: 'Meus canais', icon: Tv },
  { id: 'niches', label: 'Descobrir nichos', icon: Compass },
  { id: 'trends', label: 'Pesquisa de tendências', icon: Flame },
  { id: 'scripts', label: 'Criar roteiro', icon: FileText },
  { id: 'image-studio', label: 'Estúdio de imagens', icon: ImageIcon },
  { id: 'video-studio', label: 'Estúdio de vídeos', icon: Film },
  { id: 'auto-editor', label: 'Editor automático', icon: SlidersHorizontal },
  { id: 'calendar', label: 'Calendário editorial', icon: CalendarDays },
  { id: 'publications', label: 'Publicações', icon: Send },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'costs', label: 'Custos', icon: Receipt },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { activeSection, setActiveSection, state } = useStudio();
  const [avatarError, setAvatarError] = React.useState(false);

  const handleSelect = (id: NavSection) => {
    setActiveSection(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[264px] shrink-0 flex-col border-r border-[#20242E] bg-[#0E1015] transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Cabeçalho da Marca */}
        <div className="flex h-16 items-center justify-between border-b border-[#20242E] px-5">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-md"
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 28 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="28" height="28" rx="6" fill="#172033" />
              <rect x="0.5" y="0.5" width="27" height="27" rx="5.5" stroke="#2563EB" strokeOpacity="0.45" />
              <path d="M8.5 9.5L14 19.5L19.5 9.5" stroke="#3B82F6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="14" cy="9.5" r="1.4" fill="#93C5FD" />
            </svg>
            <span className="font-display text-[15px] font-semibold tracking-tight text-white whitespace-nowrap">
              VISION LAB AI
            </span>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1.5 text-[#9CA3AF] hover:bg-[#191D26] hover:text-white lg:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Lista de Navegação (13 itens) */}
        <nav
          aria-label="Menu principal"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13.5px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                  isActive
                    ? 'bg-[#2563EB]/14 text-white'
                    : 'text-[#9CA3AF] hover:bg-[#161922] hover:text-[#E5E7EB]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    isActive ? 'text-[#3B82F6]' : 'text-[#6B7280] group-hover:text-[#9CA3AF]'
                  }`}
                />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Perfil do Estúdio Local */}
        <div className="border-t border-[#20242E] p-4">
          <button
            type="button"
            onClick={() => handleSelect('settings')}
            className="flex w-full items-center gap-3 rounded-lg p-1.5 text-left transition-colors hover:bg-[#161922] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
          >
            {avatarError ? (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1D2433] text-xs font-semibold text-[#93C5FD]">
                {state.settings.producerName.slice(0, 2).toUpperCase()}
              </div>
            ) : (
              <img
                src={STUDIO_ASSETS.directorAvatar}
                alt={state.settings.producerName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="h-9 w-9 shrink-0 rounded-lg object-cover border border-[#242833]"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[#F3F4F6]">
                {state.settings.producerName}
              </p>
              <p className="truncate text-xs text-[#6B7280]">
                {state.settings.workspaceName}
              </p>
            </div>
          </button>
        </div>
      </aside>
    </>
  );
};
