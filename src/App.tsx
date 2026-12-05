/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ChannelModal } from './components/modals/ChannelModal';
import { ProjectModal } from './components/modals/ProjectModal';
import { AnalyticsView } from './components/views/AnalyticsView';
import { AutoEditorView } from './components/views/AutoEditorView';
import { CalendarView } from './components/views/CalendarView';
import { ChannelProjectsView } from './components/views/ChannelProjectsView';
import { ChannelsView } from './components/views/ChannelsView';
import { CostsView } from './components/views/CostsView';
import { DashboardView } from './components/views/DashboardView';
import { ImageStudioView } from './components/views/ImageStudioView';
import { NichesView } from './components/views/NichesView';
import { ProjectDetailView } from './components/views/ProjectDetailView';
import { PublicationsView } from './components/views/PublicationsView';
import { ScriptsView } from './components/views/ScriptsView';
import { SettingsView } from './components/views/SettingsView';
import { TrendsView } from './components/views/TrendsView';
import { VideoStudioView } from './components/views/VideoStudioView';
import { StudioProvider, useStudio } from './context/StudioContext';

const MainWorkspace: React.FC = () => {
  const { activeSection, viewingChannelId, viewingProjectId } = useStudio();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const renderSection = () => {
    if (viewingProjectId) {
      return <ProjectDetailView projectId={viewingProjectId} />;
    }

    switch (activeSection) {
      case 'dashboard':
        return <DashboardView />;
      case 'channels':
        return viewingChannelId ? (
          <ChannelProjectsView channelId={viewingChannelId} />
        ) : (
          <ChannelsView />
        );
      case 'niches':
        return <NichesView />;
      case 'trends':
        return <TrendsView />;
      case 'scripts':
        return <ScriptsView />;
      case 'image-studio':
        return <ImageStudioView />;
      case 'video-studio':
        return <VideoStudioView />;
      case 'auto-editor':
        return <AutoEditorView />;
      case 'calendar':
        return <CalendarView />;
      case 'publications':
        return <PublicationsView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'costs':
        return <CostsView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="flex min-h-screen bg-[#0A0B0E] text-[#F3F4F6]">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <main className="flex-1 px-6 py-6">
          <div className="mx-auto max-w-[1440px]">{renderSection()}</div>
        </main>
      </div>

      <ChannelModal />
      <ProjectModal />
    </div>
  );
};

export default function App() {
  return (
    <StudioProvider>
      <MainWorkspace />
    </StudioProvider>
  );
}
