import { ArrowUpRight, Trash2, Upload } from 'lucide-react';
import { STYLE_DEFINITIONS } from '../data/presets';
import type { SpaceProject } from '../types/studio';

interface SavedSpacesViewProps {
  projects: SpaceProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onOpenUpload: () => void;
}

export function SavedSpacesView({
  projects,
  activeProjectId,
  onSelectProject,
  onDeleteProject,
  onOpenUpload,
}: SavedSpacesViewProps) {
  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <p className="text-xs text-zinc-500 mb-1">
            Client Portfolio · {projects.length} Spaces
          </p>
          <h1 className="font-serif text-3xl md:text-4xl font-medium text-zinc-900">
            Saved &amp; Sample Spaces
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A34] rounded-lg hover:bg-[#172D28] transition-colors whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload New Blank Space</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projects.map((project) => {
          const isActive = project.id === activeProjectId;
          const styleDef = STYLE_DEFINITIONS[project.activeStyle];
          const visibleCount = project.blueprint.furnitureLayout.filter((i) => i.visible).length;

          return (
            <div
              key={project.id}
              className={`bg-white border rounded-2xl overflow-hidden flex flex-col justify-between transition-colors ${
                isActive ? 'border-[#1E3A34] ring-1 ring-[#1E3A34]' : 'border-zinc-200 hover:border-zinc-300'
              }`}
            >
              <div>
                <div className="relative aspect-video w-full bg-zinc-100 overflow-hidden">
                  <img
                    src={project.sourceImageUrl}
                    alt={project.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <span>{project.isSample ? 'Firm Sample' : 'Client Upload'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{project.blueprint.roomType}</span>
                    {isActive && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#1E3A34]">Active</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-serif text-xl font-medium text-zinc-900">
                    {project.name}
                  </h2>
                  <p className="text-xs text-zinc-500 tabular-nums">
                    {project.blueprint.dimensions.width.toFixed(1)}m × {project.blueprint.dimensions.depth.toFixed(1)}m · {styleDef.name} · {visibleCount} pieces
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => onSelectProject(project.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-zinc-900 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  <span>Open 3D Mockup</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                {!project.isSample && (
                  <button
                    type="button"
                    onClick={() => onDeleteProject(project.id)}
                    className="p-2 text-zinc-400 hover:text-red-600 rounded-lg transition-colors"
                    aria-label={`Remove ${project.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
