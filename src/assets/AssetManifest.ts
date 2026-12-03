export type AssetCategory = 'character' | 'vehicle' | 'building' | 'vegetation' | 'environment';
export type AssetLoadingStatus =
  | 'bundled-photo'
  | 'procedural-pbr'
  | 'custom-glb-loaded'
  | 'external-glb-optional';

export interface AssetManifestEntry {
  id: string;
  name: string;
  category: AssetCategory;
  /** Local offline path if bundled or imported, or null when generated via procedural PBR mesh */
  modelPath: string | null;
  texturePaths: string[];
  license: string;
  recommendedSource: string;
  dimensionsMeters: { width: number; height: number; depth: number };
  collisionType: 'box' | 'circle' | 'capsule' | 'none';
  lodLevels: number;
  status: AssetLoadingStatus;
  notes: string;
}

/**
 * Centralized Offline Asset Manifest for JANGALA.
 * Honestly documents every bundled photographic texture, procedural PBR 3D asset,
 * and optional external CC0 GLB/GLTF drop-in slot (importable via the Asset Import Manager).
 * Never invents remote CDN URLs or claims placeholder boxes are external GLB models.
 */
export const INITIAL_ASSET_MANIFEST: AssetManifestEntry[] = [
  {
    id: 'jangala_character_photo',
    name: 'Jangala Photographic Identity Rig',
    category: 'character',
    modelPath: null,
    texturePaths: [
      '/assets/aistudio/image_4e7525a5.png',
      '/assets/aistudio/image_89f071d5.png',
      '/assets/aistudio/image_3414cc27.png',
    ],
    license: 'User-Provided Original Photograph',
    recommendedSource: 'Bundled Local Assets',
    dimensionsMeters: { width: 0.9, height: 1.75, depth: 0.45 },
    collisionType: 'capsule',
    lodLevels: 1,
    status: 'bundled-photo',
    notes: '512x640 RGBA layered skeletal puppet locking original full-res front face.',
  },
  {
    id: 'veh_motorcycle',
    name: 'Royal Village Motorcycle',
    category: 'vehicle',
    modelPath: null,
    texturePaths: ['pbr://tire_rubber', 'pbr://chrome_metal', 'pbr://clearcoat_red'],
    license: 'CC0 / Procedural PBR (Custom GLB Import Supported)',
    recommendedSource: 'Poly Haven / Sketchfab CC0 (.glb drop-in supported)',
    dimensionsMeters: { width: 0.85, height: 1.25, depth: 2.18 },
    collisionType: 'box',
    lodLevels: 2,
    status: 'procedural-pbr',
    notes: 'Multi-part sculpted Lathe/Tube PBR motorcycle; accepts custom .glb override.',
  },
  {
    id: 'veh_auto_rickshaw',
    name: 'Indian Auto-Rickshaw',
    category: 'vehicle',
    modelPath: null,
    texturePaths: ['pbr://tire_rubber', 'pbr://clearcoat_yellow', 'pbr://canvas_top'],
    license: 'CC0 / Procedural PBR (Custom GLB Import Supported)',
    recommendedSource: 'Sketchfab CC0 (.glb drop-in supported)',
    dimensionsMeters: { width: 1.48, height: 2.02, depth: 2.68 },
    collisionType: 'box',
    lodLevels: 2,
    status: 'procedural-pbr',
    notes: 'Curved cowl, soft-top ribs, windshield glass, 3 treaded tires, mirrors & lights.',
  },
  {
    id: 'veh_village_bus',
    name: 'Indian Passenger Bus (RTC)',
    category: 'vehicle',
    modelPath: null,
    texturePaths: ['pbr://tire_rubber', 'pbr://clearcoat_red', 'pbr://tinted_glass'],
    license: 'CC0 / Procedural PBR (Custom GLB Import Supported)',
    recommendedSource: 'Sketchfab CC0 (.glb drop-in supported)',
    dimensionsMeters: { width: 2.52, height: 3.35, depth: 8.4 },
    collisionType: 'box',
    lodLevels: 2,
    status: 'procedural-pbr',
    notes: 'Full-scale passenger bus with window bays, roof luggage carrier, mirrors & dual rear wheels.',
  },
  {
    id: 'veh_tractor',
    name: 'Agricultural Village Tractor',
    category: 'vehicle',
    modelPath: null,
    texturePaths: ['pbr://tire_rubber', 'pbr://clearcoat_red', 'pbr://cast_iron'],
    license: 'CC0 / Procedural PBR (Custom GLB Import Supported)',
    recommendedSource: 'Kenney / Sketchfab CC0 (.glb drop-in supported)',
    dimensionsMeters: { width: 2.15, height: 2.45, depth: 3.4 },
    collisionType: 'box',
    lodLevels: 2,
    status: 'procedural-pbr',
    notes: 'Sloped diesel hood, radiator grille, oversized treaded rear wheels & exhaust stack.',
  },
  {
    id: 'veh_bicycle',
    name: 'Indian Village Bicycle',
    category: 'vehicle',
    modelPath: null,
    texturePaths: ['pbr://tire_rubber', 'pbr://chrome_metal'],
    license: 'CC0 / Procedural PBR (Custom GLB Import Supported)',
    recommendedSource: 'Poly Haven / Sketchfab CC0',
    dimensionsMeters: { width: 0.65, height: 1.12, depth: 1.8 },
    collisionType: 'box',
    lodLevels: 1,
    status: 'procedural-pbr',
    notes: 'Tubular diamond steel frame, front basket, chain guard, spoked rims & carrier rack.',
  },
  {
    id: 'veh_small_car',
    name: 'Small Indian Hatchback Car',
    category: 'vehicle',
    modelPath: null,
    texturePaths: ['pbr://tire_rubber', 'pbr://clearcoat_white', 'pbr://tinted_glass'],
    license: 'CC0 / Procedural PBR (Custom GLB Import Supported)',
    recommendedSource: 'Kenney / Sketchfab CC0 (.glb drop-in supported)',
    dimensionsMeters: { width: 1.72, height: 1.54, depth: 3.72 },
    collisionType: 'box',
    lodLevels: 2,
    status: 'procedural-pbr',
    notes: 'Sculpted Indian compact hatchback with wheel arches, alloy rims, mirrors & glass.',
  },
  {
    id: 'bld_telugu_houses',
    name: 'South Indian Tiled & Cement Houses',
    category: 'building',
    modelPath: null,
    texturePaths: [
      'pbr://mangalore_roof_tiles',
      'pbr://weathered_stucco',
      'pbr://granite_plinth',
      'pbr://carved_teak_wood',
    ],
    license: 'CC0 / Procedural PBR',
    recommendedSource: 'ambientCG / Poly Haven textures',
    dimensionsMeters: { width: 9.6, height: 6.4, depth: 8.8 },
    collisionType: 'box',
    lodLevels: 2,
    status: 'procedural-pbr',
    notes: 'Modular pitched terracotta roofs, eaves, wooden doors, metal window grilles & verandas.',
  },
  {
    id: 'bld_temple_complex',
    name: 'Sri Ramalayam Dravidian Temple',
    category: 'building',
    modelPath: null,
    texturePaths: ['pbr://granite_plinth', 'pbr://weathered_stucco', 'pbr://brass_kalasam'],
    license: 'CC0 / Procedural PBR',
    recommendedSource: 'Custom Modular South Indian Architecture',
    dimensionsMeters: { width: 16, height: 12.6, depth: 14 },
    collisionType: 'box',
    lodLevels: 2,
    status: 'procedural-pbr',
    notes: 'Stepped gopuram tiers, mandapam pillars, brass dhwajastambham & warm diya lamps.',
  },
  {
    id: 'veg_coconut_palm',
    name: 'Instanced Coconut Palm & Pinnate Fronds',
    category: 'vegetation',
    modelPath: null,
    texturePaths: ['pbr://palm_bark', 'pbr://palm_frond_alpha'],
    license: 'CC0 / Procedural PBR Alpha Foliage',
    recommendedSource: 'Poly Haven / Botanical Alpha Cards',
    dimensionsMeters: { width: 5.8, height: 9.8, depth: 5.8 },
    collisionType: 'circle',
    lodLevels: 2,
    status: 'procedural-pbr',
    notes: 'Curved ringed trunk + 10 arched pinnate alpha-cutout fronds with vertex wind shader.',
  },
  {
    id: 'veg_neem_banyan_banana',
    name: 'Neem, Sacred Banyan, Banana & Paddy Crops',
    category: 'vegetation',
    modelPath: null,
    texturePaths: [
      'pbr://neem_bark',
      'pbr://neem_cluster_alpha',
      'pbr://banana_leaf_alpha',
      'pbr://paddy_tuft_alpha',
    ],
    license: 'CC0 / Procedural PBR Alpha Foliage',
    recommendedSource: 'ambientCG / Botanical Alpha Cards',
    dimensionsMeters: { width: 8.5, height: 8.2, depth: 8.5 },
    collisionType: 'circle',
    lodLevels: 2,
    status: 'procedural-pbr',
    notes: 'Crossed botanical leaf cards & instanced paddy stalks swaying in vertex shaders.',
  },
  {
    id: 'env_golden_hour_hdri',
    name: 'Golden-Hour Village Sky HDRI (PMREM)',
    category: 'environment',
    modelPath: null,
    texturePaths: ['pbr://procedural_golden_hour_hdri'],
    license: 'CC0 / Procedural Equirectangular Environment',
    recommendedSource: 'Poly Haven HDRI (offline procedural equivalent active)',
    dimensionsMeters: { width: 560, height: 280, depth: 560 },
    collisionType: 'none',
    lodLevels: 1,
    status: 'procedural-pbr',
    notes: 'Offline equirectangular sunlit sky + warm earth bounce compiled via PMREMGenerator.',
  },
];
