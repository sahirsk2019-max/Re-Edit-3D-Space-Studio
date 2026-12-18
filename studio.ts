export type RoomType = 'living' | 'bedroom' | 'dining' | 'office';

export type FloorMaterial =
  | 'oak_plank'
  | 'herringbone_oak'
  | 'limestone_tile'
  | 'walnut_plank'
  | 'polished_concrete';

export type CeilingStyle = 'flat' | 'cove' | 'beamed';

export type WallSide = 'left' | 'right' | 'back';

export type StyleId =
  | 'nordic_minimal'
  | 'milanese'
  | 'japandi'
  | 'mid_century'
  | 'coastal_linen';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening';

export type CameraPreset = 'perspective' | 'corner' | 'topdown' | 'detail';

export type FurnitureType =
  | 'sofa'
  | 'lounge_chair'
  | 'coffee_table'
  | 'area_rug'
  | 'floor_lamp'
  | 'credenza'
  | 'indoor_plant'
  | 'dining_table'
  | 'platform_bed'
  | 'nightstand'
  | 'desk_set'
  | 'wall_art';

export interface WindowOpening {
  wall: WallSide;
  offset: number; // -0.35 to 0.35 normalized along wall
  width: number; // meters
  height: number; // meters
  sillHeight: number; // meters from floor
  style: 'casement' | 'arched' | 'floor_to_ceiling';
}

export interface DoorwayOpening {
  wall: WallSide;
  offset: number;
  width: number;
  height: number;
}

export interface FurnitureItem {
  id: string;
  type: FurnitureType;
  label: string;
  x: number; // meters from room center
  z: number; // meters from room center
  rotationY: number; // radians
  scale: number;
  primaryColor: string;
  accentColor: string;
  materialNote: string;
  dimensionsLabel: string;
  estimatedPrice: number;
  visible: boolean;
}

export interface RoomBlueprint {
  id: string;
  title: string;
  roomType: RoomType;
  dimensions: {
    width: number;
    depth: number;
    height: number;
  };
  architecture: {
    wallColor: string;
    trimColor: string;
    floorMaterial: FloorMaterial;
    floorColor: string;
    ceilingStyle: CeilingStyle;
    windows: WindowOpening[];
    doorways: DoorwayOpening[];
  };
  lighting: {
    naturalDirection: 'left' | 'right' | 'back' | 'front';
    warmth: 'cool' | 'neutral' | 'warm';
    intensity: number;
  };
  recommendedStyle: StyleId;
  designRationale: string;
  architecturalNotes: string[];
  furnitureLayout: FurnitureItem[];
}

export interface SpaceProject {
  id: string;
  name: string;
  sourceImageUrl: string;
  isSample: boolean;
  createdAt: string;
  activeStyle: StyleId;
  timeOfDay: TimeOfDay;
  blueprint: RoomBlueprint;
}

export interface StyleDefinition {
  id: StyleId;
  name: string;
  subtitle: string;
  paletteSwatches: string[];
  wallColor: string;
  trimColor: string;
  floorMaterialOverride?: FloorMaterial;
  floorColorOverride?: string;
  upholsteryColor: string;
  woodColor: string;
  stoneColor: string;
  metalColor: string;
  rugColor: string;
  accentColor: string;
  artTheme: 'monochrome' | 'ochre_abstract' | 'botanical_ink' | 'terracotta_geo' | 'slate_horizon';
}

export interface ConsultationBrief {
  id: string;
  projectId: string;
  projectName: string;
  clientName: string;
  clientEmail: string;
  timeline: string;
  notes: string;
  estimatedBudget: number;
  submittedAt: string;
}
