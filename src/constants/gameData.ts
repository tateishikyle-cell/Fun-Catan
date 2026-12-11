import type { BuildingType, DecreeType, PlayerResources, ResourceType, TerrainType } from '../types/game.ts';

export const RESOURCE_LIST: ResourceType[] = [
  'timber',
  'brick',
  'wool',
  'grain',
  'iron',
];

export const RESOURCE_META: Record<
  ResourceType,
  {
    label: string;
    subtitle: string;
    colorHex: string;
    bgTint: string;
    borderTint: string;
    textHex: string;
  }
> = {
  timber: {
    label: 'Timber',
    subtitle: 'Forest',
    colorHex: '#2f6b47',
    bgTint: 'rgba(47, 107, 71, 0.22)',
    borderTint: 'rgba(91, 168, 121, 0.42)',
    textHex: '#9be0b5',
  },
  brick: {
    label: 'Brick',
    subtitle: 'Clay Pits',
    colorHex: '#a44a2a',
    bgTint: 'rgba(164, 74, 42, 0.22)',
    borderTint: 'rgba(218, 114, 77, 0.42)',
    textHex: '#f4b39c',
  },
  wool: {
    label: 'Wool',
    subtitle: 'Pastures',
    colorHex: '#6a8e3b',
    bgTint: 'rgba(106, 142, 59, 0.22)',
    borderTint: 'rgba(162, 204, 102, 0.42)',
    textHex: '#d2eaad',
  },
  grain: {
    label: 'Grain',
    subtitle: 'Wheat Fields',
    colorHex: '#c6932b',
    bgTint: 'rgba(198, 147, 43, 0.22)',
    borderTint: 'rgba(235, 189, 86, 0.42)',
    textHex: '#f7dc94',
  },
  iron: {
    label: 'Iron',
    subtitle: 'Mountains',
    colorHex: '#5b6778',
    bgTint: 'rgba(91, 103, 120, 0.26)',
    borderTint: 'rgba(148, 163, 184, 0.42)',
    textHex: '#cbd5e1',
  },
};

export const TERRAIN_META: Record<
  TerrainType,
  {
    label: string;
    resource: ResourceType | null;
    fillTop: string;
    fillBottom: string;
    stroke: string;
    patternColor: string;
  }
> = {
  forest: {
    label: 'Forest',
    resource: 'timber',
    fillTop: '#234a34',
    fillBottom: '#163122',
    stroke: '#3c7352',
    patternColor: '#3e7c56',
  },
  hills: {
    label: 'Clay Pits',
    resource: 'brick',
    fillTop: '#7f3c26',
    fillBottom: '#572617',
    stroke: '#b15c40',
    patternColor: '#a95134',
  },
  pasture: {
    label: 'Pastures',
    resource: 'wool',
    fillTop: '#4e6f2c',
    fillBottom: '#354d1d',
    stroke: '#7fa84f',
    patternColor: '#729845',
  },
  fields: {
    label: 'Wheat Fields',
    resource: 'grain',
    fillTop: '#9a7122',
    fillBottom: '#6a4c14',
    stroke: '#cfa142',
    patternColor: '#be8f31',
  },
  mountains: {
    label: 'Mountains',
    resource: 'iron',
    fillTop: '#4a5362',
    fillBottom: '#2d343f',
    stroke: '#78869a',
    patternColor: '#6f7c91',
  },
  wasteland: {
    label: 'Wasteland',
    resource: null,
    fillTop: '#5b4b38',
    fillBottom: '#3a2f22',
    stroke: '#8a7357',
    patternColor: '#7a654b',
  },
};

export const EMPTY_RESOURCES: PlayerResources = {
  timber: 0,
  brick: 0,
  wool: 0,
  grain: 0,
  iron: 0,
};

export const BUILD_COSTS: {
  road: Partial<PlayerResources>;
  village: Partial<PlayerResources>;
  stronghold: Partial<PlayerResources>;
  citadel: Partial<PlayerResources>;
  decree: Partial<PlayerResources>;
} = {
  road: { timber: 1, brick: 1 },
  village: { timber: 1, brick: 1, wool: 1, grain: 1 },
  stronghold: { grain: 2, iron: 3 },
  citadel: { iron: 3, brick: 2, grain: 2 },
  decree: { wool: 1, grain: 1, iron: 1 },
};

export const BUILDING_VP: Record<BuildingType, number> = {
  village: 1,
  stronghold: 2,
  citadel: 3,
};

export const BUILDING_LIMITS = {
  road: 15,
  village: 5,
  stronghold: 4,
  citadel: 2,
};

export const DECREE_META: Record<
  DecreeType,
  {
    label: string;
    summary: string;
    countInDeck: number;
  }
> = {
  paladin: {
    label: 'Paladin',
    summary: 'Move the Outlaw Baron to a new hex and steal 1 random card from an adjacent rival.',
    countInDeck: 14,
  },
  royal_charter: {
    label: 'Royal Charter',
    summary: 'Worth 1 Victory Point. Held secret until you reach 10 VP on your turn.',
    countInDeck: 5,
  },
  kings_highway: {
    label: "King's Highway",
    summary: 'Immediately place 2 free King’s Roads on valid paths.',
    countInDeck: 2,
  },
  bountiful_harvest: {
    label: 'Bountiful Harvest',
    summary: 'Claim any 2 resource cards directly from the realm supply.',
    countInDeck: 2,
  },
  royal_tax: {
    label: 'Royal Tax',
    summary: 'Name 1 resource type; every other lord or lady must yield all cards of that kind.',
    countInDeck: 2,
  },
};

export const NUMBER_PIPS: Record<number, number> = {
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  8: 5,
  9: 4,
  10: 3,
  11: 2,
  12: 1,
};

export const NOBLE_PRESETS = [
  {
    id: 0,
    defaultName: 'Lord Cedric',
    houseTitle: 'House Ashvale',
    colorName: 'Crimson',
    colorHex: '#dc2626',
    accentBg: 'rgba(220, 38, 38, 0.16)',
    portraitUrl: '/src/assets/images/lord_portrait_crimson_1796816422225.jpg',
  },
  {
    id: 1,
    defaultName: 'Lady Isolde',
    houseTitle: 'House Tidecrest',
    colorName: 'Azure',
    colorHex: '#3b82f6',
    accentBg: 'rgba(59, 130, 246, 0.16)',
    portraitUrl: '/src/assets/images/lady_portrait_azure_1796816418920.jpg',
  },
  {
    id: 2,
    defaultName: 'Lord Rowan',
    houseTitle: 'House Thornwood',
    colorName: 'Emerald',
    colorHex: '#22c55e',
    accentBg: 'rgba(34, 197, 94, 0.16)',
    portraitUrl: '/src/assets/images/lord_portrait_emerald_1796816420963.jpg',
  },
  {
    id: 3,
    defaultName: 'Lady Aurelia',
    houseTitle: 'House Goldvein',
    colorName: 'Amber',
    colorHex: '#f59e0b',
    accentBg: 'rgba(245, 158, 11, 0.16)',
    portraitUrl: '/src/assets/images/lady_portrait_amber_1796816420117.jpg',
  },
];
