import type { TerrainTheme } from '../data/types';

export const THEMES: Record<string, TerrainTheme> = {
  meadow: { id: 'meadow', name: 'Overgrown Ruins', sky: ['#2f8fd6', '#cfeefb'], far: '#7fb3d6', mid: '#4f7f5a',
    dirt: ['#a8794c', '#5a3a22'], rim: '#24160c', grass: '#5a8a34', water: '#2a6f9e', stone: '#b09a78' },
  lab: { id: 'lab', name: 'Toxic Labworks', sky: ['#3f8f86', '#cfe8dc'], far: '#7fa79c', mid: '#3f6660',
    dirt: ['#8c929c', '#4a4f5a'], rim: '#1a1d24', grass: '#7ccf4a', water: '#3f8f2a', stone: '#c3c8d0' },
  swamp: { id: 'swamp', name: 'Spirit Bog', sky: ['#5a4f9a', '#f0c8a0'], far: '#7a6aa8', mid: '#3f5a48',
    dirt: ['#6f5f42', '#352a1c'], rim: '#18120a', grass: '#8aaa3a', water: '#2f5f52', stone: '#8f8670' },
  forge: { id: 'forge', name: 'Iron Foundry', sky: ['#a8502a', '#f2c890'], far: '#a8684c', mid: '#5a3a30',
    dirt: ['#7a625a', '#3a2c28'], rim: '#140e0c', grass: '#c88a3a', water: '#d8501a', stone: '#9a8a84' },
  // hand-made maps
  snow: { id: 'snow', name: 'Snow', sky: ['#1b2658', '#7a97dc'], far: '#5a73bd', mid: '#a9bfee',
    dirt: ['#e6effe', '#6272b0'], rim: '#2a1a2e', grass: '#ffffff', water: '#3f86c8', stone: '#8d9bcd' },
  castle: { id: 'castle', name: 'Castle', sky: ['#5b6fc4', '#ffd9a0'], far: '#8f8fd0', mid: '#5f8f6a',
    dirt: ['#a3b1d3', '#6a7299'], rim: '#2a1a2e', grass: '#8ed05a', water: '#2f7fb4', stone: '#a3b1d3' },
  sky: { id: 'sky', name: 'Sky', sky: ['#3f9be8', '#d8f1ff'], far: '#a9d3f5', mid: '#ffffff',
    dirt: ['#9a86b8', '#5f4f88'], rim: '#2a1a2e', grass: '#8ed05a', water: '#ffffff', stone: '#a99bc8' },
  dusk: { id: 'dusk', name: 'Umbral Spires', sky: ['#161230', '#5a3a7a'], far: '#3a2f5e', mid: '#251d3f',
    dirt: ['#5a4a72', '#241d36'], rim: '#0c0818', grass: '#9a6ad8', water: '#3a2a78', stone: '#7a6e96' },
};
