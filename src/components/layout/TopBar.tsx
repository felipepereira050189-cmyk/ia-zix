import React from 'react';
import { Menu, Plus, Tv } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { NAV_ITEMS } from './Sidebar';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu }) => {
  const {
    state,
    activeSection,
    viewingChannelId,
    viewingProjectId,
    openChannelModal,
    openProjectModal,
  } = useStudio();
  const currentItem = NAV_ITEMS.find((item) => item.id === activeSection);
  const viewingChannel = viewingChannelId
    ? state.channels.find((c) => c.id === viewingChannelId)
    : null;
  const viewingProject = viewingProjectId
    ? state.projects.find((p) => p.id === viewingProjectId)
    : null;

  const pageTitle = viewingProject
    ? viewingProject.title
    : activeSection === 'channels' && viewingChannel
    ? `Meus canais · ${viewingChannel.name}`
    : currentItem?.label ?? 'Dashboard';

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-6 border-b border-[#20242E] bg-[#0A0B0E]/95 px-6 backdrop-blur-sm">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg border border-[#242833] bg-[#14161B] p-2 text-[#D1D5DB] hover:bg-[#1B1E26] hover:text-white lg:hidden"
          aria-label="Abrir menu lateral"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden text-[#6B7280] sm:inline whitespace-nowrap">VISION LAB AI</span>
          <span className="hidden text-[#4B5563] sm:inline" aria-hidden="true">/</span>
          <h1 className="font-display truncate text-base font-semibold text-[#F3F4F6]">
            {pageTitle}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={() => openChannelModal(null)}
          className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[#262B37] bg-[#14161B] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] transition-colors hover:border-[#343B4C] hover:bg-[#1A1D25] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
        >
          <Tv className="h-3.5 w-3.5 text-[#9CA3AF]" />
          <span>Adicionar canal</span>
        </button>

        <button
          type="button"
          onClick={() => openProjectModal(null)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Novo projeto</span>
        </button>
      </div>
    </header>
  );
};
