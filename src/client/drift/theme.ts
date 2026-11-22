export type DriftTheme = {
  id: string;
  name: string;
  scene: {
    skyTop: string;
    skyMid: string;
    skyLow: string;
    bloomA: string;
    bloomB: string;
    bloomC: string;
    ray: string;
  };
  terrain: {
    base: string;
    deep: string;
    top: string;
    topLight: string;
    pore: string;
    shadow: string;
  };
  creature: {
    head: string;
    headLight: string;
    bodyStart: string;
    bodyMid: string;
    bodyEnd: string;
    ridge: string;
    glow: string;
    eye: string;
    cheek: string;
  };
  protein: {
    core: string;
    light: string;
    halo: string;
    leaf: string;
  };
  egg: {
    shell: string;
    shellShade: string;
    yolk: string;
    glow: string;
    dormant: string;
  };
  spike: {
    base: string;
    tip: string;
  };
  ink: string;
  paper: string;
  coral: string;
};

export const driftTheme: DriftTheme = {
  id: 'amniotic',
  name: 'Amniotic',
  scene: {
    skyTop: '#0d5d63',
    skyMid: '#073f49',
    skyLow: '#041d2b',
    bloomA: '#1c8a7c',
    bloomB: '#0b4b5c',
    bloomC: '#48283f',
    ray: '#9bf6d8',
  },
  terrain: {
    base: '#173e3d',
    deep: '#0e2c31',
    top: '#2d7a62',
    topLight: '#86dfaa',
    pore: '#0a252a',
    shadow: '#03151d',
  },
  creature: {
    head: '#b8f7da',
    headLight: '#e9fff3',
    bodyStart: '#48d2c4',
    bodyMid: '#2aa9b4',
    bodyEnd: '#236f8f',
    ridge: '#14606c',
    glow: '#7cf5dc',
    eye: '#082b34',
    cheek: '#ff9b9b',
  },
  protein: {
    core: '#ffd166',
    light: '#fff2bb',
    halo: '#ff9d76',
    leaf: '#8ff0b6',
  },
  egg: {
    shell: '#fff7e7',
    shellShade: '#ffd9cf',
    yolk: '#ff8e7a',
    glow: '#ffc2a8',
    dormant: '#54716d',
  },
  spike: {
    base: '#3e2638',
    tip: '#ff9e9e',
  },
  ink: '#f2fff7',
  paper: '#061d26',
  coral: '#ff9e8b',
};

export type DriftSkinLabels = {
  creature: string;
  protein: string;
  exit: string;
  current: string;
};

export const driftLabels: DriftSkinLabels = {
  creature: 'cell',
  protein: 'protein',
  exit: 'egg',
  current: 'current',
};
