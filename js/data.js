// ============================================================================
// CAP NOIR — ARMATEUR MONDIAL : World Ports, Fleet Catalog, Contracts & State
// ============================================================================
window.CAP_DATA = (() => {
  'use strict';

  const STAGES = {
    1: { title: 'Vagues de Gerstner', sub: 'La mer se creuse et se soulève.' },
    2: { title: 'Textures PBR', sub: 'Le bois s’use et la coque rouille.' },
    3: { title: 'Reflets', sub: 'L’eau devient un miroir.' },
    4: { title: 'Bloom', sub: 'Le phare, le quai et les feux s’allument.' },
    5: { title: 'Lumière volumétrique', sub: 'Tu vois le faisceau traverser la pluie.' },
    6: { title: 'Étalonnage', sub: 'Les couleurs d’un film.' },
  };

  // 11 Major Real World Ports (including Marseille & Alger across the Mediterranean!)
  const PORTS = [
    {
      id: 'brest', name: 'Brest · Le Havre', country: 'France', region: 'Atlantique Nord',
      x: 0.476, y: 0.302, waveScale: 1.05, windKnots: 12, windDir: 0.4, currentKnots: 0.6,
      pilotFee: 450, style: 'brest', berthLabel: 'Quai du Commerce',
      exports: ['fishing', 'general', 'offshore'],
    },
    {
      id: 'marseille', name: 'Marseille · Joliette', country: 'France', region: 'Méditerranée',
      x: 0.508, y: 0.334, waveScale: 0.88, windKnots: 14, windDir: -0.6, currentKnots: 0.4,
      pilotFee: 650, style: 'marseille', berthLabel: 'Môle de la Joliette',
      exports: ['containers', 'oil', 'general', 'fishing'],
    },
    {
      id: 'alger', name: 'Alger · Port d’Alger', country: 'Algérie', region: 'Méditerranée',
      x: 0.498, y: 0.378, waveScale: 0.86, windKnots: 12, windDir: 0.5, currentKnots: 0.5,
      pilotFee: 620, style: 'alger', berthLabel: 'Gare Maritime · Quai d’Alger',
      exports: ['oil', 'lng', 'containers', 'general'],
    },
    {
      id: 'rotterdam', name: 'Rotterdam', country: 'Pays-Bas', region: 'Mer du Nord',
      x: 0.504, y: 0.276, waveScale: 1.15, windKnots: 16, windDir: 1.1, currentKnots: 0.9,
      pilotFee: 850, style: 'container', berthLabel: 'Europort Terminal 4',
      exports: ['containers', 'oil', 'bulk', 'general'],
    },
    {
      id: 'gibraltar', name: 'Gibraltar · Algésiras', country: 'Détroit', region: 'Atlantique / Méd.',
      x: 0.466, y: 0.374, waveScale: 1.12, windKnots: 15, windDir: 0.8, currentKnots: 1.3,
      pilotFee: 720, style: 'gibraltar', berthLabel: 'Môle Sud du Rocher',
      exports: ['containers', 'offshore', 'oil', 'bulk'],
    },
    {
      id: 'suez', name: 'Port-Saïd · Suez', country: 'Égypte', region: 'Canal de Suez',
      x: 0.586, y: 0.404, waveScale: 0.78, windKnots: 11, windDir: -1.1, currentKnots: 0.8,
      pilotFee: 960, style: 'container', berthLabel: 'Terminal Est Canal',
      exports: ['containers', 'oil', 'lng', 'bulk'],
    },
    {
      id: 'dubai', name: 'Dubaï · Jebel Ali', country: 'Émirats', region: 'Golfe Persique',
      x: 0.654, y: 0.436, waveScale: 0.75, windKnots: 10, windDir: 0.2, currentKnots: 0.5,
      pilotFee: 1150, style: 'oil', berthLabel: 'Terminal Pétrolier Al-Mina',
      exports: ['oil', 'lng', 'containers', 'offshore'],
    },
    {
      id: 'singapore', name: 'Singapour', country: 'Singapour', region: 'Détroit de Malacca',
      x: 0.790, y: 0.556, waveScale: 0.92, windKnots: 13, windDir: -0.3, currentKnots: 1.1,
      pilotFee: 1300, style: 'container', berthLabel: 'Pasir Panjang Berth 9',
      exports: ['containers', 'oil', 'lng', 'bulk'],
    },
    {
      id: 'tokyo', name: 'Tokyo · Yokohama', country: 'Japon', region: 'Pacifique Ouest',
      x: 0.884, y: 0.372, waveScale: 1.28, windKnots: 18, windDir: 1.4, currentKnots: 0.9,
      pilotFee: 1450, style: 'container', berthLabel: 'Daikoku Pier C',
      exports: ['containers', 'lng', 'bulk', 'general'],
    },
    {
      id: 'newyork', name: 'New York · Newark', country: 'États-Unis', region: 'Atlantique Nord',
      x: 0.280, y: 0.344, waveScale: 1.22, windKnots: 17, windDir: -1.3, currentKnots: 1.0,
      pilotFee: 1350, style: 'container', berthLabel: 'Port Newark Berth 12',
      exports: ['containers', 'oil', 'bulk', 'general'],
    },
    {
      id: 'santos', name: 'Santos', country: 'Brésil', region: 'Atlantique Sud',
      x: 0.354, y: 0.692, waveScale: 1.08, windKnots: 13, windDir: 0.6, currentKnots: 0.7,
      pilotFee: 920, style: 'bulk', berthLabel: 'Cais Saboó Vrac',
      exports: ['bulk', 'oil', 'offshore', 'containers'],
    },
  ];

  // Cargo sectors
  const CARGO_TYPES = {
    fishing:    { label: 'Marée & Cabotage', icon: '🐟', color: '#38bdf8', baseRate: 1.0 },
    general:    { label: 'Fret Général',     icon: '📦', color: '#fbbf24', baseRate: 1.25 },
    offshore:   { label: 'Offshore & Assistance', icon: '🛟', color: '#fb923c', baseRate: 1.5 },
    bulk:       { label: 'Vrac (Minerai / Blé)', icon: '⛰️', color: '#a78bfa', baseRate: 1.75 },
    containers: { label: 'Conteneurs EVP',   icon: '🧱', color: '#34d399', baseRate: 2.2 },
    oil:        { label: 'Pétrole Brut',     icon: '🛢️', color: '#f87171', baseRate: 2.7 },
    lng:        { label: 'Gaz GNL',          icon: '🔥', color: '#60a5fa', baseRate: 3.3 },
  };

  // 7 Distinct 3D Ship Classes with Realistic Handling Physics Parameters!
  const SHIP_CLASSES = [
    {
      id: 'trawler',
      name: 'Caboteur Chalutier',
      defaultShipName: 'CAP NOIR',
      role: 'Cabotage & Marée',
      price: 2500,
      capacityLabel: '120 t',
      cargos: ['fishing', 'general'],
      // Physical & 3D dimensions (meters scaled nicely to harbor!)
      length: 10.0, beam: 4.0, scale: 1.0,
      maxKnots: 15.0, maxRevKnots: 5.5,
      twinScrew: false,
      hasBowThruster: true, hasSternThruster: false,
      bowThrustPower: 1.9, sternThrustPower: 0,
      mass: 1.0, inertia: 1.0, accel: 2.2, rudderTurn: 1.05, windage: 0.45,
      hornFreq: 112, engineFreq: 38, camDist: 17.5, camHeight: 6.4,
      desc: 'Agile et économique. Parfait premier navire pour lancer votre compagnie.',
    },
    {
      id: 'tug',
      name: 'Remorqueur Portuaire',
      defaultShipName: 'ABEILLE BREIZH',
      role: 'Remorquage & Offshore',
      price: 4200,
      capacityLabel: '180 t · 85 t traction',
      cargos: ['offshore', 'general', 'fishing'],
      length: 12.0, beam: 5.0, scale: 1.05,
      maxKnots: 14.5, maxRevKnots: 8.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.4, sternThrustPower: 3.0,
      mass: 1.35, inertia: 0.95, accel: 3.1, rudderTurn: 1.35, windage: 0.50,
      hornFreq: 96, engineFreq: 34, camDist: 19.5, camHeight: 7.2,
      desc: 'Bimoteur ultra-coupleux avec propulseurs AV & AR. Pivote sur place.',
    },
    {
      id: 'psv',
      name: 'Ravitailleur Offshore PSV',
      defaultShipName: 'BOURBON IROISE',
      role: 'Ravitaillement Plateformes',
      price: 9200,
      capacityLabel: '1 400 t pont',
      cargos: ['offshore', 'general', 'containers'],
      length: 18.0, beam: 5.4, scale: 1.0,
      maxKnots: 16.5, maxRevKnots: 7.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.2, sternThrustPower: 2.8,
      mass: 2.1, inertia: 1.8, accel: 2.1, rudderTurn: 0.95, windage: 0.72,
      hornFreq: 86, engineFreq: 31, camDist: 25.0, camHeight: 9.2,
      desc: 'Grand pont arrière cargo, positionnement dynamique précis au quai.',
    },
    {
      id: 'bulker',
      name: 'Cargo Vraquier',
      defaultShipName: 'ARMOR BULK',
      role: 'Vrac (Minerai / Céréales)',
      price: 18500,
      capacityLabel: '28 000 t',
      cargos: ['bulk', 'general'],
      length: 25.0, beam: 6.4, scale: 1.0,
      maxKnots: 15.0, maxRevKnots: 5.0,
      twinScrew: false,
      hasBowThruster: true, hasSternThruster: false,
      bowThrustPower: 2.3, sternThrustPower: 0,
      mass: 3.8, inertia: 3.5, accel: 1.25, rudderTurn: 0.68, windage: 0.95,
      hornFreq: 70, engineFreq: 25, camDist: 33.0, camHeight: 12.2,
      desc: 'Grues de pont et cales lourdes. Forte inertie : anticipez vos freinages.',
    },
    {
      id: 'container',
      name: 'Porte-Conteneurs',
      defaultShipName: 'BRETAGNE EXPRESS',
      role: 'Fret Conteneurs Mondial',
      price: 34000,
      capacityLabel: '4 800 EVP',
      cargos: ['containers', 'general'],
      length: 30.0, beam: 7.0, scale: 1.0,
      maxKnots: 21.0, maxRevKnots: 6.2,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 2.9, sternThrustPower: 2.4,
      mass: 4.8, inertia: 4.6, accel: 1.35, rudderTurn: 0.66, windage: 1.45,
      hornFreq: 62, engineFreq: 23, camDist: 39.0, camHeight: 14.5,
      desc: 'Rapide sur les océans, mais très sensible au vent traversier au port !',
    },
    {
      id: 'tanker',
      name: 'Pétrolier Tanker VLCC',
      defaultShipName: 'OCÉAN TITAN',
      role: 'Transport Pétrole Brut',
      price: 58000,
      capacityLabel: '160 000 t brut',
      cargos: ['oil'],
      length: 34.0, beam: 7.8, scale: 1.0,
      maxKnots: 16.0, maxRevKnots: 5.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 2.6, sternThrustPower: 2.2,
      mass: 6.8, inertia: 6.5, accel: 0.92, rudderTurn: 0.54, windage: 1.15,
      hornFreq: 54, engineFreq: 19, camDist: 44.0, camHeight: 16.5,
      desc: 'Géant des mers. Inertie colossale : utilisez le bimoteur et les propulseurs.',
    },
    {
      id: 'lng',
      name: 'Méthanier GNL',
      defaultShipName: 'ARMORIQUE LNG',
      role: 'Gaz Naturel Liquéfié',
      price: 88000,
      capacityLabel: '174 000 m³ GNL',
      cargos: ['lng', 'oil'],
      length: 35.0, beam: 7.8, scale: 1.0,
      maxKnots: 19.5, maxRevKnots: 6.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.1, sternThrustPower: 2.7,
      mass: 6.2, inertia: 5.9, accel: 1.15, rudderTurn: 0.62, windage: 1.55,
      hornFreq: 50, engineFreq: 21, camDist: 45.0, camHeight: 17.0,
      desc: 'Fleuron haute technologie à cuves sphériques Moss. Contrats ultra-lucratifs.',
    },
  ];

  const getPort = (id) => PORTS.find((p) => p.id === id) || PORTS[0];
  const getShipClass = (id) => SHIP_CLASSES.find((s) => s.id === id) || SHIP_CLASSES[0];

  // Distance in nautical miles (approx visual chart distance scaled nicely)
  function portDistanceNm(pA, pB) {
    const dx = (pA.x - pB.x) * 21600;
    const dy = (pA.y - pB.y) * 10800;
    return Math.max(180, Math.round(Math.hypot(dx, dy)));
  }

  // Generate dynamic shipping contracts from a given port
  let contractSeq = 1;
  function generateContractsForPort(portId, count = 6) {
    const origin = getPort(portId);
    const others = PORTS.filter((p) => p.id !== portId);
    const list = [];
    const cargoTitles = {
      fishing:    ['Marée fraîche côtière', 'Casiers & glace portuaire', 'Cargaison chalutiers'],
      general:    ['Pièces industrielles', 'Fret palettisé urgent', 'Équipement maritime'],
      offshore:   ['Ravitaillement plateforme', 'Câbles sous-marins', 'Assistance remorquage'],
      bulk:       ['Minerai de fer brut', 'Blé & céréales vrac', 'Bauxite & charbon'],
      containers: ['Conteneurs réfrigérés', 'Électronique & pièces auto', 'Fret EVP express'],
      oil:        ['Pétrole brut Brent', 'Carburant aviation Jet-A1', 'Naphta & brut lourd'],
      lng:        ['Gaz naturel liquéfié (-162°C)', 'Cargaison GNL prioritaire', 'Approvisionnement terminal GNL'],
    };

    // Ensure at least 2 starter-compatible contracts so player always has jobs!
    const pool = [...others].sort(() => Math.random() - 0.5);
    const priorityDest = portId === 'marseille' ? 'alger' : (portId === 'alger' ? 'marseille' : null);
    if (priorityDest) {
      const idx = pool.findIndex((p) => p.id === priorityDest);
      if (idx > 0) pool.unshift(pool.splice(idx, 1)[0]);
    }
    for (let i = 0; i < Math.min(count, pool.length); i++) {
      const dest = pool[i];
      const dist = portDistanceNm(origin, dest);
      let cargoType;
      if (i === 0) cargoType = 'general';
      else if (i === 1) cargoType = origin.exports[0] || 'fishing';
      else {
        const allTypes = Object.keys(CARGO_TYPES);
        cargoType = Math.random() < 0.65
          ? origin.exports[Math.floor(Math.random() * origin.exports.length)]
          : allTypes[Math.floor(Math.random() * allTypes.length)];
      }
      const cMeta = CARGO_TYPES[cargoType];
      const titles = cargoTitles[cargoType];
      const title = titles[Math.floor(Math.random() * titles.length)];
      const reward = Math.round((780 + dist * 0.42) * cMeta.baseRate * (0.92 + Math.random() * 0.22) / 10) * 10;
      const fuelCost = Math.round(dist * 0.055 * (0.8 + cMeta.baseRate * 0.25));
      // Real-time transit duration in seconds (at 1x speed: 12s..38s so it feels alive & snappy on mobile!)
      const transitSec = Math.max(10, Math.min(36, Math.round(8 + dist / 260)));

      list.push({
        id: 'c_' + (contractSeq++),
        from: origin.id,
        to: dest.id,
        cargoType,
        title,
        distNm: dist,
        reward,
        fuelCost,
        transitSec,
        pilotFee: Math.round(dest.pilotFee * (0.75 + cMeta.baseRate * 0.3)),
      });
    }
    return list;
  }

  // Persistent Company State
  const SAVE_KEY = 'cap_noir_armateur_v4';

  function createInitialRivals() {
    const defs = [
      { id: 'r_breizh', name: 'Breizh Offshore SAS', color: '#fb923c', specialty: 'Offshore & Cabotage', cash: 7400, fleetCount: 2, ships: [{ from: 'brest', to: 'rotterdam', progress: 0.35, speed: 0.032 }, { from: 'marseille', to: 'alger', progress: 0.55, speed: 0.034 }] },
      { id: 'r_pacific', name: 'Pacific Bulk Corp', color: '#a78bfa', specialty: 'Vrac & Minerais', cash: 24500, fleetCount: 3, ships: [{ from: 'santos', to: 'gibraltar', progress: 0.2, speed: 0.022 }, { from: 'singapore', to: 'tokyo', progress: 0.6, speed: 0.026 }] },
      { id: 'r_atlas', name: 'Atlas Oil Maritime', color: '#f87171', specialty: 'Pétrole Brut & GNL', cash: 58000, fleetCount: 4, ships: [{ from: 'alger', to: 'marseille', progress: 0.3, speed: 0.032 }, { from: 'dubai', to: 'suez', progress: 0.45, speed: 0.025 }] },
      { id: 'r_nord', name: 'Nordic Container Line', color: '#38bdf8', specialty: 'Conteneurs Mondiaux', cash: 96000, fleetCount: 5, ships: [{ from: 'singapore', to: 'dubai', progress: 0.15, speed: 0.024 }, { from: 'newyork', to: 'rotterdam', progress: 0.52, speed: 0.023 }] },
    ];
    return defs;
  }

  function createFreshCompany() {
    return {
      companyName: 'MA COMPAGNIE MARITIME',
      homePortId: 'marseille',
      cash: 4500,
      reputation: 1,
      totalEarnings: 0,
      manualDockings: 0,
      completedContracts: 0,
      stage: 6,
      timeScale: 1,
      selectedShipUid: null,
      fleet: [], // Player starts with 4 500 € and buys their very first ship at the Shipyard!
      rivals: createInitialRivals(),
      contractsByPort: {
        marseille: generateContractsForPort('marseille', 6),
        alger: generateContractsForPort('alger', 6),
        brest: generateContractsForPort('brest', 6),
      },
      marketEvent: {
        title: 'Ligne Méditerranée Marseille ↔ Alger très active (+20 %)',
        cargoType: 'general',
        mult: 1.2,
      },
    };
  }

  function loadCompany() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createFreshCompany();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.fleet)) return createFreshCompany();
      if (!parsed.contractsByPort) parsed.contractsByPort = {};
      if (!Array.isArray(parsed.rivals) || parsed.rivals.length === 0) parsed.rivals = createInitialRivals();
      if (!parsed.homePortId) parsed.homePortId = 'brest';
      return parsed;
    } catch {
      return createFreshCompany();
    }
  }

  function saveCompany(company) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(company));
    } catch {}
  }

  function companyValuation(company) {
    const fleetVal = (company.fleet || []).reduce((sum, s) => sum + Math.round(getShipClass(s.classId).price * 0.85), 0);
    return Math.round((company.cash || 0) + fleetVal);
  }

  return {
    STAGES,
    PORTS,
    CARGO_TYPES,
    SHIP_CLASSES,
    getPort,
    getShipClass,
    portDistanceNm,
    generateContractsForPort,
    createFreshCompany,
    loadCompany,
    saveCompany,
    companyValuation,
  };
})();
