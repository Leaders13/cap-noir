// ============================================================================
// CAP NOIR — ARMATEUR MONDIAL : 28 World Ports, 9 Ship Classes, Market & Rivals
// ============================================================================
window.CAP_DATA = (() => {
  'use strict';

  const CARGO_TYPES = {
    fishing:    { label: 'Pêche & Marée',    icon: '🐟', baseRate: 1.00, color: '#38bdf8' },
    general:    { label: 'Fret Général',     icon: '📦', baseRate: 1.18, color: '#a3e635' },
    offshore:   { label: 'Offshore & Rem.',  icon: '⚓', baseRate: 1.48, color: '#f59e0b' },
    bulk:       { label: 'Vrac & Minerais',  icon: '🪨', baseRate: 1.82, color: '#c084fc' },
    containers: { label: 'Conteneurs EVP',   icon: '🚢', baseRate: 2.35, color: '#22d3ee' },
    oil:        { label: 'Pétrole Brut',     icon: '🛢️', baseRate: 2.95, color: '#fb7185' },
    lng:        { label: 'Gaz Liquéfié GNL', icon: '❄️', baseRate: 3.65, color: '#67e8f9' },
  };

  // 28 Iconic World Port Cities with Realistic Map Coordinates & Bespoke 3D Styles!
  const PORTS = [
    // --- MÉDITERRANÉE & AFRIQUE DU NORD ---
    {
      id: 'marseille', name: 'Marseille · Joliette', country: 'France', region: 'Méditerranée',
      x: 0.506, y: 0.348, windKnots: 14, waveScale: 0.72, pilotFee: 360,
      style: 'marseille', berthLabel: 'Môle de la Joliette',
      exports: ['general', 'containers', 'oil', 'offshore'],
      desc: 'Docks ocre, MuCEM, Tour CMA CGM et Notre-Dame de la Garde.',
    },
    {
      id: 'alger', name: 'Alger · Port d’Alger', country: 'Algérie', region: 'Méditerranée',
      x: 0.500, y: 0.382, windKnots: 12, waveScale: 0.65, pilotFee: 330,
      style: 'alger', berthLabel: 'Quai d’El Djazaïr',
      exports: ['general', 'oil', 'lng', 'containers'],
      desc: 'Casbah blanche en terrasses, Makam Echahid et Gare Maritime.',
    },
    {
      id: 'barcelona', name: 'Barcelone · Port Vell', country: 'Espagne', region: 'Méditerranée',
      x: 0.491, y: 0.357, windKnots: 11, waveScale: 0.62, pilotFee: 340,
      style: 'med', berthLabel: 'Moll de Barcelona',
      exports: ['containers', 'general', 'bulk'],
      desc: 'Façade méditerranéenne, hôtel voile et grand hub ibérique.',
    },
    {
      id: 'genoa', name: 'Gênes · Porto Antico', country: 'Italie', region: 'Méditerranée',
      x: 0.520, y: 0.345, windKnots: 13, waveScale: 0.68, pilotFee: 350,
      style: 'med', berthLabel: 'Calata Sanità',
      exports: ['general', 'containers', 'bulk'],
      desc: 'Grand port historique italien adossé aux montagnes de Ligurie.',
    },
    {
      id: 'tangier', name: 'Tanger-Med', country: 'Maroc', region: 'Méditerranée',
      x: 0.471, y: 0.380, windKnots: 15, waveScale: 0.80, pilotFee: 380,
      style: 'container', berthLabel: 'Terminal TC4',
      exports: ['containers', 'general', 'bulk'],
      desc: 'Premier hub à conteneurs d’Afrique à l’entrée du détroit.',
    },
    {
      id: 'piraeus', name: 'Le Pirée · Athènes', country: 'Grèce', region: 'Méditerranée',
      x: 0.558, y: 0.369, windKnots: 14, waveScale: 0.70, pilotFee: 360,
      style: 'med', berthLabel: 'Jetée II · Pirée',
      exports: ['containers', 'general', 'bulk', 'offshore'],
      desc: 'Carrefour historique de la mer Égée et porte de l’Europe du Sud.',
    },

    // --- EUROPE ATLANTIQUE & MER DU NORD ---
    {
      id: 'brest', name: 'Brest · Port de Commerce', country: 'France', region: 'Europe',
      x: 0.472, y: 0.312, windKnots: 16, waveScale: 0.90, pilotFee: 320,
      style: 'brest', berthLabel: 'Quai de la Criée',
      exports: ['fishing', 'general', 'offshore'],
      desc: 'Port atlantique en granit et ardoise face aux houles d’Iroise.',
    },
    {
      id: 'lehavre', name: 'Le Havre · Port 2000', country: 'France', region: 'Europe',
      x: 0.487, y: 0.301, windKnots: 17, waveScale: 0.88, pilotFee: 410,
      style: 'brest', berthLabel: 'Quai de France',
      exports: ['containers', 'oil', 'general'],
      desc: 'Porte maritime de Paris sur la Manche, grand terminal conteneurs.',
    },
    {
      id: 'rotterdam', name: 'Rotterdam · Europort', country: 'Pays-Bas', region: 'Europe',
      x: 0.506, y: 0.283, windKnots: 18, waveScale: 0.92, pilotFee: 520,
      style: 'container', berthLabel: 'Terminal Maasvlakte',
      exports: ['containers', 'oil', 'bulk', 'general'],
      desc: 'Plus grand port d’Europe : portiques géants et trafic intense.',
    },
    {
      id: 'hamburg', name: 'Hambourg · Elbe', country: 'Allemagne', region: 'Europe',
      x: 0.525, y: 0.273, windKnots: 15, waveScale: 0.78, pilotFee: 480,
      style: 'container', berthLabel: 'Burchardkai',
      exports: ['containers', 'bulk', 'general'],
      desc: 'Porte maritime de l’Allemagne du Nord sur l’estuaire de l’Elbe.',
    },
    {
      id: 'gibraltar', name: 'Gibraltar · Détroit', country: 'UK', region: 'Europe',
      x: 0.471, y: 0.368, windKnots: 19, waveScale: 0.95, pilotFee: 420,
      style: 'gibraltar', berthLabel: 'Môle du Rocher',
      exports: ['oil', 'offshore', 'general'],
      desc: 'Le gigantesque Rocher de Gibraltar surplombe les quais.',
    },

    // --- MOYEN-ORIENT & MER ROUGE ---
    {
      id: 'suez', name: 'Port-Saïd · Suez', country: 'Égypte', region: 'Moyen-Orient',
      x: 0.585, y: 0.399, windKnots: 13, waveScale: 0.62, pilotFee: 480,
      style: 'container', berthLabel: 'Quai du Canal',
      exports: ['containers', 'oil', 'bulk', 'general'],
      desc: 'Entrée nord du Canal de Suez, passage clé Europe-Asie.',
    },
    {
      id: 'jeddah', name: 'Djeddah · Mer Rouge', country: 'Arabie Saoudite', region: 'Moyen-Orient',
      x: 0.606, y: 0.460, windKnots: 12, waveScale: 0.58, pilotFee: 470,
      style: 'oil', berthLabel: 'Terminal Islamique',
      exports: ['oil', 'lng', 'containers'],
      desc: 'Grand hub énergétique et commercial au cœur de la mer Rouge.',
    },
    {
      id: 'dubai', name: 'Dubaï · Jebel Ali', country: 'Émirats', region: 'Moyen-Orient',
      x: 0.649, y: 0.438, windKnots: 10, waveScale: 0.52, pilotFee: 560,
      style: 'oil', berthLabel: 'Terminal Pétrolier T3',
      exports: ['oil', 'lng', 'containers'],
      desc: 'Cuves pétrolières, torchère embrasée et skyline futuriste.',
    },

    // --- AFRIQUE ---
    {
      id: 'dakar', name: 'Dakar · Port Autonome', country: 'Sénégal', region: 'Afrique',
      x: 0.440, y: 0.494, windKnots: 14, waveScale: 0.80, pilotFee: 340,
      style: 'bulk', berthLabel: 'Môle 2 · Dakar',
      exports: ['fishing', 'bulk', 'general', 'containers'],
      desc: 'Carrefour stratégique de l’Atlantique Ouest-Africain.',
    },
    {
      id: 'abidjan', name: 'Abidjan · Vridi', country: 'Côte d’Ivoire', region: 'Afrique',
      x: 0.478, y: 0.556, windKnots: 12, waveScale: 0.76, pilotFee: 360,
      style: 'bulk', berthLabel: 'Quai Fruitier & Vrac',
      exports: ['bulk', 'containers', 'oil', 'general'],
      desc: 'Poumon maritime de l’Afrique de l’Ouest : cacao, vrac et conteneurs.',
    },
    {
      id: 'capetown', name: 'Le Cap · Table Bay', country: 'Afrique du Sud', region: 'Afrique',
      x: 0.542, y: 0.752, windKnots: 22, waveScale: 1.15, pilotFee: 490,
      style: 'capetown', berthLabel: 'Duncan Dock',
      exports: ['bulk', 'containers', 'offshore', 'fishing'],
      desc: 'Dominé par la célèbre Montagne de la Table et des vents soutenus.',
    },

    // --- ASIE & OCÉANIE ---
    {
      id: 'mumbai', name: 'Mumbai · Nhava Sheva', country: 'Inde', region: 'Asie',
      x: 0.696, y: 0.474, windKnots: 14, waveScale: 0.76, pilotFee: 460,
      style: 'container', berthLabel: 'Terminal JNPT',
      exports: ['containers', 'oil', 'bulk', 'general'],
      desc: 'Premier port à conteneurs d’Inde sur la mer d’Arabie.',
    },
    {
      id: 'singapore', name: 'Singapour · Tuas', country: 'Singapour', region: 'Asie',
      x: 0.784, y: 0.562, windKnots: 11, waveScale: 0.55, pilotFee: 620,
      style: 'singapore', berthLabel: 'Méga-Quai Marina',
      exports: ['containers', 'oil', 'lng', 'general'],
      desc: 'Skyline Marina Bay Sands aux 3 tours et hub mondial n°1.',
    },
    {
      id: 'hongkong', name: 'Hong Kong · Victoria', country: 'Chine', region: 'Asie',
      x: 0.818, y: 0.456, windKnots: 14, waveScale: 0.72, pilotFee: 580,
      style: 'shanghai', berthLabel: 'Kwai Tsing T9',
      exports: ['containers', 'general', 'bulk'],
      desc: 'Forêt de gratte-ciels illuminés surplombant la rade Victoria.',
    },
    {
      id: 'shanghai', name: 'Shanghai · Yangshan', country: 'Chine', region: 'Asie',
      x: 0.840, y: 0.398, windKnots: 16, waveScale: 0.82, pilotFee: 640,
      style: 'shanghai', berthLabel: 'Terminal Yangshan',
      exports: ['containers', 'bulk', 'general', 'lng'],
      desc: 'Tour Perle de l’Orient et plus grand port à conteneurs du monde.',
    },
    {
      id: 'tokyo', name: 'Tokyo · Baie de Tokyo', country: 'Japon', region: 'Asie',
      x: 0.892, y: 0.365, windKnots: 16, waveScale: 0.85, pilotFee: 600,
      style: 'shanghai', berthLabel: 'Quai Oi Terminal',
      exports: ['containers', 'lng', 'general'],
      desc: 'Baie industrielle haute technologie et porte maritime du Japon.',
    },
    {
      id: 'sydney', name: 'Sydney · Port Botany', country: 'Australie', region: 'Océanie',
      x: 0.916, y: 0.774, windKnots: 15, waveScale: 0.84, pilotFee: 560,
      style: 'sydney', berthLabel: 'Quai Circular & Botany',
      exports: ['bulk', 'lng', 'containers', 'general'],
      desc: 'Voiles blanches de l’Opéra de Sydney et arche du Harbour Bridge !',
    },

    // --- AMÉRIQUES ---
    {
      id: 'newyork', name: 'New York · Newark', country: 'USA', region: 'Amériques',
      x: 0.278, y: 0.342, windKnots: 18, waveScale: 0.90, pilotFee: 580,
      style: 'newyork', berthLabel: 'Port Elizabeth · Hudson',
      exports: ['containers', 'general', 'oil'],
      desc: 'Skyline de Manhattan, flèche illuminée et trafic transatlantique.',
    },
    {
      id: 'miami', name: 'Miami · Dodge Island', country: 'USA', region: 'Amériques',
      x: 0.258, y: 0.432, windKnots: 13, waveScale: 0.68, pilotFee: 450,
      style: 'newyork', berthLabel: 'Terminal Biscayne',
      exports: ['containers', 'general', 'offshore'],
      desc: 'Porte des Caraïbes, gratte-ciels blancs et fret express.',
    },
    {
      id: 'panama', name: 'Panama · Balboa', country: 'Panama', region: 'Amériques',
      x: 0.244, y: 0.514, windKnots: 11, waveScale: 0.58, pilotFee: 520,
      style: 'container', berthLabel: 'Quai des Écluses',
      exports: ['containers', 'bulk', 'lng', 'oil'],
      desc: 'Point névralgique entre Atlantique et Pacifique.',
    },
    {
      id: 'losangeles', name: 'Los Angeles · San Pedro', country: 'USA', region: 'Amériques',
      x: 0.145, y: 0.376, windKnots: 14, waveScale: 0.80, pilotFee: 570,
      style: 'newyork', berthLabel: 'Pier 400 · Pacifique',
      exports: ['containers', 'oil', 'general'],
      desc: 'Plus grand port des États-Unis ouvert sur tout le Pacifique.',
    },
    {
      id: 'santos', name: 'Santos · São Paulo', country: 'Brésil', region: 'Amériques',
      x: 0.354, y: 0.694, windKnots: 14, waveScale: 0.78, pilotFee: 440,
      style: 'bulk', berthLabel: 'Terminal Céréalier Sud',
      exports: ['bulk', 'oil', 'general', 'containers'],
      desc: 'Silos à grains géants et premier port d’Amérique du Sud.',
    },
  ];

  // 9 Progressive 3D Ship Classes (from Starter Coaster to Mega LNG Carrier!)
  const SHIP_CLASSES = [
    {
      id: 'trawler',
      name: 'Caboteur / Chalutier',
      defaultShipName: 'CAP NOIR I',
      role: 'Pêche & Fret Côtier',
      price: 2500,
      capacityLabel: '140 t',
      cargos: ['fishing', 'general'],
      length: 13.5, beam: 4.5, scale: 1.0,
      maxKnots: 12.5, maxRevKnots: 5.5,
      twinScrew: false,
      hasBowThruster: true, hasSternThruster: false,
      bowThrustPower: 3.1, sternThrustPower: 0,
      mass: 1.0, inertia: 1.0, accel: 2.3, rudderTurn: 1.15, windage: 0.45,
      hornFreq: 132, engineFreq: 42, camDist: 21.5, camHeight: 7.4,
      desc: 'Idéal pour démarrer. Agile, économique et équipé d’un propulseur d’étrave.',
    },
    {
      id: 'tug',
      name: 'Remorqueur Portuaire',
      defaultShipName: 'ABEILLE BREIZH',
      role: 'Assistance & Offshore',
      price: 4200,
      capacityLabel: '80 t traction',
      cargos: ['offshore', 'general'],
      length: 12.6, beam: 5.2, scale: 1.0,
      maxKnots: 14.0, maxRevKnots: 8.5,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 4.2, sternThrustPower: 3.8,
      mass: 1.35, inertia: 1.15, accel: 3.2, rudderTurn: 1.45, windage: 0.38,
      hornFreq: 108, engineFreq: 36, camDist: 21.0, camHeight: 7.6,
      desc: 'Bimoteur nerveux avec propulseurs AV+AR. Pivote sur place à la passerelle !',
    },
    {
      id: 'coaster',
      name: 'Cargo Côtier',
      defaultShipName: 'MEDITERRANEA',
      role: 'Fret Général & Petit Vrac',
      price: 7800,
      capacityLabel: '2 400 t',
      cargos: ['general', 'bulk', 'fishing'],
      length: 18.5, beam: 5.2, scale: 1.0,
      maxKnots: 14.5, maxRevKnots: 5.5,
      twinScrew: false,
      hasBowThruster: true, hasSternThruster: false,
      bowThrustPower: 2.9, sternThrustPower: 0,
      mass: 2.1, inertia: 1.9, accel: 1.95, rudderTurn: 0.94, windage: 0.62,
      hornFreq: 96, engineFreq: 33, camDist: 25.5, camHeight: 9.2,
      desc: 'Polyvalent et rentable ! Débloque les contrats de vrac et les lignes moyennes.',
    },
    {
      id: 'psv',
      name: 'Navire Offshore PSV',
      defaultShipName: 'IROISE SUPPLY',
      role: 'Ravitaillement Plateformes',
      price: 13500,
      capacityLabel: '4 200 t pont',
      cargos: ['offshore', 'general', 'bulk'],
      length: 19.5, beam: 5.6, scale: 1.0,
      maxKnots: 16.0, maxRevKnots: 7.2,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.6, sternThrustPower: 3.1,
      mass: 2.3, inertia: 2.1, accel: 2.35, rudderTurn: 1.05, windage: 0.72,
      hornFreq: 86, engineFreq: 31, camDist: 27.0, camHeight: 9.8,
      desc: 'Passerelle haute à l’avant, bimoteur et double propulseur ultra-précis.',
    },
    {
      id: 'bulker',
      name: 'Cargo Vraquier Panamax',
      defaultShipName: 'ARMOR BULK',
      role: 'Vrac (Minerai / Céréales)',
      price: 24000,
      capacityLabel: '38 000 t',
      cargos: ['bulk', 'general'],
      length: 25.0, beam: 6.4, scale: 1.0,
      maxKnots: 15.5, maxRevKnots: 5.0,
      twinScrew: false,
      hasBowThruster: true, hasSternThruster: false,
      bowThrustPower: 2.4, sternThrustPower: 0,
      mass: 3.8, inertia: 3.5, accel: 1.25, rudderTurn: 0.68, windage: 0.95,
      hornFreq: 70, engineFreq: 25, camDist: 33.0, camHeight: 12.2,
      desc: 'Grues de pont et cales lourdes. Forte inertie : anticipez vos freinages.',
    },
    {
      id: 'feeder',
      name: 'Feeder Porte-Conteneurs',
      defaultShipName: 'ATLAS FEEDER',
      role: 'Lignes Conteneurs Rapides',
      price: 42000,
      capacityLabel: '2 800 EVP',
      cargos: ['containers', 'general'],
      length: 24.0, beam: 6.2, scale: 1.0,
      maxKnots: 19.5, maxRevKnots: 6.2,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.2, sternThrustPower: 2.7,
      mass: 3.4, inertia: 3.1, accel: 1.75, rudderTurn: 0.82, windage: 1.15,
      hornFreq: 68, engineFreq: 26, camDist: 32.0, camHeight: 12.0,
      desc: 'Votre porte d’entrée sur le marché ultra-rentable des conteneurs mondiaux !',
    },
    {
      id: 'container',
      name: 'Méga Porte-Conteneurs',
      defaultShipName: 'BRETAGNE EXPRESS',
      role: 'Fret Conteneurs Intercontinental',
      price: 75000,
      capacityLabel: '18 000 EVP',
      cargos: ['containers', 'general'],
      length: 30.0, beam: 7.0, scale: 1.0,
      maxKnots: 22.0, maxRevKnots: 6.4,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 2.9, sternThrustPower: 2.4,
      mass: 4.8, inertia: 4.6, accel: 1.38, rudderTurn: 0.66, windage: 1.45,
      hornFreq: 62, engineFreq: 23, camDist: 39.0, camHeight: 14.5,
      desc: 'Colosse rapide sur les océans, très sensible au vent traversier au port !',
    },
    {
      id: 'tanker',
      name: 'Supertanker Pétrolier VLCC',
      defaultShipName: 'OCÉAN TITAN',
      role: 'Transport Pétrole Brut',
      price: 120000,
      capacityLabel: '250 000 t brut',
      cargos: ['oil'],
      length: 34.0, beam: 7.8, scale: 1.0,
      maxKnots: 16.5, maxRevKnots: 5.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 2.6, sternThrustPower: 2.2,
      mass: 6.8, inertia: 6.5, accel: 0.94, rudderTurn: 0.54, windage: 1.15,
      hornFreq: 54, engineFreq: 19, camDist: 44.0, camHeight: 16.5,
      desc: 'Géant des mers. Inertie colossale : maîtrisez le bimoteur et les propulseurs.',
    },
    {
      id: 'lng',
      name: 'Méthanier GNL Géant',
      defaultShipName: 'ARMORIQUE LNG',
      role: 'Gaz Naturel Liquéfié',
      price: 185000,
      capacityLabel: '174 000 m³ GNL',
      cargos: ['lng', 'oil'],
      length: 35.0, beam: 7.8, scale: 1.0,
      maxKnots: 20.0, maxRevKnots: 6.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.1, sternThrustPower: 2.7,
      mass: 6.2, inertia: 5.9, accel: 1.18, rudderTurn: 0.62, windage: 1.55,
      hornFreq: 50, engineFreq: 21, camDist: 45.0, camHeight: 17.0,
      desc: 'Fleuron haute technologie à cuves sphériques Moss. Contrats records !',
    },
  ];

  // Ship Upgrades (Buyable per vessel in Fleet tab!)
  const UPGRADES = {
    engine: { id: 'engine', label: 'Moteurs +18%', icon: '⚙️', costPct: 0.22, desc: 'Traversée plus rapide + meilleure poussée 3D' },
    cargo:  { id: 'cargo',  label: 'Cales +22%',   icon: '📦', costPct: 0.26, desc: '+22 % de revenus sur chaque contrat' },
    eco:    { id: 'eco',    label: 'Éco-Fuel -30%',icon: '⛽', costPct: 0.16, desc: '-30 % sur les coûts de carburant' },
  };

  // Dynamic Rotating Global Market Booms (encourages sending ships worldwide!)
  const MARKET_EVENTS = [
    { title: '🔥 Boom Conteneurs Asie-Pacifique (+35 %)', region: 'Asie', cargoType: 'containers', mult: 1.35 },
    { title: '🔥 Pic Pétrole & GNL Moyen-Orient (+35 %)', region: 'Moyen-Orient', cargoType: 'oil', mult: 1.35 },
    { title: '🔥 Trafic Méditerranée en hausse (+30 %)', region: 'Méditerranée', cargoType: 'general', mult: 1.30 },
    { title: '🔥 Export Céréales & Vrac Amériques (+35 %)', region: 'Amériques', cargoType: 'bulk', mult: 1.35 },
    { title: '🔥 Ruée Fret & Ressources Afrique (+30 %)', region: 'Afrique', cargoType: 'bulk', mult: 1.30 },
    { title: '🔥 Lignes Europe & Mer du Nord tendues (+30 %)', region: 'Europe', cargoType: 'containers', mult: 1.30 },
    { title: '🔥 Demande GNL Océanie & Asie (+40 %)', region: 'Océanie', cargoType: 'lng', mult: 1.40 },
  ];

  const getPort = (id) => PORTS.find((p) => p.id === id) || PORTS[0];
  const getShipClass = (id) => SHIP_CLASSES.find((s) => s.id === id) || SHIP_CLASSES[0];
  const getUpgradeCost = (shipClass, upgKey) => Math.round((shipClass.price * UPGRADES[upgKey].costPct) / 50) * 50;

  function portDistanceNm(pA, pB) {
    const dx = (pA.x - pB.x) * 21600;
    const dy = (pA.y - pB.y) * 10800;
    return Math.max(160, Math.round(Math.hypot(dx, dy)));
  }

  let contractSeq = 1;
  function generateContractsForPort(portId, count = 8, marketEvent = null) {
    const origin = getPort(portId);
    const others = PORTS.filter((p) => p.id !== portId);
    const list = [];
    const cargoTitles = {
      fishing:    ['Marée fraîche côtière', 'Casiers & glace portuaire', 'Thoniers & produits de la mer'],
      general:    ['Pièces industrielles', 'Fret palettisé urgent', 'Équipement maritime', 'Matériaux de construction'],
      offshore:   ['Ravitaillement plateforme', 'Câbles sous-marins', 'Assistance remorquage', 'Éolien offshore'],
      bulk:       ['Minerai de fer brut', 'Blé & céréales vrac', 'Bauxite & charbon', 'Soja & engrais vrac'],
      containers: ['Conteneurs réfrigérés', 'Électronique & pièces auto', 'Fret EVP express', 'Textile & hi-tech'],
      oil:        ['Pétrole brut Brent', 'Carburant aviation Jet-A1', 'Naphta & brut lourd', 'Hydrocarbures raffinés'],
      lng:        ['Gaz naturel liquéfié (-162°C)', 'Cargaison GNL prioritaire', 'Approvisionnement terminal GNL'],
    };

    // Sort others by distance to guarantee a rich mix of Regional, Medium, and Long-Haul World routes!
    const byDist = [...others].sort((a, b) => portDistanceNm(origin, a) - portDistanceNm(origin, b));
    const nearPool = byDist.slice(0, 7).sort(() => Math.random() - 0.5);
    const midPool  = byDist.slice(7, 17).sort(() => Math.random() - 0.5);
    const farPool  = byDist.slice(17).sort(() => Math.random() - 0.5);

    // Pick balanced destinations across the globe!
    const chosen = [];
    const pushUnique = (p) => { if (p && !chosen.includes(p)) chosen.push(p); };
    // 3 regional/nearby, 3 medium continental, 2 long-haul intercontinental
    nearPool.slice(0, 3).forEach(pushUnique);
    midPool.slice(0, 3).forEach(pushUnique);
    farPool.slice(0, 2).forEach(pushUnique);
    while (chosen.length < count && others.length > chosen.length) {
      pushUnique(others[Math.floor(Math.random() * others.length)]);
    }

    for (let i = 0; i < Math.min(count, chosen.length); i++) {
      const dest = chosen[i];
      const dist = portDistanceNm(origin, dest);
      let cargoType;
      if (i === 0) cargoType = 'general';
      else if (i === 1) cargoType = origin.exports[0] || 'general';
      else if (i === 2) cargoType = (origin.exports.includes('offshore') || Math.random() < 0.35) ? 'offshore' : 'bulk';
      else {
        const allTypes = Object.keys(CARGO_TYPES);
        cargoType = Math.random() < 0.68
          ? origin.exports[Math.floor(Math.random() * origin.exports.length)]
          : allTypes[Math.floor(Math.random() * allTypes.length)];
      }

      const cMeta = CARGO_TYPES[cargoType];
      const titles = cargoTitles[cargoType];
      const title = titles[Math.floor(Math.random() * titles.length)];

      // Market event bonus check
      let boom = false;
      let eventMult = 1.0;
      if (marketEvent && (origin.region === marketEvent.region || dest.region === marketEvent.region || cargoType === marketEvent.cargoType)) {
        eventMult = marketEvent.mult;
        boom = true;
      }

      const reward = Math.round((780 + dist * 0.48) * cMeta.baseRate * eventMult * (0.92 + Math.random() * 0.22) / 10) * 10;
      const fuelCost = Math.round(dist * 0.052 * (0.78 + cMeta.baseRate * 0.24));
      const transitSec = Math.max(9, Math.min(38, Math.round(7 + dist / 340)));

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
        boom,
        pilotFee: Math.round(dest.pilotFee * (0.75 + cMeta.baseRate * 0.3)),
      });
    }
    return list;
  }

  // Persistent Company State
  const SAVE_KEY = 'cap_noir_armateur_v5';

  function createInitialRivals() {
    return [
      {
        id: 'r_breizh', name: 'Breizh Offshore SAS', color: '#fb923c', specialty: 'Cabotage & Offshore',
        cash: 8500, fleetCount: 2,
        ships: [{ from: 'brest', to: 'lehavre', progress: 0.35, speed: 0.036 }, { from: 'dakar', to: 'tangier', progress: 0.55, speed: 0.028 }],
      },
      {
        id: 'r_medlink', name: 'MedLink Maritime', color: '#4ade80', specialty: 'Méditerranée & Afrique',
        cash: 22000, fleetCount: 3,
        ships: [{ from: 'marseille', to: 'alger', progress: 0.45, speed: 0.038 }, { from: 'barcelona', to: 'piraeus', progress: 0.2, speed: 0.031 }, { from: 'genoa', to: 'suez', progress: 0.65, speed: 0.029 }],
      },
      {
        id: 'r_pacific', name: 'Pacific Bulk Corp', color: '#a78bfa', specialty: 'Vrac & Minerais Mondiaux',
        cash: 56000, fleetCount: 4,
        ships: [{ from: 'santos', to: 'capetown', progress: 0.25, speed: 0.021 }, { from: 'sydney', to: 'shanghai', progress: 0.6, speed: 0.023 }, { from: 'abidjan', to: 'rotterdam', progress: 0.4, speed: 0.024 }],
      },
      {
        id: 'r_atlas', name: 'Atlas Oil Tankers', color: '#f87171', specialty: 'Pétrole Brut VLCC',
        cash: 118000, fleetCount: 5,
        ships: [{ from: 'dubai', to: 'mumbai', progress: 0.3, speed: 0.030 }, { from: 'jeddah', to: 'suez', progress: 0.5, speed: 0.034 }, { from: 'alger', to: 'newyork', progress: 0.2, speed: 0.020 }],
      },
      {
        id: 'r_nord', name: 'Nordic Container Line', color: '#38bdf8', specialty: 'Méga Conteneurs',
        cash: 215000, fleetCount: 6,
        ships: [{ from: 'rotterdam', to: 'newyork', progress: 0.52, speed: 0.024 }, { from: 'singapore', to: 'hamburg', progress: 0.15, speed: 0.019 }, { from: 'losangeles', to: 'tokyo', progress: 0.7, speed: 0.022 }],
      },
      {
        id: 'r_nippon', name: 'Nippon LNG Express', color: '#facc15', specialty: 'GNL & Asie-Pacifique',
        cash: 340000, fleetCount: 7,
        ships: [{ from: 'tokyo', to: 'sydney', progress: 0.4, speed: 0.024 }, { from: 'dubai', to: 'hongkong', progress: 0.65, speed: 0.022 }, { from: 'panama', to: 'miami', progress: 0.3, speed: 0.036 }],
      },
    ];
  }

  function createFreshCompany() {
    const initialEvent = MARKET_EVENTS[0];
    return {
      companyName: 'MA COMPAGNIE MARITIME',
      homePortId: 'marseille',
      cash: 4500,
      loanDebt: 0,
      reputation: 1,
      totalEarnings: 0,
      manualDockings: 0,
      completedContracts: 0,
      stage: 6,
      timeScale: 1,
      selectedShipUid: null,
      fleet: [],
      rivals: createInitialRivals(),
      contractsByPort: {
        marseille: generateContractsForPort('marseille', 8, initialEvent),
        alger: generateContractsForPort('alger', 8, initialEvent),
        rotterdam: generateContractsForPort('rotterdam', 8, initialEvent),
        newyork: generateContractsForPort('newyork', 8, initialEvent),
        singapore: generateContractsForPort('singapore', 8, initialEvent),
      },
      marketEvent: initialEvent,
      eventTimer: 0,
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
      if (!parsed.homePortId) parsed.homePortId = 'marseille';
      if (typeof parsed.loanDebt !== 'number') parsed.loanDebt = 0;
      if (!parsed.marketEvent) parsed.marketEvent = MARKET_EVENTS[0];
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

  function shipValue(ship) {
    const sc = getShipClass(ship.classId);
    let val = sc.price;
    const up = ship.upgrades || {};
    for (const k of Object.keys(UPGRADES)) {
      if (up[k]) val += getUpgradeCost(sc, k);
    }
    return Math.round(val);
  }

  function companyValuation(company) {
    const fleetVal = (company.fleet || []).reduce((sum, s) => sum + Math.round(shipValue(s) * 0.85), 0);
    return Math.max(0, Math.round((company.cash || 0) + fleetVal - (company.loanDebt || 0)));
  }

  const STAGES = {
    1: { title: 'Maquette Brute', sub: 'Géométrie 3D simple, océan plat' },
    2: { title: 'Houle & Écume', sub: 'Vagues Gerstner + embruns' },
    3: { title: 'Textures PBR', sub: 'Acier, bois, béton et grues détaillés' },
    4: { title: 'Nuit & Bloom', sub: 'Reflets Fresnel + halos lumineux' },
    5: { title: 'Pluie & Phare', sub: 'Faisceau volumétrique + averse' },
    6: { title: 'Rendu Cinéma', sub: 'Étalonnage ACES Filmic complet' },
  };

  return {
    STAGES,
    CARGO_TYPES,
    PORTS,
    SHIP_CLASSES,
    UPGRADES,
    MARKET_EVENTS,
    getPort,
    getShipClass,
    getUpgradeCost,
    shipValue,
    portDistanceNm,
    generateContractsForPort,
    createFreshCompany,
    loadCompany,
    saveCompany,
    companyValuation,
  };
})();
