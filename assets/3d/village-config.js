/**
 * Cursed Village 3D Layout Blueprint
 * Defines streets, gothic houses, watchtower, cemetery, streetlamps, and trees
 * around the central Voting Plaza (radius ~9.5m).
 */
export const VILLAGE_HOUSES = [
    // Inner street ring flanking the central plaza
    { x: -17, z: -13, w: 6.2, h: 5.4, d: 5.6, rot: 0.42, chimney: true,  roofH: 3.4 },
    { x:  17, z: -13, w: 6.8, h: 5.8, d: 5.2, rot: -0.45, chimney: true,  roofH: 3.6 },
    { x: -20, z:   2, w: 5.8, h: 5.0, d: 6.4, rot: 1.52, chimney: false, roofH: 3.1 },
    { x:  20, z:   2, w: 6.0, h: 5.6, d: 6.2, rot: -1.55, chimney: true,  roofH: 3.5 },
    { x: -16, z:  16, w: 6.4, h: 4.8, d: 5.4, rot: 2.45, chimney: true,  roofH: 3.0 },
    { x:  16, z:  16, w: 6.2, h: 5.2, d: 5.8, rot: -2.42, chimney: false, roofH: 3.2 },
    // Outer street avenues
    { x:  -9, z: -26, w: 6.6, h: 6.2, d: 5.4, rot: 0.12, chimney: true,  roofH: 3.8 },
    { x:   9, z: -26, w: 5.8, h: 5.0, d: 5.6, rot: -0.14, chimney: false, roofH: 3.2 },
    { x: -27, z: -12, w: 5.4, h: 4.6, d: 5.0, rot: 0.85, chimney: false, roofH: 2.8 },
    { x:  27, z: -11, w: 5.8, h: 4.9, d: 5.2, rot: -0.82, chimney: true,  roofH: 3.0 }
];

export const WATCHTOWER_POS = { x: 0, z: -24.5 };

export const CEMETERY_ZONE = {
    centerX: 25,
    centerZ: 14,
    graves: [
        { x: 21.5, z: 11.0, rot: -0.18, cross: true },
        { x: 24.5, z: 10.5, rot:  0.12, cross: false },
        { x: 27.5, z: 11.8, rot: -0.25, cross: false },
        { x: 22.2, z: 14.4, rot:  0.08, cross: false },
        { x: 25.4, z: 14.8, rot: -0.14, cross: true },
        { x: 28.4, z: 15.2, rot:  0.22, cross: false },
        { x: 23.0, z: 17.8, rot: -0.09, cross: false },
        { x: 26.8, z: 18.0, rot:  0.16, cross: true }
    ]
};

export const STREET_LAMPS = [
    { x: -10.5, z: -10.5 },
    { x:  10.5, z: -10.5 },
    { x: -10.5, z:  10.5 },
    { x:  10.5, z:  10.5 },
    { x:   0.0, z: -16.8 },
    { x:  -5.5, z:  17.5 },
    { x:   5.5, z:  17.5 }
];

export const VILLAGE_TREES = [
    { x: -25, z: -22, s: 1.2 }, { x: -15, z: -24, s: 1.0 },
    { x:  16, z: -24, s: 1.15 }, { x: 26, z: -21, s: 1.25 },
    { x: -28, z:   1, s: 1.1 }, { x: -25, z:  13, s: 1.3 },
    { x: -19, z:  24, s: 1.05 }, { x:  -8, z:  25, s: 0.95 },
    { x:   9, z:  25, s: 1.1 }, { x:  19, z:  24, s: 1.2 },
    { x:  30, z:   5, s: 1.15 }, { x:  31, z:  19, s: 1.25 },
    { x: -13, z:  -4, s: 0.85 }, { x:  13, z:  -4, s: 0.85 },
    { x: -29, z:  -6, s: 1.1 }, { x:   0, z: -33, s: 1.35 }
];
