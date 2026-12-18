import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Upload, X } from 'lucide-react';
import { SAMPLE_SPACES, STYLE_DEFINITIONS } from '../data/presets';
import type { RoomBlueprint, SpaceProject, StyleId } from '../types/studio';

interface UploadSpaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSpaceCreated: (project: SpaceProject) => void;
  onSelectSample: (sampleId: string) => void;
}

async function compressImageFile(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file is not a valid image.'));
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser canvas is unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        resolve({ dataUrl, mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function UploadSpaceModal({
  isOpen,
  onClose,
  onSpaceCreated,
  onSelectSample,
}: UploadSpaceModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [fileName, setFileName] = useState<string>('');
  const [preferredStyle, setPreferredStyle] = useState<StyleId>('nordic_minimal');
  const [clientNotes, setClientNotes] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please upload a JPG, PNG, or WebP photograph of your blank space.');
      return;
    }
    try {
      const { dataUrl, mimeType: compressedMime } = await compressImageFile(file);
      setPreviewUrl(dataUrl);
      setMimeType(compressedMime);
      setFileName(file.name.replace(/\.[^/.]+$/, ''));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to process image.');
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewUrl) {
      setErrorMsg('Please select or drop a photograph of your blank space first.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/analyze-space', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: previewUrl,
          mimeType,
          preferredStyle: STYLE_DEFINITIONS[preferredStyle].name,
          clientNotes: clientNotes.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Spatial analysis failed.');
      }

      const blueprint: RoomBlueprint = data.blueprint;
      const newProject: SpaceProject = {
        id: blueprint.id,
        name: blueprint.title || fileName || 'Client Space',
        sourceImageUrl: previewUrl,
        isSample: false,
        createdAt: new Date().toISOString(),
        activeStyle: preferredStyle,
        timeOfDay: 'morning',
        blueprint,
      };

      onSpaceCreated(newProject);
      setPreviewUrl(null);
      setClientNotes('');
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not reconstruct 3D room from image. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-space-title"
    >
      <div className="w-full max-w-2xl bg-white border border-zinc-200 rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <div>
            <h2 id="upload-space-title" className="font-serif text-2xl font-medium text-zinc-900">
              Upload Blank Space
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Upload a photograph of an empty or unfinished room to generate an interactive 3D mockup.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isAnalyzing}
            className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg transition-colors"
            aria-label="Close upload dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleAnalyze} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFile(file);
            }}
            onClick={() => !isAnalyzing && fileInputRef.current?.click()}
            className={`relative border-2 border-dashed rounded-xl transition-colors cursor-pointer overflow-hidden ${
              isDragging
                ? 'border-[#1E3A34] bg-[#1E3A34]/5'
                : 'border-zinc-300 hover:border-zinc-400 bg-zinc-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
            />
            {previewUrl ? (
              <div className="relative aspect-video w-full bg-zinc-100">
                <img
                  src={previewUrl}
                  alt="Uploaded blank space preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-4 flex items-center justify-between">
                  <span className="text-xs font-medium text-white truncate max-w-xs">
                    {fileName || 'Uploaded Room Photograph'}
                  </span>
                  <span className="text-xs font-medium text-white underline">
                    Change Photo
                  </span>
                </div>
              </div>
            ) : (
              <div className="py-10 px-6 flex flex-col items-center justify-center text-center">
                <div className="w-11 h-11 rounded-full bg-white border border-zinc-200 flex items-center justify-center text-zinc-700 mb-3">
                  <ImagePlus className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-zinc-900">
                  Drop your blank room photograph here, or click to browse
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  Supports JPG, PNG, and WebP. Wide-angle eye-level photos yield the closest architectural match.
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Preferred Design Direction
              </label>
              <select
                value={preferredStyle}
                onChange={(e) => setPreferredStyle(e.target.value as StyleId)}
                disabled={isAnalyzing}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A34]"
              >
                {Object.values(STYLE_DEFINITIONS).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Client Brief (Optional)
              </label>
              <input
                type="text"
                value={clientNotes}
                onChange={(e) => setClientNotes(e.target.value)}
                disabled={isAnalyzing}
                placeholder="e.g., Cozy reading nook, seating for 5, warm walnut"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A34]"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-zinc-200">
            <span className="text-xs text-zinc-500">
              Reconstructs walls, flooring, windows &amp; 3D furnishings
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isAnalyzing}
                className="px-4 py-2 text-xs font-medium text-zinc-700 hover:text-zinc-900 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isAnalyzing || !previewUrl}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-[#1E3A34] rounded-lg hover:bg-[#172D28] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Building 3D Mockup...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    <span>Generate 3D Mockup</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-200">
            <p className="text-xs font-medium text-zinc-700 mb-2.5">
              Or inspect a firm sample blank space immediately
            </p>
            <div className="grid grid-cols-3 gap-3">
              {SAMPLE_SPACES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => {
                    onSelectSample(sample.id);
                    onClose();
                  }}
                  className="group text-left border border-zinc-200 rounded-lg overflow-hidden hover:border-zinc-400 transition-colors bg-white"
                >
                  <div className="aspect-video w-full bg-zinc-100 overflow-hidden">
                    <img
                      src={sample.sourceImageUrl}
                      alt={sample.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-2">
                    <p className="text-xs font-medium text-zinc-900 truncate">{sample.name}</p>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      {sample.blueprint.dimensions.width}m × {sample.blueprint.dimensions.depth}m
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
