import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Short evocative architectural name for the space, 3-5 words.',
    },
    roomType: {
      type: 'string',
      enum: ['living', 'bedroom', 'dining', 'office'],
    },
    dimensions: {
      type: 'object',
      properties: {
        width: { type: 'number', description: 'Estimated room width in meters (3.6 to 7.8).' },
        depth: { type: 'number', description: 'Estimated room depth in meters (4.0 to 7.8).' },
        height: { type: 'number', description: 'Estimated ceiling height in meters (2.6 to 4.2).' },
      },
      required: ['width', 'depth', 'height'],
    },
    architecture: {
      type: 'object',
      properties: {
        wallColor: { type: 'string', description: 'Hex color matching walls in the photo, e.g. #DDD9D1.' },
        trimColor: { type: 'string', description: 'Hex color for baseboards/molding, e.g. #F2F0EC.' },
        floorMaterial: {
          type: 'string',
          enum: ['oak_plank', 'herringbone_oak', 'limestone_tile', 'walnut_plank', 'polished_concrete'],
        },
        floorColor: { type: 'string', description: 'Hex color matching the floor material in the photo.' },
        ceilingStyle: {
          type: 'string',
          enum: ['flat', 'cove', 'beamed'],
        },
        windows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              wall: { type: 'string', enum: ['left', 'right', 'back'] },
              offset: { type: 'number', description: 'Normalized offset along wall from -0.35 to 0.35.' },
              width: { type: 'number', description: 'Window width in meters (1.2 to 4.0).' },
              height: { type: 'number', description: 'Window height in meters (1.2 to 3.0).' },
              sillHeight: { type: 'number', description: 'Sill height from floor in meters (0.05 to 1.0).' },
              style: { type: 'string', enum: ['casement', 'arched', 'floor_to_ceiling'] },
            },
            required: ['wall', 'offset', 'width', 'height', 'sillHeight', 'style'],
          },
        },
        doorways: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              wall: { type: 'string', enum: ['left', 'right', 'back'] },
              offset: { type: 'number', description: 'Normalized offset along wall from -0.35 to 0.35.' },
              width: { type: 'number' },
              height: { type: 'number' },
            },
            required: ['wall', 'offset', 'width', 'height'],
          },
        },
      },
      required: ['wallColor', 'trimColor', 'floorMaterial', 'floorColor', 'ceilingStyle', 'windows', 'doorways'],
    },
    lighting: {
      type: 'object',
      properties: {
        naturalDirection: { type: 'string', enum: ['left', 'right', 'back', 'front'] },
        warmth: { type: 'string', enum: ['cool', 'neutral', 'warm'] },
        intensity: { type: 'number', description: 'Normalized light brightness 0.8 to 1.35.' },
      },
      required: ['naturalDirection', 'warmth', 'intensity'],
    },
    recommendedStyle: {
      type: 'string',
      enum: ['nordic_minimal', 'milanese', 'japandi', 'mid_century', 'coastal_linen'],
    },
    designRationale: {
      type: 'string',
      description: 'Concise 2-sentence architectural explanation of how the 3D layout respects the uploaded room.',
    },
    architecturalNotes: {
      type: 'array',
      items: { type: 'string' },
      description: 'Three concise bullet insights about clearance, light paths, and material balance.',
    },
    furnitureLayout: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: {
            type: 'string',
            enum: [
              'sofa',
              'lounge_chair',
              'coffee_table',
              'area_rug',
              'floor_lamp',
              'credenza',
              'indoor_plant',
              'dining_table',
              'platform_bed',
              'nightstand',
              'desk_set',
              'wall_art',
            ],
          },
          label: { type: 'string' },
          x: { type: 'number', description: 'X position in meters relative to room center.' },
          z: { type: 'number', description: 'Z position in meters relative to room center.' },
          rotationY: { type: 'number', description: 'Y-axis rotation in radians (-3.14 to 3.14).' },
          scale: { type: 'number', description: 'Scale factor (0.85 to 1.15).' },
          primaryColor: { type: 'string', description: 'Hex color for main body/upholstery.' },
          accentColor: { type: 'string', description: 'Hex color for frame/legs/accent.' },
          materialNote: { type: 'string' },
          dimensionsLabel: { type: 'string' },
          estimatedPrice: { type: 'number' },
        },
        required: [
          'id',
          'type',
          'label',
          'x',
          'z',
          'rotationY',
          'scale',
          'primaryColor',
          'accentColor',
          'materialNote',
          'dimensionsLabel',
          'estimatedPrice',
        ],
      },
    },
  },
  required: [
    'title',
    'roomType',
    'dimensions',
    'architecture',
    'lighting',
    'recommendedStyle',
    'designRationale',
    'architecturalNotes',
    'furnitureLayout',
  ],
};

function clampBlueprint(raw: any) {
  const width = Math.min(7.8, Math.max(3.8, Number(raw?.dimensions?.width) || 5.4));
  const depth = Math.min(7.8, Math.max(4.0, Number(raw?.dimensions?.depth) || 5.8));
  const height = Math.min(4.2, Math.max(2.6, Number(raw?.dimensions?.height) || 3.0));

  const halfW = width / 2 - 0.55;
  const halfD = depth / 2 - 0.55;

  const furnitureLayout = Array.isArray(raw?.furnitureLayout)
    ? raw.furnitureLayout.map((item: any, idx: number) => {
        const isWallArt = item.type === 'wall_art';
        const clampedX = Math.min(halfW, Math.max(-halfW, Number(item.x) || 0));
        const clampedZ = isWallArt
          ? -depth / 2 + 0.08
          : Math.min(halfD, Math.max(-halfD, Number(item.z) || 0));
        return {
          id: String(item.id || `piece-${idx + 1}`),
          type: item.type || 'lounge_chair',
          label: String(item.label || 'Curated Piece'),
          x: Number(clampedX.toFixed(2)),
          z: Number(clampedZ.toFixed(2)),
          rotationY: Number(item.rotationY) || 0,
          scale: Math.min(1.2, Math.max(0.8, Number(item.scale) || 1)),
          primaryColor: /^#[0-9a-fA-F]{6}$/.test(item.primaryColor) ? item.primaryColor : '#DCD7CE',
          accentColor: /^#[0-9a-fA-F]{6}$/.test(item.accentColor) ? item.accentColor : '#3A3A38',
          materialNote: String(item.materialNote || 'Bespoke studio finish'),
          dimensionsLabel: String(item.dimensionsLabel || '1.2m × 0.8m'),
          estimatedPrice: Math.max(150, Math.round(Number(item.estimatedPrice) || 950)),
          visible: true,
        };
      })
    : [];

  return {
    id: `space-${Date.now()}`,
    title: String(raw?.title || 'Custom Client Space'),
    roomType: raw?.roomType || 'living',
    dimensions: { width, depth, height },
    architecture: {
      wallColor: /^#[0-9a-fA-F]{6}$/.test(raw?.architecture?.wallColor)
        ? raw.architecture.wallColor
        : '#E0DDD5',
      trimColor: /^#[0-9a-fA-F]{6}$/.test(raw?.architecture?.trimColor)
        ? raw.architecture.trimColor
        : '#F2F0EC',
      floorMaterial: raw?.architecture?.floorMaterial || 'oak_plank',
      floorColor: /^#[0-9a-fA-F]{6}$/.test(raw?.architecture?.floorColor)
        ? raw.architecture.floorColor
        : '#C9AE8B',
      ceilingStyle: raw?.architecture?.ceilingStyle || 'flat',
      windows: Array.isArray(raw?.architecture?.windows) ? raw.architecture.windows.slice(0, 3) : [],
      doorways: Array.isArray(raw?.architecture?.doorways) ? raw.architecture.doorways.slice(0, 2) : [],
    },
    lighting: {
      naturalDirection: raw?.lighting?.naturalDirection || 'left',
      warmth: raw?.lighting?.warmth || 'neutral',
      intensity: Math.min(1.4, Math.max(0.75, Number(raw?.lighting?.intensity) || 1.1)),
    },
    recommendedStyle: raw?.recommendedStyle || 'nordic_minimal',
    designRationale: String(
      raw?.designRationale ||
        'Spatial layout calibrated to preserve natural window daylight and clean architectural circulation.'
    ),
    architecturalNotes: Array.isArray(raw?.architecturalNotes)
      ? raw.architecturalNotes.slice(0, 3).map(String)
      : [
          'Furniture footprints proportioned to the detected room envelope.',
          'Primary seating oriented toward natural daylight sources.',
          'Warm material contrast balances existing flooring and plaster.',
        ],
    furnitureLayout,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/analyze-space', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        });
      }

      const { imageBase64, mimeType, clientNotes, preferredStyle } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'Missing uploaded room image data.' });
      }

      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const safeMime = typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';

      const prompt = [
        'Analyze this photograph of an interior space (usually a blank or lightly furnished room) and produce a 3D architectural reconstruction and interior design furnishing blueprint.',
        'Coordinate system rules for furnitureLayout:',
        '- Origin (0, 0) is the center of the room floor.',
        '- X ranges from -width/2 to +width/2 (left wall is at x = -width/2, right wall is at x = +width/2).',
        '- Z ranges from -depth/2 to +depth/2 (back wall is at z = -depth/2, camera/viewer opens from +Z looking toward -Z).',
        '- Keep every floor item at least 0.5m inside the walls and ensure zero overlapping between solid furniture pieces (rugs can sit underneath tables/sofas/beds).',
        '- Include 6 to 8 cohesive furniture/decor pieces appropriate for the detected roomType (for living: area_rug, sofa, coffee_table, lounge_chair, credenza, floor_lamp, indoor_plant, wall_art; for bedroom: area_rug, platform_bed, 2 nightstands, lounge_chair, credenza, floor_lamp, indoor_plant; for dining: area_rug, dining_table, credenza, wall_art, floor_lamp, indoor_plant; for office: area_rug, desk_set, lounge_chair, credenza, floor_lamp, indoor_plant, wall_art).',
        preferredStyle ? `Preferred aesthetic style: ${preferredStyle}.` : '',
        clientNotes ? `Client brief: ${clientNotes}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'You are a principal interior architect at Atelier Vane. Accurately estimate room geometry, wall/floor materials, window & doorway openings, and natural lighting from the uploaded room photo, then design an ergonomic, gallery-grade 3D interior layout.',
        input: [
          {
            type: 'image',
            mime_type: safeMime,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        generation_config: {
          thinking_level: 'medium',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ANALYSIS_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Model returned an empty spatial analysis.' });
      }

      const parsed = JSON.parse(rawText);
      const blueprint = clampBlueprint(parsed);
      return res.json({ blueprint });
    } catch (err: any) {
      console.error('Analyze space error:', err);
      const status = Number(err?.status) || 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: err?.message || 'Failed to analyze uploaded room image.',
      });
    }
  });

  app.post('/api/restyle-space', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        });
      }

      const { blueprint, styleName, clientNotes } = req.body ?? {};
      if (!blueprint) {
        return res.status(400).json({ error: 'Missing room blueprint.' });
      }

      const prompt = [
        `Re-curate the furniture arrangement and architectural rationale for this room (${blueprint.dimensions?.width}m × ${blueprint.dimensions?.depth}m, ${blueprint.roomType}).`,
        `Target aesthetic direction: ${styleName || blueprint.recommendedStyle}.`,
        `Existing architecture openings: windows=${JSON.stringify(blueprint.architecture?.windows ?? [])}, doorways=${JSON.stringify(blueprint.architecture?.doorways ?? [])}.`,
        clientNotes ? `Client modification request: ${clientNotes}` : '',
        'Preserve the room dimensions and architectural openings, and update designRationale, architecturalNotes, and furnitureLayout to reflect the requested brief and style.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'You are a principal interior architect at Atelier Vane. Update the 3D furniture layout coordinates, materials, and design rationale while keeping all pieces inside room boundaries and clear of windows/doorways.',
        input: prompt,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ANALYSIS_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Model returned an empty restyle plan.' });
      }

      const parsed = JSON.parse(rawText);
      const updated = clampBlueprint({
        ...blueprint,
        ...parsed,
        dimensions: blueprint.dimensions,
        architecture: {
          ...blueprint.architecture,
          wallColor: parsed?.architecture?.wallColor || blueprint.architecture.wallColor,
        },
      });
      return res.json({ blueprint: updated });
    } catch (err: any) {
      console.error('Restyle space error:', err);
      const status = Number(err?.status) || 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: err?.message || 'Failed to restyle space.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Atelier Vane studio running on http://localhost:${port}`);
  });
}

startServer();
