import { useState } from 'react';
import {
  ArrowLeftRight,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RotateCw,
  Sun,
  Upload,
} from 'lucide-react';
import { STYLE_DEFINITIONS } from '../data/presets';
import type {
  CameraPreset,
  FurnitureItem,
  FurnitureType,
  SpaceProject,
  StyleId,
  TimeOfDay,
} from '../types/studio';

export type DockTab = 'style' | 'furnish' | 'camera' | 'blank';

interface StudioDockProps {
  project: SpaceProject;
  allProjects: SpaceProject[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  cameraPreset: CameraPreset;
  onChangeCameraPreset: (preset: CameraPreset) => void;
  autoOrbit: boolean;
  onToggleAutoOrbit: () => void;
  useStylePaletteOnShell: boolean;
  onToggleShellPalette: () => void;
  selectedItemId: string | null;
  onSelectItem: (id: string | null) => void;
  onChangeStyle: (style: StyleId) => void;
  onChangeTimeOfDay: (tod: TimeOfDay) => void;
  onUpdateItem: (itemId: string, patch: Partial<FurnitureItem>) => void;
  onAddFurniture: (type: FurnitureType) => void;
  onSwitchProject: (id: string) => void;
  onOpenUpload: () => void;
  onOpenCompare: () => void;
  onExportSnapshot: () => void;
  onRestyleWithAI: (notes: string) => Promise<void>;
  isRestyling: boolean;
  restyleError: string | null;
}

const FINISH_SWATCHES = [
  { label: 'Chalk Linen', hex: '#E5E0D8' },
  { label: 'Oatmeal Wool', hex: '#CFC8BC' },
  { label: 'White Oak', hex: '#C8A986' },
  { label: 'Smoked Walnut', hex: '#5D402C' },
  { label: 'Cognac Leather', hex: '#8E5434' },
  { label: 'Sage Olive', hex: '#556658' },
  { label: 'Charcoal Slate', hex: '#2E3130' },
];

export function StudioDock({
  project,
  allProjects,
  collapsed,
  onToggleCollapse,
  cameraPreset,
  onChangeCameraPreset,
  autoOrbit,
  onToggleAutoOrbit,
  useStylePaletteOnShell,
  onToggleShellPalette,
  selectedItemId,
  onSelectItem,
  onChangeStyle,
  onChangeTimeOfDay,
  onUpdateItem,
  onAddFurniture,
  onSwitchProject,
  onOpenUpload,
  onOpenCompare,
  onExportSnapshot,
  onRestyleWithAI,
  isRestyling,
  restyleError,
}: StudioDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('style');
  const [restyleNote, setRestyleNote] = useState('');

  const selectedItem = project.blueprint.furnitureLayout.find((i) => i.id === selectedItemId) ?? null;

  const halfW = project.blueprint.dimensions.width / 2 - 0.5;
  const halfD = project.blueprint.dimensions.depth / 2 - 0.5;

  const nudgeItem = (dx: number, dz: number) => {
    if (!selectedItem) return;
    const nextX = Math.max(-halfW, Math.min(halfW, Number((selectedItem.x + dx).toFixed(2))));
    const nextZ = Math.max(-halfD, Math.min(halfD, Number((selectedItem.z + dz).toFixed(2))));
    onUpdateItem(selectedItem.id, { x: nextX, z: nextZ });
  };

  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(940px,94vw)] transition-transform duration-200 ease-out ${
        collapsed ? 'translate-y-[calc(100%-24px)]' : 'translate-y-0'
      }`}
    >
      {/* Top Collapse Toggle Tab */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-medium text-zinc-700 bg-white border border-b-0 border-zinc-200 rounded-t-xl shadow-sm hover:text-zinc-900 transition-colors whitespace-nowrap"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Main Dock Panel (Solid surface over WebGL, no backdrop-blur) */}
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-lg px-4 py-3 space-y-3">
        {/* Dock Tab Bar + Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-2.5">
          <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
            {(
              [
                { id: 'style', label: 'Style & Space' },
                { id: 'furnish', label: 'Furnish & Edit' },
                { id: 'camera', label: 'Camera & Light' },
                { id: 'blank', label: 'Blank Photo' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={project.id}
              onChange={(e) => onSwitchProject(e.target.value)}
              aria-label="Switch active space"
              className="px-2.5 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 max-w-[200px] truncate focus:outline-none focus:ring-2 focus:ring-[#1E3A34]"
            >
              {allProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A34] rounded-lg hover:bg-[#172D28] transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Blank Room</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Style & Space */}
        {activeTab === 'style' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {Object.values(STYLE_DEFINITIONS).map((style) => {
                const active = project.activeStyle === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => onChangeStyle(style.id)}
                    className={`text-left p-2.5 rounded-xl border transition-colors ${
                      active
                        ? 'border-[#1E3A34] bg-[#1E3A34]/5'
                        : 'border-zinc-200 hover:border-zinc-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-1 mb-1.5">
                      {style.paletteSwatches.map((hex) => (
                        <span
                          key={hex}
                          className="w-3.5 h-3.5 rounded-sm border border-black/10"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <p className="text-xs font-medium text-zinc-900 truncate">{style.name}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleShellPalette}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    useStylePaletteOnShell
                      ? 'border-[#1E3A34] bg-[#1E3A34]/10 text-[#1E3A34]'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:text-zinc-900'
                  }`}
                >
                  {useStylePaletteOnShell ? 'Walls: Style Repaint' : 'Walls: Original Photo Tone'}
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onRestyleWithAI(restyleNote);
                }}
                className="flex-1 min-w-[260px] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={restyleNote}
                  onChange={(e) => setRestyleNote(e.target.value)}
                  disabled={isRestyling}
                  placeholder="Optional custom request (e.g., Add reading nook by window)..."
                  className="flex-1 px-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A34]"
                />
                <button
                  type="submit"
                  disabled={isRestyling}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {isRestyling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isRestyling ? 'Updating...' : 'Re-Curate Layout'}</span>
                </button>
              </form>
            </div>

            {restyleError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">
                {restyleError}
              </p>
            )}
          </div>
        )}

        {/* Tab 2: Furnish & Edit */}
        {activeTab === 'furnish' && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {project.blueprint.furnitureLayout.map((item) => {
                const isSelected = item.id === selectedItemId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectItem(isSelected ? null : item.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border-[#1E3A34] bg-[#1E3A34] text-white'
                        : item.visible
                        ? 'border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-zinc-300'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-400 line-through'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {selectedItem ? (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-zinc-100">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-zinc-500 mr-1">Move:</span>
                  <button
                    type="button"
                    onClick={() => nudgeItem(-0.25, 0)}
                    className="px-2 py-1 text-xs font-mono bg-zinc-100 hover:bg-zinc-200 rounded"
                  >
                    Left
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeItem(0.25, 0)}
                    className="px-2 py-1 text-xs font-mono bg-zinc-100 hover:bg-zinc-200 rounded"
                  >
                    Right
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeItem(0, -0.25)}
                    className="px-2 py-1 text-xs font-mono bg-zinc-100 hover:bg-zinc-200 rounded"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeItem(0, 0.25)}
                    className="px-2 py-1 text-xs font-mono bg-zinc-100 hover:bg-zinc-200 rounded"
                  >
                    Fwd
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateItem(selectedItem.id, {
                        rotationY: selectedItem.rotationY + Math.PI / 4,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-zinc-100 hover:bg-zinc-200 rounded ml-1"
                  >
                    <RotateCw className="w-3 h-3" />
                    <span>45°</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-zinc-500 mr-1">Finish:</span>
                  {FINISH_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.label}
                      onClick={() =>
                        onUpdateItem(selectedItem.id, { primaryColor: swatch.hex })
                      }
                      className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                        selectedItem.primaryColor.toLowerCase() === swatch.hex.toLowerCase()
                          ? 'ring-2 ring-[#1E3A34] ring-offset-1 border-white'
                          : 'border-zinc-300'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                      aria-label={`Apply ${swatch.label} finish`}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateItem(selectedItem.id, { visible: !selectedItem.visible })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded ml-2 whitespace-nowrap"
                  >
                    {selectedItem.visible ? (
                      <>
                        <EyeOff className="w-3 h-3" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" />
                        <span>Show</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-zinc-100">
                <p className="text-xs text-zinc-500">
                  Click any piece in the 3D mockup or above to reposition, rotate, or swap its finish.
                </p>
                <div className="flex items-center gap-2">
                  {(
                    [
                      { type: 'lounge_chair', label: 'Add Lounge Chair' },
                      { type: 'floor_lamp', label: 'Add Floor Lamp' },
                      { type: 'indoor_plant', label: 'Add Olive Tree' },
                    ] as const
                  ).map((add) => (
                    <button
                      key={add.type}
                      type="button"
                      onClick={() => onAddFurniture(add.type)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{add.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Camera & Light */}
        {activeTab === 'camera' && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs text-zinc-500 mr-1">
                <Camera className="w-3.5 h-3.5" />
                <span>View:</span>
              </span>
              {(
                [
                  { id: 'perspective', label: 'Eye-Level' },
                  { id: 'corner', label: 'Corner Panorama' },
                  { id: 'topdown', label: 'Top-Down Plan' },
                  { id: 'detail', label: 'Center Detail' },
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onChangeCameraPreset(cam.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    cameraPreset === cam.id
                      ? 'border-[#1E3A34] bg-[#1E3A34] text-white'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:text-zinc-900'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs text-zinc-500 mr-1">
                <Sun className="w-3.5 h-3.5" />
                <span>Daylight:</span>
              </span>
              {(
                [
                  { id: 'morning', label: 'Morning' },
                  { id: 'afternoon', label: 'Golden Hour' },
                  { id: 'evening', label: 'Evening Lamps' },
                ] as const
              ).map((tod) => (
                <button
                  key={tod.id}
                  type="button"
                  onClick={() => onChangeTimeOfDay(tod.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    project.timeOfDay === tod.id
                      ? 'border-[#1E3A34] bg-[#1E3A34]/10 text-[#1E3A34]'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:text-zinc-900'
                  }`}
                >
                  {tod.label}
                </button>
              ))}

              <button
                type="button"
                onClick={onToggleAutoOrbit}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ml-1 ${
                  autoOrbit
                    ? 'border-[#1E3A34] bg-[#1E3A34] text-white'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:text-zinc-900'
                }`}
              >
                {autoOrbit ? 'Orbiting' : 'Auto-Orbit'}
              </button>

              <button
                type="button"
                onClick={onExportSnapshot}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save PNG</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 4: Blank Photo Reference */}
        {activeTab === 'blank' && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-28 aspect-video rounded-lg overflow-hidden border border-zinc-200 bg-zinc-100 shrink-0">
                <img
                  src={project.sourceImageUrl}
                  alt={`Original blank room for ${project.name}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="max-w-md space-y-1">
                <p className="text-xs font-medium text-zinc-900">
                  Original Uploaded Blank Space · {project.blueprint.dimensions.width.toFixed(1)}m ×{' '}
                  {project.blueprint.dimensions.depth.toFixed(1)}m
                </p>
                <p className="text-xs text-zinc-500 line-clamp-2">
                  {project.blueprint.designRationale}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A34] rounded-lg hover:bg-[#172D28] transition-colors whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Open Full Before / After Split</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
