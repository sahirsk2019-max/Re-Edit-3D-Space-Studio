import React, { useState } from 'react';
import { Check, Copy, Eye, EyeOff, Send } from 'lucide-react';
import { STYLE_DEFINITIONS } from '../data/presets';
import type { ConsultationBrief, SpaceProject } from '../types/studio';

interface SpecificationsViewProps {
  project: SpaceProject;
  onToggleItemVisibility: (itemId: string) => void;
  onSubmitBrief: (brief: ConsultationBrief) => void;
  submittedBriefs: ConsultationBrief[];
}

export function SpecificationsView({
  project,
  onToggleItemVisibility,
  onSubmitBrief,
  submittedBriefs,
}: SpecificationsViewProps) {
  const styleDef = STYLE_DEFINITIONS[project.activeStyle];
  const activeItems = project.blueprint.furnitureLayout.filter((i) => i.visible);
  const totalEstimate = activeItems.reduce((sum, item) => sum + item.estimatedPrice, 0);

  const [copied, setCopied] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [timeline, setTimeline] = useState('Within 2–3 months');
  const [notes, setNotes] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const handleCopySchedule = async () => {
    const lines = [
      `Atelier Vane — Specification Schedule`,
      `Space: ${project.name} (${project.blueprint.dimensions.width}m × ${project.blueprint.dimensions.depth}m)`,
      `Direction: ${styleDef.name}`,
      '',
      ...activeItems.map(
        (item, idx) =>
          `${idx + 1}. ${item.label} | ${item.dimensionsLabel} | ${item.materialNote} | $${item.estimatedPrice.toLocaleString()}`
      ),
      '',
      `Total Curated Furnishing Estimate: $${totalEstimate.toLocaleString()}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard is restricted
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !clientEmail.trim()) return;
    onSubmitBrief({
      id: `brief-${Date.now()}`,
      projectId: project.id,
      projectName: project.name,
      clientName: clientName.trim(),
      clientEmail: clientEmail.trim(),
      timeline,
      notes: notes.trim(),
      estimatedBudget: totalEstimate,
      submittedAt: new Date().toISOString(),
    });
    setClientName('');
    setClientEmail('');
    setNotes('');
    setSubmittedNotice(true);
  };

  const projectBriefs = submittedBriefs.filter((b) => b.projectId === project.id);

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <p className="text-xs text-zinc-500 mb-1">
            Curated Material &amp; Furniture Schedule · {styleDef.name}
          </p>
          <h1 className="font-serif text-3xl md:text-4xl font-medium text-zinc-900">
            {project.name}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-xs text-zinc-500">Estimated Package Total</p>
            <p className="font-mono text-xl font-semibold text-zinc-900 tabular-nums">
              ${totalEstimate.toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopySchedule}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-zinc-900 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#1E3A34]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Schedule Copied' : 'Copy Schedule'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
            <h2 className="font-serif text-xl font-medium text-zinc-900">
              Itemized 3D Placement Schedule
            </h2>
            <span className="text-xs text-zinc-500 tabular-nums">
              {activeItems.length} of {project.blueprint.furnitureLayout.length} active in mockup
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 text-xs font-medium text-zinc-500 bg-zinc-50/70">
                  <th className="py-3 px-6">Piece</th>
                  <th className="py-3 px-4">Dimensions</th>
                  <th className="py-3 px-4 text-right">Estimate</th>
                  <th className="py-3 px-6 text-right">3D Scene</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 text-sm">
                {project.blueprint.furnitureLayout.map((item) => (
                  <tr
                    key={item.id}
                    className={`transition-colors ${item.visible ? 'bg-white' : 'bg-zinc-50/70 opacity-60'}`}
                  >
                    <td className="py-3.5 px-6">
                      <p className="font-medium text-zinc-900">{item.label}</p>
                      <p className="text-xs text-zinc-500 mt-0.5">{item.materialNote}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-zinc-700 tabular-nums whitespace-nowrap">
                      {item.dimensionsLabel}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-medium text-zinc-900 text-right tabular-nums whitespace-nowrap">
                      ${item.estimatedPrice.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleItemVisibility(item.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors whitespace-nowrap"
                      >
                        {item.visible ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Visible</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Hidden</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="font-serif text-2xl font-medium text-zinc-900">
              Request Firm Consultation
            </h2>
            <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
              Send this 3D spatial plan and specification list to an Atelier Vane senior designer for sourcing and custom millwork quotes.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Claire Laurent"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A34]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="claire@example.com"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A34]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Target Installation Timeline
              </label>
              <select
                value={timeline}
                onChange={(e) => setTimeline(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A34]"
              >
                <option value="Immediate (4–6 weeks)">Immediate (4–6 weeks)</option>
                <option value="Within 2–3 months">Within 2–3 months</option>
                <option value="3–6 months (Renovation)">3–6 months (Renovation)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Design Notes
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred fabric durability, custom sizing, or existing pieces to keep..."
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A34]"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#1E3A34] rounded-lg hover:bg-[#172D28] transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Mockup Brief</span>
            </button>
          </form>

          {submittedNotice && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              Your 3D spatial brief has been logged for {project.name}.
            </div>
          )}

          {projectBriefs.length > 0 && (
            <div className="pt-3 border-t border-zinc-200 space-y-2">
              <p className="text-xs font-medium text-zinc-700">Submitted Briefs</p>
              {projectBriefs.map((b) => (
                <div key={b.id} className="text-xs text-zinc-600 bg-zinc-50 border border-zinc-200 rounded-lg p-2.5">
                  <p className="font-medium text-zinc-900">
                    {b.clientName} · {b.timeline}
                  </p>
                  <p className="text-zinc-500 mt-0.5 tabular-nums">
                    Estimate ${b.estimatedBudget.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
