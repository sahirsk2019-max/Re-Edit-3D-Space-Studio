import { useState } from 'react';
import { ArrowLeftRight, Columns2, Eye } from 'lucide-react';
import { STYLE_DEFINITIONS } from '../data/presets';
import type { SpaceProject } from '../types/studio';

interface CompareViewProps {
  project: SpaceProject;
  mockupSnapshotUrl: string | null;
  onReturnToStudio: () => void;
}

export function CompareView({
  project,
  mockupSnapshotUrl,
  onReturnToStudio,
}: CompareViewProps) {
  const [splitPercent, setSplitPercent] = useState(52);
  const [mode, setMode] = useState<'curtain' | 'side_by_side'>('curtain');
  const styleDef = STYLE_DEFINITIONS[project.activeStyle];
  const { width, depth, height } = project.blueprint.dimensions;
  const areaSqM = (width * depth).toFixed(1);
  const areaSqFt = Math.round(width * depth * 10.7639);

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <p className="text-xs text-zinc-500 mb-1">
            Before &amp; After Spatial Comparison · {styleDef.name}
          </p>
          <h1 className="font-serif text-3xl md:text-4xl font-medium text-zinc-900">
            {project.name}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('curtain')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'curtain'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Split Curtain</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('side_by_side')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'side_by_side'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>Side by Side</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onReturnToStudio}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A34] rounded-lg hover:bg-[#172D28] transition-colors whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Inspect in 3D</span>
          </button>
        </div>
      </div>

      {mode === 'curtain' ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
          <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-zinc-100 select-none">
            {/* Base layer: 3D Mockup Snapshot */}
            {mockupSnapshotUrl ? (
              <img
                src={mockupSnapshotUrl}
                alt={`3D interior mockup of ${project.name}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-zinc-100 text-zinc-500 text-sm">
                Open 3D Studio to capture live mockup angle
              </div>
            )}

            {/* Clipped top layer: Original Blank Space */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
            >
              <img
                src={project.sourceImageUrl}
                alt={`Original blank space of ${project.name}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            {/* Divider Line */}
            <div
              className="absolute inset-y-0 w-0.5 bg-white shadow-md pointer-events-none"
              style={{ left: `${splitPercent}%` }}
            >
              <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white border border-zinc-300 shadow flex items-center justify-center text-zinc-800">
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Subtle labels */}
            <span className="absolute top-3 left-3 px-2.5 py-1 text-xs font-medium bg-black/65 text-white rounded-md">
              Original Blank Space
            </span>
            <span className="absolute top-3 right-3 px-2.5 py-1 text-xs font-medium bg-[#1E3A34]/90 text-white rounded-md">
              3D Design Mockup
            </span>
          </div>

          <div className="flex items-center gap-4 px-2">
            <span className="text-xs text-zinc-500 whitespace-nowrap">Blank Space</span>
            <input
              type="range"
              min={5}
              max={95}
              value={splitPercent}
              onChange={(e) => setSplitPercent(Number(e.target.value))}
              aria-label="Comparison split slider"
              className="w-full accent-[#1E3A34]"
            />
            <span className="text-xs text-zinc-500 whitespace-nowrap">3D Mockup</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
            <div className="aspect-video w-full rounded-xl overflow-hidden bg-zinc-100">
              <img
                src={project.sourceImageUrl}
                alt={`Original blank space of ${project.name}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <p className="text-xs font-medium text-zinc-900">01. Client Uploaded Blank Space</p>
            <p className="text-xs text-zinc-500">
              Source architectural envelope prior to furnishing and lighting curation.
            </p>
          </div>
          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
            <div className="aspect-video w-full rounded-xl overflow-hidden bg-zinc-100">
              {mockupSnapshotUrl ? (
                <img
                  src={mockupSnapshotUrl}
                  alt={`3D interior mockup of ${project.name}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-zinc-500 text-sm">
                  Open 3D Studio to capture snapshot
                </div>
              )}
            </div>
            <p className="text-xs font-medium text-zinc-900">02. Atelier Vane 3D Spatial Mockup</p>
            <p className="text-xs text-zinc-500">
              Configured in {styleDef.name} with {project.blueprint.furnitureLayout.filter((f) => f.visible).length} curated pieces.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-2xl font-medium text-zinc-900">
            Architectural Rationale
          </h2>
          <p className="text-sm text-zinc-700 leading-relaxed">
            {project.blueprint.designRationale}
          </p>
          <div className="border-t border-zinc-200 pt-4 space-y-2.5">
            {project.blueprint.architecturalNotes.map((note, idx) => (
              <div key={idx} className="flex items-start gap-3 text-xs text-zinc-600">
                <span className="font-mono text-zinc-400 tabular-nums mt-0.5">
                  0{idx + 1}.
                </span>
                <span className="leading-relaxed">{note}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 flex flex-col justify-between space-y-4">
          <h2 className="font-serif text-2xl font-medium text-zinc-900">
            Detected Spatial Envelope
          </h2>
          <div className="divide-y divide-zinc-200 text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-500">Dimensions (W × D × H)</span>
              <span className="font-mono text-zinc-900 tabular-nums">
                {width.toFixed(1)}m × {depth.toFixed(1)}m × {height.toFixed(1)}m
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-500">Floor Footprint</span>
              <span className="font-mono text-zinc-900 tabular-nums">
                {areaSqM} m² ({areaSqFt} sq ft)
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-500">Primary Daylight Wall</span>
              <span className="text-zinc-900 capitalize">
                {project.blueprint.lighting.naturalDirection} Elevation
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-zinc-500">Glazing &amp; Openings</span>
              <span className="font-mono text-zinc-900 tabular-nums">
                {project.blueprint.architecture.windows.length} Windows / {project.blueprint.architecture.doorways.length} Doors
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
