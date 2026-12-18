import { useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { CompareView } from './components/CompareView';
import { RoomViewport3D, type RoomViewportHandle } from './components/RoomViewport3D';
import { SavedSpacesView } from './components/SavedSpacesView';
import { SpecificationsView } from './components/SpecificationsView';
import { StudioDock } from './components/StudioDock';
import { UploadSpaceModal } from './components/UploadSpaceModal';
import { SAMPLE_SPACES, STYLE_DEFINITIONS } from './data/presets';
import type {
  CameraPreset,
  ConsultationBrief,
  FurnitureItem,
  FurnitureType,
  RoomBlueprint,
  SpaceProject,
  StyleId,
  TimeOfDay,
} from './types/studio';

type AppTab = 'studio' | 'compare' | 'specifications' | 'saved';

const STORAGE_PROJECTS_KEY = 'atelier_vane_projects_v1';
const STORAGE_BRIEFS_KEY = 'atelier_vane_briefs_v1';

function loadInitialProjects(): SpaceProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_PROJECTS_KEY);
    if (raw) {
      const userProjects = JSON.parse(raw) as SpaceProject[];
      if (Array.isArray(userProjects)) {
        const cleaned = userProjects.filter((p) => !p.isSample);
        return [...cleaned, ...SAMPLE_SPACES];
      }
    }
  } catch {
    // Ignore malformed localStorage
  }
  return SAMPLE_SPACES;
}

function loadInitialBriefs(): ConsultationBrief[] {
  try {
    const raw = localStorage.getItem(STORAGE_BRIEFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore malformed localStorage
  }
  return [];
}

export default function App() {
  const viewportRef = useRef<RoomViewportHandle | null>(null);

  const [projects, setProjects] = useState<SpaceProject[]>(loadInitialProjects);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => loadInitialProjects()[0].id
  );
  const [activeTab, setActiveTab] = useState<AppTab>('studio');
  const [uploadOpen, setUploadOpen] = useState(false);

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('perspective');
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [useStylePaletteOnShell, setUseStylePaletteOnShell] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const [mockupSnapshotUrl, setMockupSnapshotUrl] = useState<string | null>(null);
  const [isRestyling, setIsRestyling] = useState(false);
  const [restyleError, setRestyleError] = useState<string | null>(null);
  const [submittedBriefs, setSubmittedBriefs] = useState<ConsultationBrief[]>(loadInitialBriefs);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? SAMPLE_SPACES[0];
  const activeStyleDef = STYLE_DEFINITIONS[activeProject.activeStyle];

  // Persist user-uploaded spaces
  useEffect(() => {
    try {
      const userOnly = projects.filter((p) => !p.isSample);
      localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(userOnly));
    } catch {
      // Ignore quota errors on large base64 strings
    }
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BRIEFS_KEY, JSON.stringify(submittedBriefs));
    } catch {
      // Ignore storage errors
    }
  }, [submittedBriefs]);

  // Keyboard shortcut 'H' to hide/show studio dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        activeTab === 'studio' &&
        !uploadOpen &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      ) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, uploadOpen]);

  const updateActiveProject = (updater: (proj: SpaceProject) => SpaceProject) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? updater(p) : p))
    );
  };

  const handleOpenCompare = () => {
    const snap = viewportRef.current?.captureSnapshot();
    if (snap) setMockupSnapshotUrl(snap);
    setActiveTab('compare');
  };

  const handleSwitchTab = (tab: AppTab) => {
    if (tab === 'compare') {
      handleOpenCompare();
      return;
    }
    setActiveTab(tab);
  };

  const handleChangeStyle = (styleId: StyleId) => {
    const def = STYLE_DEFINITIONS[styleId];
    updateActiveProject((proj) => ({
      ...proj,
      activeStyle: styleId,
      blueprint: {
        ...proj.blueprint,
        furnitureLayout: proj.blueprint.furnitureLayout.map((item) => {
          let nextPrimary = item.primaryColor;
          let nextAccent = item.accentColor;
          if (item.type === 'sofa' || item.type === 'lounge_chair' || item.type === 'platform_bed') {
            nextPrimary = def.upholsteryColor;
            nextAccent = def.woodColor;
          } else if (item.type === 'credenza' || item.type === 'dining_table' || item.type === 'nightstand' || item.type === 'desk_set') {
            nextPrimary = def.woodColor;
            nextAccent = def.metalColor;
          } else if (item.type === 'coffee_table') {
            nextPrimary = def.stoneColor;
            nextAccent = def.accentColor;
          } else if (item.type === 'area_rug') {
            nextPrimary = def.rugColor;
            nextAccent = def.accentColor;
          }
          return { ...item, primaryColor: nextPrimary, accentColor: nextAccent };
        }),
      },
    }));
  };

  const handleUpdateItem = (itemId: string, patch: Partial<FurnitureItem>) => {
    updateActiveProject((proj) => ({
      ...proj,
      blueprint: {
        ...proj.blueprint,
        furnitureLayout: proj.blueprint.furnitureLayout.map((item) =>
          item.id === itemId ? { ...item, ...patch } : item
        ),
      },
    }));
  };

  const handleAddFurniture = (type: FurnitureType) => {
    const def = STYLE_DEFINITIONS[activeProject.activeStyle];
    const id = `added-${type}-${Date.now()}`;
    const templateMap: Record<
      'lounge_chair' | 'floor_lamp' | 'indoor_plant',
      Omit<FurnitureItem, 'id'>
    > = {
      lounge_chair: {
        type: 'lounge_chair',
        label: 'Sled Lounge Armchair',
        x: 1.1,
        z: 0.9,
        rotationY: -0.6,
        scale: 1,
        primaryColor: def.upholsteryColor,
        accentColor: def.metalColor,
        materialNote: 'Textured bouclé with matte metal sled frame',
        dimensionsLabel: '0.78m × 0.82m × 0.74m',
        estimatedPrice: 1850,
        visible: true,
      },
      floor_lamp: {
        type: 'floor_lamp',
        label: 'Arched Atelier Floor Lamp',
        x: -1.4,
        z: 1.1,
        rotationY: 0.4,
        scale: 1,
        primaryColor: def.metalColor,
        accentColor: '#F2EDE2',
        materialNote: 'Turned stone base with linen diffuser',
        dimensionsLabel: '0.45m × 1.98m',
        estimatedPrice: 840,
        visible: true,
      },
      indoor_plant: {
        type: 'indoor_plant',
        label: 'Olive Tree in Limestone Planter',
        x: 1.6,
        z: -1.6,
        rotationY: 0,
        scale: 1,
        primaryColor: '#546652',
        accentColor: def.stoneColor,
        materialNote: 'Hand-thrown fluted limestone vessel',
        dimensionsLabel: '0.75m × 1.95m',
        estimatedPrice: 680,
        visible: true,
      },
    };
    const newItem: FurnitureItem = {
      id,
      ...(templateMap[type as 'lounge_chair' | 'floor_lamp' | 'indoor_plant'] ??
        templateMap.lounge_chair),
    };
    updateActiveProject((proj) => ({
      ...proj,
      blueprint: {
        ...proj.blueprint,
        furnitureLayout: [...proj.blueprint.furnitureLayout, newItem],
      },
    }));
    setSelectedItemId(id);
  };

  const handleExportSnapshot = () => {
    const snap = viewportRef.current?.captureSnapshot();
    if (!snap) return;
    const link = document.createElement('a');
    link.href = snap;
    link.download = `${activeProject.name.toLowerCase().replace(/\s+/g, '-')}-3d-mockup.jpg`;
    link.click();
  };

  const handleRestyleWithAI = async (notes: string) => {
    setIsRestyling(true);
    setRestyleError(null);
    try {
      const response = await fetch('/api/restyle-space', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blueprint: activeProject.blueprint,
          styleName: STYLE_DEFINITIONS[activeProject.activeStyle].name,
          clientNotes: notes.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Could not re-curate room layout.');
      }
      const nextBlueprint: RoomBlueprint = data.blueprint;
      updateActiveProject((proj) => ({
        ...proj,
        blueprint: nextBlueprint,
      }));
      setSelectedItemId(null);
    } catch (err: any) {
      setRestyleError(err?.message || 'Unable to re-curate layout right now.');
    } finally {
      setIsRestyling(false);
    }
  };

  const handleSpaceCreated = (newProject: SpaceProject) => {
    setProjects((prev) => [newProject, ...prev]);
    setActiveProjectId(newProject.id);
    setSelectedItemId(null);
    setCameraPreset('perspective');
    setActiveTab('studio');
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => {
      const remaining = prev.filter((p) => p.id !== id);
      if (activeProjectId === id && remaining.length > 0) {
        setActiveProjectId(remaining[0].id);
      }
      return remaining;
    });
  };

  const visiblePieceCount = activeProject.blueprint.furnitureLayout.filter((i) => i.visible).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F6F3] text-zinc-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="h-16 px-6 bg-white border-b border-zinc-200 flex items-center justify-between gap-8 shrink-0 z-30">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSwitchTab('studio')}
          className="font-serif text-2xl font-semibold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 text-left"
        >
          Atelier Vane
        </button>

        {/* Zone 2: 4 Single-line Navigation Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {(
            [
              { id: 'studio', label: '3D Studio' },
              { id: 'compare', label: 'Compare' },
              { id: 'specifications', label: 'Specifications' },
              { id: 'saved', label: 'Saved Spaces' },
            ] as const
          ).map((nav) => {
            const isActive = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => handleSwitchTab(nav.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  isActive
                    ? 'border-[#1E3A34] text-zinc-900'
                    : 'border-transparent text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary CTA Button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A34] rounded-lg hover:bg-[#172D28] transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Space</span>
          </button>
        </div>
      </header>

      {/* Mobile Nav Strip (under 768px) */}
      <div className="md:hidden flex items-center justify-around border-b border-zinc-200 bg-white px-2 py-2 text-xs font-medium">
        {(
          [
            { id: 'studio', label: 'Studio' },
            { id: 'compare', label: 'Compare' },
            { id: 'specifications', label: 'Specs' },
            { id: 'saved', label: 'Spaces' },
          ] as const
        ).map((nav) => (
          <button
            key={nav.id}
            type="button"
            onClick={() => handleSwitchTab(nav.id)}
            className={`px-3 py-1 rounded-md whitespace-nowrap ${
              activeTab === nav.id ? 'bg-zinc-900 text-white' : 'text-zinc-600'
            }`}
          >
            {nav.label}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <main className="flex-1 relative">
        {activeTab === 'studio' && (
          <div className="relative w-full h-[calc(100vh-64px)] overflow-hidden">
            <RoomViewport3D
              ref={viewportRef}
              blueprint={activeProject.blueprint}
              activeStyle={activeProject.activeStyle}
              timeOfDay={activeProject.timeOfDay}
              cameraPreset={cameraPreset}
              selectedItemId={selectedItemId}
              autoOrbit={autoOrbit}
              useStylePaletteOnShell={useStylePaletteOnShell}
              onSelectItem={setSelectedItemId}
              onUserCameraControl={() => setAutoOrbit(false)}
            />

            {/* Minimal Top-Left Room Spec Label (Solid surface, no backdrop-blur, zero pills) */}
            <div className="absolute top-4 left-4 z-10 pointer-events-auto bg-white/95 border border-zinc-200 rounded-xl px-4 py-2.5 shadow-sm max-w-[min(380px,88vw)]">
              <p className="font-serif text-lg font-medium text-zinc-900 leading-tight truncate">
                {activeProject.name}
              </p>
              <div className="flex items-center gap-2 text-xs text-zinc-500 mt-0.5 tabular-nums truncate">
                <span>
                  {activeProject.blueprint.dimensions.width.toFixed(1)}m ×{' '}
                  {activeProject.blueprint.dimensions.depth.toFixed(1)}m ×{' '}
                  {activeProject.blueprint.dimensions.height.toFixed(1)}m
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeStyleDef.name}</span>
                <span aria-hidden="true">·</span>
                <span>{visiblePieceCount} pieces</span>
              </div>
            </div>

            <StudioDock
              project={activeProject}
              allProjects={projects}
              collapsed={dockCollapsed}
              onToggleCollapse={() => setDockCollapsed((c) => !c)}
              cameraPreset={cameraPreset}
              onChangeCameraPreset={setCameraPreset}
              autoOrbit={autoOrbit}
              onToggleAutoOrbit={() => setAutoOrbit((a) => !a)}
              useStylePaletteOnShell={useStylePaletteOnShell}
              onToggleShellPalette={() => setUseStylePaletteOnShell((v) => !v)}
              selectedItemId={selectedItemId}
              onSelectItem={setSelectedItemId}
              onChangeStyle={handleChangeStyle}
              onChangeTimeOfDay={(tod: TimeOfDay) =>
                updateActiveProject((p) => ({ ...p, timeOfDay: tod }))
              }
              onUpdateItem={handleUpdateItem}
              onAddFurniture={handleAddFurniture}
              onSwitchProject={(id) => {
                setActiveProjectId(id);
                setSelectedItemId(null);
              }}
              onOpenUpload={() => setUploadOpen(true)}
              onOpenCompare={handleOpenCompare}
              onExportSnapshot={handleExportSnapshot}
              onRestyleWithAI={handleRestyleWithAI}
              isRestyling={isRestyling}
              restyleError={restyleError}
            />
          </div>
        )}

        {activeTab === 'compare' && (
          <CompareView
            project={activeProject}
            mockupSnapshotUrl={mockupSnapshotUrl}
            onReturnToStudio={() => setActiveTab('studio')}
          />
        )}

        {activeTab === 'specifications' && (
          <SpecificationsView
            project={activeProject}
            onToggleItemVisibility={(itemId) => {
              const target = activeProject.blueprint.furnitureLayout.find((i) => i.id === itemId);
              if (target) handleUpdateItem(itemId, { visible: !target.visible });
            }}
            onSubmitBrief={(brief) => setSubmittedBriefs((prev) => [brief, ...prev])}
            submittedBriefs={submittedBriefs}
          />
        )}

        {activeTab === 'saved' && (
          <SavedSpacesView
            projects={projects}
            activeProjectId={activeProject.id}
            onSelectProject={(id) => {
              setActiveProjectId(id);
              setSelectedItemId(null);
              setActiveTab('studio');
            }}
            onDeleteProject={handleDeleteProject}
            onOpenUpload={() => setUploadOpen(true)}
          />
        )}
      </main>

      <UploadSpaceModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSpaceCreated={handleSpaceCreated}
        onSelectSample={(sampleId) => {
          setActiveProjectId(sampleId);
          setSelectedItemId(null);
          setActiveTab('studio');
        }}
      />
    </div>
  );
}
