// ============================================================================
// CAP NOIR — ARMATEUR MONDIAL : Real GPS 28 World Ports, Sea-Route Graph, 9 Ships
// ============================================================================
window.CAP_DATA = (() => {
  'use strict';

  const STAGES = {
    1: { title: 'Maquette Brute', sub: 'Géométrie 3D simple, océan plat' },
    2: { title: 'Houle & Écume', sub: 'Vagues Gerstner + embruns' },
    3: { title: 'Textures PBR', sub: 'Acier, bois, béton et grues détaillés' },
    4: { title: 'Nuit & Bloom', sub: 'Reflets Fresnel + halos lumineux' },
    5: { title: 'Pluie & Phare', sub: 'Faisceau volumétrique + averse' },
    6: { title: 'Rendu Cinéma', sub: 'Étalonnage ACES Filmic complet' },
  };

  const CARGO_TYPES = {
    fishing:    { label: 'Pêche & Marée',    icon: '🐟', baseRate: 1.00, color: '#38bdf8' },
    general:    { label: 'Fret Général',     icon: '📦', baseRate: 1.18, color: '#a3e635' },
    offshore:   { label: 'Offshore & Rem.',  icon: '⚓', baseRate: 1.48, color: '#f59e0b' },
    bulk:       { label: 'Vrac & Minerais',  icon: '🪨', baseRate: 1.82, color: '#c084fc' },
    containers: { label: 'Conteneurs EVP',   icon: '🚢', baseRate: 2.35, color: '#22d3ee' },
    oil:        { label: 'Pétrole Brut',     icon: '🛢️', baseRate: 2.95, color: '#fb7185' },
    lng:        { label: 'Gaz Liquéfié GNL', icon: '❄️', baseRate: 3.65, color: '#67e8f9' },
  };

  // 7 Official Real-World Maritime Company Licenses (Unlockable in Boutique VIP!)
  const COMPANY_LICENSES = [
    {
      id: 'cmacgm', name: 'CMA CGM', short: 'CMA', flagEmoji: '🇫🇷',
      hex: '#0b2559', accentHex: '#e11d48', rgb: [0.45, 0.72, 1.35],
      realPriceEur: 2.99, goldPrice: 350, freightBonusPct: 14,
      cargoSpecialty: 'containers',
      tagline: 'Géant français de Marseille · Bleu Impérial & bande rouge',
      perkText: '+14 % revenus fret (toute la flotte équipée) + Pavillon officiel CMA CGM',
    },
    {
      id: 'corsicalinea', name: 'Corsica Linea', short: 'CL', flagEmoji: '🏴',
      hex: '#c81e2b', accentHex: '#f8fafc', rgb: [1.38, 0.42, 0.42],
      realPriceEur: 2.49, goldPrice: 300, freightBonusPct: 12,
      cargoSpecialty: 'general',
      tagline: 'Compagnie corse · Coque Rouge Corse & blanc éclatant',
      perkText: '+12 % revenus fret + Pavillon officiel Corsica Linea',
    },
    {
      id: 'algerieferries', name: 'Algérie Ferries · CNAN', short: 'ENTMV', flagEmoji: '🇩🇿',
      hex: '#e2e8f0', accentHex: '#059669', rgb: [1.28, 1.32, 1.28],
      realPriceEur: 2.49, goldPrice: 300, freightBonusPct: 13,
      cargoSpecialty: 'general',
      tagline: 'Armement national algérien · Blanc, bande verte & rouge',
      perkText: '+13 % revenus fret + Pavillon officiel Algérie Ferries',
    },
    {
      id: 'maersk', name: 'MAERSK Line', short: 'MSK', flagEmoji: '🇩🇰',
      hex: '#42b0d5', accentHex: '#ffffff', rgb: [0.55, 1.15, 1.40],
      realPriceEur: 2.99, goldPrice: 350, freightBonusPct: 15,
      cargoSpecialty: 'containers',
      tagline: 'Icône mondiale danoise · Bleu Maersk & étoile à 7 branches',
      perkText: '+15 % revenus fret mondial + Pavillon officiel Maersk',
    },
    {
      id: 'msc', name: 'MSC Shipping & Cruises', short: 'MSC', flagEmoji: '🇨🇭',
      hex: '#111827', accentHex: '#eab308', rgb: [0.46, 0.50, 0.58],
      realPriceEur: 3.49, goldPrice: 400, freightBonusPct: 16,
      cargoSpecialty: 'containers',
      tagline: 'N°1 mondial · Coque Noir Obsidienne & liseré Or impérial',
      perkText: '+16 % revenus fret & croisières + Pavillon officiel MSC',
    },
    {
      id: 'hapag', name: 'Hapag-Lloyd', short: 'HL', flagEmoji: '🇩🇪',
      hex: '#ea580c', accentHex: '#1d4ed8', rgb: [1.40, 0.78, 0.36],
      realPriceEur: 2.49, goldPrice: 300, freightBonusPct: 13,
      cargoSpecialty: 'bulk',
      tagline: 'Armateur historique de Hambourg · Orange vif & bleu cobalt',
      perkText: '+13 % revenus fret + Pavillon officiel Hapag-Lloyd',
    },
    {
      id: 'bourbon', name: 'Bourbon Offshore', short: 'BRB', flagEmoji: '⚓',
      hex: '#f97316', accentHex: '#0f172a', rgb: [1.42, 0.82, 0.38],
      realPriceEur: 2.99, goldPrice: 350, freightBonusPct: 15,
      cargoSpecialty: 'offshore',
      tagline: 'Leader mondial de l’offshore · Orange haute visibilité & noir',
      perkText: '+15 % revenus offshore & pétrole + Pavillon Bourbon',
    },
  ];

  // Custom Hull Liveries selectable during Ship Baptism & Showroom (Base + Official Licensed!)
  const SHIP_LIVERIES = [
    { id: 'navy',     name: 'Bleu Marine',   hex: '#1e40af', rgb: [0.65, 0.88, 1.30] },
    { id: 'crimson',  name: 'Rouge Armateur',hex: '#b91c1c', rgb: [1.35, 0.60, 0.55] },
    { id: 'obsidian', name: 'Noir Pétrolier',hex: '#1e293b', rgb: [0.55, 0.60, 0.66] },
    { id: 'emerald',  name: 'Vert Émeraude', hex: '#047857', rgb: [0.45, 1.25, 0.88] },
    { id: 'amber',    name: 'Or & Cuivre',   hex: '#b45309', rgb: [1.35, 0.95, 0.45] },
    { id: 'white',    name: 'Blanc Prestige',hex: '#cbd5e1', rgb: [1.30, 1.30, 1.30] },
    ...COMPANY_LICENSES.map((lic) => ({
      id: 'lic_' + lic.id,
      licenseId: lic.id,
      name: lic.name,
      hex: lic.hex,
      accentHex: lic.accentHex,
      rgb: lic.rgb,
      freightBonusPct: lic.freightBonusPct,
    })),
  ];

  // Stern Maritime Ensigns / Company Flags selectable in Showroom & Baptism!
  const SHIP_FLAGS = [
    { id: 'fr',      label: '🇫🇷 France',   short: 'FR' },
    { id: 'dz',      label: '🇩🇿 Algérie',  short: 'DZ' },
    { id: 'ma',      label: '🇲🇦 Maroc',    short: 'MA' },
    { id: 'tn',      label: '🇹🇳 Tunisie',  short: 'TN' },
    { id: 'eu',      label: '🇪🇺 Europe',   short: 'EU' },
    { id: 'capnoir', label: '⚓ Cap Noir',  short: 'CN' },
    ...COMPANY_LICENSES.map((lic) => ({
      id: 'lic_' + lic.id,
      licenseId: lic.id,
      label: `${lic.flagEmoji} ${lic.name}`,
      short: lic.short,
    })),
  ];

  // Dynamic Varied Port Weather System (Sunny calm days, breezy daylight, golden sunset, clear night, rare storms!)
  function rollPortWeather(port, isStormContract = false) {
    const p = port || { region: 'Méditerranée', windKnots: 12, waveScale: 0.5 };
    const windDir = +(Math.random() * Math.PI * 2).toFixed(2);
    if (isStormContract) {
      return {
        id: 'storm',
        icon: '⛈️',
        label: 'Grain & Houle',
        lightingMode: 2,
        windKnots: Math.min(30, Math.max(19, Math.round((p.windKnots || 15) + 6 + Math.random() * 4))),
        windDir,
        waveScale: +(Math.min(1.05, Math.max(0.76, (p.waveScale || 0.7) * 0.98))).toFixed(2),
        hasRain: true,
      };
    }
    const sunnyRegion = ['Méditerranée', 'Moyen-Orient', 'Océanie', 'Afrique'].includes(p.region);
    const roughRegion = ['Europe', 'Asie'].includes(p.region) && (p.windKnots || 12) >= 16;
    const r = Math.random();
    if (r < (sunnyRegion ? 0.48 : (roughRegion ? 0.30 : 0.40))) {
      return {
        id: 'clear_day',
        icon: '☀️',
        label: 'Grand Beau Temps',
        lightingMode: 1,
        windKnots: Math.round(4 + Math.random() * 4),
        windDir,
        waveScale: +(0.20 + Math.random() * 0.12).toFixed(2),
        hasRain: false,
      };
    }
    if (r < (sunnyRegion ? 0.74 : (roughRegion ? 0.56 : 0.68))) {
      return {
        id: 'sunny_breeze',
        icon: '🌤️',
        label: 'Brise Ensoleillée',
        lightingMode: 1,
        windKnots: Math.round(9 + Math.random() * 5),
        windDir,
        waveScale: +(0.34 + Math.random() * 0.16).toFixed(2),
        hasRain: false,
      };
    }
    if (r < (sunnyRegion ? 0.91 : 0.84)) {
      return {
        id: 'golden_evening',
        icon: '🌅',
        label: 'Soirée Dorée',
        lightingMode: 0,
        windKnots: Math.round(6 + Math.random() * 6),
        windDir,
        waveScale: +(0.28 + Math.random() * 0.16).toFixed(2),
        hasRain: false,
      };
    }
    if (r < 0.95) {
      return {
        id: 'clear_night',
        icon: '🌙',
        label: 'Nuit Claire',
        lightingMode: 2,
        windKnots: Math.round(5 + Math.random() * 6),
        windDir,
        waveScale: +(0.24 + Math.random() * 0.16).toFixed(2),
        hasRain: false,
      };
    }
    return {
      id: 'squall',
      icon: '🌧️',
      label: 'Averse Côtière',
      lightingMode: 2,
      windKnots: Math.round(15 + Math.random() * 6),
      windDir,
      waveScale: +(0.62 + Math.random() * 0.20).toFixed(2),
      hasRain: true,
    };
  }

  // 28 Iconic World Ports with EXACT REAL GPS Coordinates (lat, lon) + nearest ocean waypoint!
  const PORTS = [
    // --- MÉDITERRANÉE & AFRIQUE DU NORD ---
    {
      id: 'marseille', name: 'Marseille · Joliette', country: 'France', region: 'Méditerranée',
      lat: 43.30, lon: 5.36, wp: 'wp_med_nw', windKnots: 14, waveScale: 0.72, pilotFee: 360,
      style: 'marseille', berthLabel: 'Môle de la Joliette',
      exports: ['general', 'containers', 'oil', 'offshore'],
      desc: 'Docks ocre, MuCEM, Tour CMA CGM et Notre-Dame de la Garde.',
    },
    {
      id: 'alger', name: 'Alger · Port d’Alger', country: 'Algérie', region: 'Méditerranée',
      lat: 36.76, lon: 3.07, wp: 'wp_alger_n', windKnots: 12, waveScale: 0.65, pilotFee: 300,
      style: 'alger', berthLabel: 'Quai d’El Djazaïr',
      exports: ['general', 'oil', 'lng', 'containers'],
      desc: 'Casbah blanche en terrasses, Makam Echahid et Gare Maritime.',
    },
    {
      id: 'barcelona', name: 'Barcelone · Port Vell', country: 'Espagne', region: 'Méditerranée',
      lat: 41.35, lon: 2.18, wp: 'wp_balearic_n', windKnots: 11, waveScale: 0.62, pilotFee: 310,
      style: 'med', berthLabel: 'Moll de Barcelona',
      exports: ['containers', 'general', 'bulk'],
      desc: 'Façade méditerranéenne, hôtel voile et grand hub ibérique.',
    },
    {
      id: 'genoa', name: 'Gênes · Porto Antico', country: 'Italie', region: 'Méditerranée',
      lat: 44.40, lon: 8.92, wp: 'wp_liguria', windKnots: 13, waveScale: 0.68, pilotFee: 320,
      style: 'med', berthLabel: 'Calata Sanità',
      exports: ['general', 'containers', 'bulk'],
      desc: 'Grand port historique italien adossé aux montagnes de Ligurie.',
    },
    {
      id: 'tangier', name: 'Tanger-Med', country: 'Maroc', region: 'Méditerranée',
      lat: 35.88, lon: -5.50, wp: 'wp_gibraltar', windKnots: 15, waveScale: 0.80, pilotFee: 340,
      style: 'container', berthLabel: 'Terminal TC4',
      exports: ['containers', 'general', 'bulk'],
      desc: 'Premier hub à conteneurs d’Afrique à l’entrée du détroit.',
    },
    {
      id: 'piraeus', name: 'Le Pirée · Athènes', country: 'Grèce', region: 'Méditerranée',
      lat: 37.94, lon: 23.64, wp: 'wp_aegean_s', windKnots: 14, waveScale: 0.70, pilotFee: 330,
      style: 'med', berthLabel: 'Jetée II · Pirée',
      exports: ['containers', 'general', 'bulk', 'offshore'],
      desc: 'Carrefour historique de la mer Égée et porte de l’Europe du Sud.',
    },

    // --- EUROPE ATLANTIQUE & MER DU NORD ---
    {
      id: 'brest', name: 'Brest · Port de Commerce', country: 'France', region: 'Europe',
      lat: 48.38, lon: -4.49, wp: 'wp_ushant', windKnots: 16, waveScale: 0.90, pilotFee: 290,
      style: 'brest', berthLabel: 'Quai de la Criée',
      exports: ['fishing', 'general', 'offshore'],
      desc: 'Port atlantique en granit et ardoise face aux houles d’Iroise.',
    },
    {
      id: 'lehavre', name: 'Le Havre · Port 2000', country: 'France', region: 'Europe',
      lat: 49.47, lon: 0.11, wp: 'wp_channel_e', windKnots: 17, waveScale: 0.88, pilotFee: 360,
      style: 'brest', berthLabel: 'Quai de France',
      exports: ['containers', 'oil', 'general'],
      desc: 'Porte maritime de Paris sur la Manche, grand terminal conteneurs.',
    },
    {
      id: 'rotterdam', name: 'Rotterdam · Europort', country: 'Pays-Bas', region: 'Europe',
      lat: 51.95, lon: 4.13, wp: 'wp_northsea_s', windKnots: 18, waveScale: 0.92, pilotFee: 440,
      style: 'container', berthLabel: 'Terminal Maasvlakte',
      exports: ['containers', 'oil', 'bulk', 'general'],
      desc: 'Plus grand port d’Europe : portiques géants et trafic intense.',
    },
    {
      id: 'hamburg', name: 'Hambourg · Elbe', country: 'Allemagne', region: 'Europe',
      lat: 53.54, lon: 9.96, wp: 'wp_elbe_mouth', windKnots: 15, waveScale: 0.78, pilotFee: 410,
      style: 'container', berthLabel: 'Burchardkai',
      exports: ['containers', 'bulk', 'general'],
      desc: 'Porte maritime de l’Allemagne du Nord sur l’estuaire de l’Elbe.',
    },
    {
      id: 'gibraltar', name: 'Gibraltar · Détroit', country: 'UK', region: 'Europe',
      lat: 36.14, lon: -5.36, wp: 'wp_gibraltar', windKnots: 19, waveScale: 0.95, pilotFee: 360,
      style: 'gibraltar', berthLabel: 'Môle du Rocher',
      exports: ['oil', 'offshore', 'general'],
      desc: 'Le gigantesque Rocher de Gibraltar surplombe les quais.',
    },

    // --- MOYEN-ORIENT & MER ROUGE ---
    {
      id: 'suez', name: 'Port-Saïd · Suez', country: 'Égypte', region: 'Moyen-Orient',
      lat: 31.26, lon: 32.31, wp: 'wp_suez_n', windKnots: 13, waveScale: 0.62, pilotFee: 410,
      style: 'container', berthLabel: 'Quai du Canal',
      exports: ['containers', 'oil', 'bulk', 'general'],
      desc: 'Entrée nord du Canal de Suez, passage clé Europe-Asie.',
    },
    {
      id: 'jeddah', name: 'Djeddah · Mer Rouge', country: 'Arabie Saoudite', region: 'Moyen-Orient',
      lat: 21.48, lon: 39.17, wp: 'wp_redsea', windKnots: 12, waveScale: 0.58, pilotFee: 400,
      style: 'oil', berthLabel: 'Terminal Islamique',
      exports: ['oil', 'lng', 'containers'],
      desc: 'Grand hub énergétique et commercial au cœur de la mer Rouge.',
    },
    {
      id: 'dubai', name: 'Dubaï · Jebel Ali', country: 'Émirats', region: 'Moyen-Orient',
      lat: 25.01, lon: 55.06, wp: 'wp_gulf_e', windKnots: 10, waveScale: 0.52, pilotFee: 470,
      style: 'oil', berthLabel: 'Terminal Pétrolier T3',
      exports: ['oil', 'lng', 'containers'],
      desc: 'Cuves pétrolières, torchère embrasée et skyline futuriste.',
    },

    // --- AFRIQUE ---
    {
      id: 'dakar', name: 'Dakar · Port Autonome', country: 'Sénégal', region: 'Afrique',
      lat: 14.68, lon: -17.43, wp: 'wp_dakar', windKnots: 14, waveScale: 0.80, pilotFee: 310,
      style: 'bulk', berthLabel: 'Môle 2 · Dakar',
      exports: ['fishing', 'bulk', 'general', 'containers'],
      desc: 'Carrefour stratégique de l’Atlantique Ouest-Africain.',
    },
    {
      id: 'abidjan', name: 'Abidjan · Vridi', country: 'Côte d’Ivoire', region: 'Afrique',
      lat: 5.29, lon: -4.02, wp: 'wp_guinea', windKnots: 12, waveScale: 0.76, pilotFee: 330,
      style: 'bulk', berthLabel: 'Quai Fruitier & Vrac',
      exports: ['bulk', 'containers', 'oil', 'general'],
      desc: 'Poumon maritime de l’Afrique de l’Ouest : cacao, vrac et conteneurs.',
    },
    {
      id: 'capetown', name: 'Le Cap · Table Bay', country: 'Afrique du Sud', region: 'Afrique',
      lat: -33.91, lon: 18.43, wp: 'wp_cape', windKnots: 22, waveScale: 1.15, pilotFee: 420,
      style: 'capetown', berthLabel: 'Duncan Dock',
      exports: ['bulk', 'containers', 'offshore', 'fishing'],
      desc: 'Dominé par la célèbre Montagne de la Table et des vents soutenus.',
    },

    // --- ASIE & OCÉANIE ---
    {
      id: 'mumbai', name: 'Mumbai · Nhava Sheva', country: 'Inde', region: 'Asie',
      lat: 18.95, lon: 72.95, wp: 'wp_arabian', windKnots: 14, waveScale: 0.76, pilotFee: 400,
      style: 'container', berthLabel: 'Terminal JNPT',
      exports: ['containers', 'oil', 'bulk', 'general'],
      desc: 'Premier port à conteneurs d’Inde sur la mer d’Arabie.',
    },
    {
      id: 'singapore', name: 'Singapour · Tuas', country: 'Singapour', region: 'Asie',
      lat: 1.26, lon: 103.82, wp: 'wp_malacca', windKnots: 11, waveScale: 0.55, pilotFee: 500,
      style: 'singapore', berthLabel: 'Méga-Quai Marina',
      exports: ['containers', 'oil', 'lng', 'general'],
      desc: 'Skyline Marina Bay Sands aux 3 tours et hub mondial n°1.',
    },
    {
      id: 'hongkong', name: 'Hong Kong · Victoria', country: 'Chine', region: 'Asie',
      lat: 22.33, lon: 114.12, wp: 'wp_hk_s', windKnots: 14, waveScale: 0.72, pilotFee: 480,
      style: 'shanghai', berthLabel: 'Kwai Tsing T9',
      exports: ['containers', 'general', 'bulk'],
      desc: 'Forêt de gratte-ciels illuminés surplombant la rade Victoria.',
    },
    {
      id: 'shanghai', name: 'Shanghai · Yangshan', country: 'Chine', region: 'Asie',
      lat: 30.63, lon: 122.07, wp: 'wp_ecs', windKnots: 16, waveScale: 0.82, pilotFee: 520,
      style: 'shanghai', berthLabel: 'Terminal Yangshan',
      exports: ['containers', 'bulk', 'general', 'lng'],
      desc: 'Tour Perle de l’Orient et plus grand port à conteneurs du monde.',
    },
    {
      id: 'tokyo', name: 'Tokyo · Baie de Tokyo', country: 'Japon', region: 'Asie',
      lat: 35.61, lon: 139.78, wp: 'wp_japan', windKnots: 16, waveScale: 0.85, pilotFee: 500,
      style: 'shanghai', berthLabel: 'Quai Oi Terminal',
      exports: ['containers', 'lng', 'general'],
      desc: 'Baie industrielle haute technologie et porte maritime du Japon.',
    },
    {
      id: 'sydney', name: 'Sydney · Port Botany', country: 'Australie', region: 'Océanie',
      lat: -33.97, lon: 151.22, wp: 'wp_tasman', windKnots: 15, waveScale: 0.84, pilotFee: 470,
      style: 'sydney', berthLabel: 'Quai Circular & Botany',
      exports: ['bulk', 'lng', 'containers', 'general'],
      desc: 'Voiles blanches de l’Opéra de Sydney et arche du Harbour Bridge !',
    },

    // --- AMÉRIQUES ---
    {
      id: 'newyork', name: 'New York · Newark', country: 'USA', region: 'Amériques',
      lat: 40.68, lon: -74.14, wp: 'wp_us_e', windKnots: 18, waveScale: 0.90, pilotFee: 490,
      style: 'newyork', berthLabel: 'Port Elizabeth · Hudson',
      exports: ['containers', 'general', 'oil'],
      desc: 'Skyline de Manhattan, flèche illuminée et trafic transatlantique.',
    },
    {
      id: 'miami', name: 'Miami · Dodge Island', country: 'USA', region: 'Amériques',
      lat: 25.77, lon: -80.17, wp: 'wp_florida_e', windKnots: 13, waveScale: 0.68, pilotFee: 390,
      style: 'newyork', berthLabel: 'Terminal Biscayne',
      exports: ['containers', 'general', 'offshore'],
      desc: 'Porte des Caraïbes, gratte-ciels blancs et fret express.',
    },
    {
      id: 'panama', name: 'Panama · Balboa', country: 'Panama', region: 'Amériques',
      lat: 8.95, lon: -79.56, wp: 'wp_panama_c', windKnots: 11, waveScale: 0.58, pilotFee: 450,
      style: 'container', berthLabel: 'Quai des Écluses',
      exports: ['containers', 'bulk', 'lng', 'oil'],
      desc: 'Point névralgique entre Atlantique et Pacifique.',
    },
    {
      id: 'losangeles', name: 'Los Angeles · San Pedro', country: 'USA', region: 'Amériques',
      lat: 33.74, lon: -118.26, wp: 'wp_us_w', windKnots: 14, waveScale: 0.80, pilotFee: 480,
      style: 'newyork', berthLabel: 'Pier 400 · Pacifique',
      exports: ['containers', 'oil', 'general'],
      desc: 'Plus grand port des États-Unis ouvert sur tout le Pacifique.',
    },
    {
      id: 'santos', name: 'Santos · São Paulo', country: 'Brésil', region: 'Amériques',
      lat: -23.96, lon: -46.30, wp: 'wp_brazil', windKnots: 14, waveScale: 0.78, pilotFee: 380,
      style: 'bulk', berthLabel: 'Terminal Céréalier Sud',
      exports: ['bulk', 'oil', 'general', 'containers'],
      desc: 'Silos à grains géants et premier port d’Amérique du Sud.',
    },
  ];
  PORTS.forEach((p, idx) => {
    if (!Number.isFinite(p.windDir)) p.windDir = 0.45 + ((idx * 1.13) % 2.4);
  });

  // =========================================================================
  // REAL OPEN-OCEAN NAVIGATION WAYPOINTS (Verified Zero-Land-Crossing Corridors!)
  // =========================================================================
  const WAYPOINTS = {
    // Europe Atlantic & North Sea
    wp_elbe_mouth:  { lat: 54.02, lon: 8.40 },
    wp_helgoland:   { lat: 54.25, lon: 7.10 },
    wp_northsea_s:  { lat: 52.35, lon: 3.30 },
    wp_dover:       { lat: 51.10, lon: 1.55 },
    wp_channel_e:   { lat: 50.10, lon: -0.30 },
    wp_channel_w:   { lat: 49.75, lon: -3.20 },
    wp_ushant:      { lat: 48.55, lon: -5.45 },
    wp_biscay:      { lat: 46.20, lon: -7.80 },
    wp_finisterre:  { lat: 43.00, lon: -10.30 },
    wp_stvincent:   { lat: 36.85, lon: -9.60 },
    wp_gibraltar:   { lat: 35.98, lon: -5.45 },

    // Mediterranean (North of Algeria/Tunisia, around Sardinia, Sicily, Peloponnese & Crete!)
    wp_alboran:     { lat: 36.15, lon: -2.20 },
    wp_med_sw:      { lat: 37.35, lon: 0.70 },
    wp_alger_n:     { lat: 37.55, lon: 3.15 },
    wp_balearic_w:  { lat: 39.65, lon: 0.90 },
    wp_balearic_n:  { lat: 41.05, lon: 3.50 },
    wp_med_nw:      { lat: 42.10, lon: 5.20 },
    wp_liguria:     { lat: 43.45, lon: 8.40 },
    wp_corsica_e:   { lat: 42.20, lon: 9.95 },
    wp_tyrrhenian:  { lat: 39.50, lon: 11.40 },
    wp_sardinia_w:  { lat: 39.90, lon: 7.15 },
    wp_sardinia_s:  { lat: 38.30, lon: 8.65 },
    wp_capbon_n:    { lat: 37.58, lon: 11.15 },
    wp_malta_s:     { lat: 35.55, lon: 14.45 },
    wp_ionian:      { lat: 34.80, lon: 20.50 },
    wp_crete_w:     { lat: 35.75, lon: 23.20 },
    wp_aegean_s:    { lat: 36.60, lon: 24.45 },
    wp_crete_s:     { lat: 34.25, lon: 25.00 },
    wp_karpathos:   { lat: 34.90, lon: 27.50 },

    // Suez, Red Sea, Persian Gulf & Indian Ocean
    wp_suez_n:      { lat: 31.55, lon: 32.35 },
    wp_suez_s:      { lat: 29.85, lon: 32.55 },
    wp_redsea_n:    { lat: 27.30, lon: 34.35 },
    wp_redsea:      { lat: 21.30, lon: 38.45 },
    wp_bab_mandeb:  { lat: 12.65, lon: 43.35 },
    wp_aden:        { lat: 12.35, lon: 45.20 },
    wp_socotra:     { lat: 13.60, lon: 54.50 },
    wp_oman_e:      { lat: 22.30, lon: 60.40 },
    wp_oman_gulf:   { lat: 25.25, lon: 58.10 },
    wp_hormuz:      { lat: 26.35, lon: 56.45 },
    wp_gulf_e:      { lat: 25.55, lon: 55.25 },
    wp_arabian:     { lat: 18.50, lon: 69.50 },
    wp_india_sw:    { lat: 8.00,  lon: 75.80 },
    wp_srilanka:    { lat: 5.40,  lon: 80.50 },

    // SE Asia, East Asia & Oceania
    wp_malacca_w:   { lat: 5.80,  lon: 97.60 },
    wp_malacca_mid: { lat: 3.20,  lon: 100.80 },
    wp_malacca:     { lat: 1.18,  lon: 103.85 },
    wp_singapore_e: { lat: 1.45,  lon: 104.70 },
    wp_scs_s:       { lat: 6.80,  lon: 109.00 },
    wp_scs:         { lat: 15.50, lon: 114.50 },
    wp_hk_s:        { lat: 21.70, lon: 114.25 },
    wp_taiwan_s:    { lat: 22.20, lon: 119.20 },
    wp_taiwan_e:    { lat: 24.40, lon: 122.40 },
    wp_ecs:         { lat: 29.80, lon: 123.30 },
    wp_japan_w:     { lat: 31.50, lon: 132.50 },
    wp_japan:       { lat: 34.40, lon: 139.60 },
    wp_philippine_e:{ lat: 18.00, lon: 138.00 },
    wp_png_e:       { lat: -2.00, lon: 154.00 },
    wp_karimata:    { lat: -2.60, lon: 108.50 },
    wp_javasea:     { lat: -6.20, lon: 115.60 },
    wp_flores:      { lat: -8.10, lon: 122.80 },
    wp_timor:       { lat: -10.60,lon: 129.50 },
    wp_torres_w:    { lat: -10.60,lon: 141.50 },
    wp_coralsea_n:  { lat: -11.20,lon: 146.50 },
    wp_coralsea:    { lat: -21.00,lon: 154.50 },
    wp_tasman:      { lat: -34.10,lon: 152.30 },
    wp_australia_w: { lat: -24.00,lon: 109.00 },
    wp_australia_sw:{ lat: -36.50,lon: 115.00 },
    wp_bight:       { lat: -37.50,lon: 136.00 },
    wp_bass:        { lat: -39.50,lon: 149.00 },

    // Africa
    wp_canary:      { lat: 27.50, lon: -17.50 },
    wp_dakar:       { lat: 14.60, lon: -18.30 },
    wp_liberia_sw:  { lat: 3.40,  lon: -13.20 },
    wp_guinea:      { lat: 3.50,  lon: -4.10 },
    wp_angola:      { lat: -10.00,lon: 6.50 },
    wp_namibia:     { lat: -22.00,lon: 10.00 },
    wp_cape:        { lat: -35.30,lon: 18.20 },
    wp_agulhas:     { lat: -35.80,lon: 21.50 },
    wp_indian_sw:   { lat: -25.00,lon: 55.00 },

    // Americas & Atlantic/Pacific
    wp_atlantic_n:  { lat: 43.00, lon: -38.00 },
    wp_us_e:        { lat: 39.80, lon: -72.20 },
    wp_hatteras:    { lat: 35.00, lon: -74.20 },
    wp_bahamas_n:   { lat: 27.40, lon: -76.80 },
    wp_florida_e:   { lat: 25.80, lon: -79.25 },
    wp_bahamas_e:   { lat: 23.80, lon: -74.20 },
    wp_windward:    { lat: 20.15, lon: -73.75 },
    wp_carib_c:     { lat: 15.50, lon: -76.50 },
    wp_antilles_e:  { lat: 16.50, lon: -58.00 },
    wp_panama_n:    { lat: 9.65,  lon: -79.85 },
    wp_panama_c:    { lat: 8.70,  lon: -79.55 },
    wp_panama_sw:   { lat: 6.20,  lon: -82.50 },
    wp_central_am_w:{ lat: 11.80, lon: -94.50 },
    wp_mexico_w:    { lat: 17.50, lon: -105.50 },
    wp_baja_s:      { lat: 22.20, lon: -112.20 },
    wp_us_w:        { lat: 33.30, lon: -118.80 },
    wp_guyana:      { lat: 7.50,  lon: -47.50 },
    wp_brazil_n:    { lat: -5.50, lon: -33.20 },
    wp_recife_e:    { lat: -9.50, lon: -33.50 },
    wp_bahia_e:     { lat: -18.20,lon: -37.20 },
    wp_rio_se:      { lat: -24.10,lon: -42.20 },
    wp_brazil:      { lat: -24.60,lon: -45.50 },
  };

  const SEA_EDGES = [
    // Europe North Sea & Atlantic
    ['wp_elbe_mouth','wp_helgoland'],['wp_helgoland','wp_northsea_s'],['wp_northsea_s','wp_dover'],
    ['wp_dover','wp_channel_e'],['wp_channel_e','wp_channel_w'],['wp_channel_w','wp_ushant'],
    ['wp_ushant','wp_biscay'],['wp_biscay','wp_finisterre'],['wp_finisterre','wp_stvincent'],
    ['wp_stvincent','wp_gibraltar'],

    // Mediterranean (100% open sea!)
    ['wp_gibraltar','wp_alboran'],['wp_alboran','wp_med_sw'],['wp_med_sw','wp_alger_n'],
    ['wp_med_sw','wp_balearic_w'],['wp_balearic_w','wp_balearic_n'],['wp_balearic_w','wp_alger_n'],
    ['wp_balearic_n','wp_med_nw'],['wp_med_nw','wp_alger_n'],['wp_med_nw','wp_liguria'],
    ['wp_liguria','wp_corsica_e'],['wp_corsica_e','wp_tyrrhenian'],['wp_tyrrhenian','wp_capbon_n'],
    ['wp_med_nw','wp_sardinia_w'],['wp_sardinia_w','wp_sardinia_s'],['wp_alger_n','wp_sardinia_s'],
    ['wp_sardinia_s','wp_capbon_n'],['wp_capbon_n','wp_malta_s'],['wp_malta_s','wp_ionian'],
    ['wp_ionian','wp_crete_w'],['wp_crete_w','wp_aegean_s'],['wp_aegean_s','wp_karpathos'],
    ['wp_karpathos','wp_suez_n'],['wp_ionian','wp_crete_s'],['wp_crete_s','wp_suez_n'],

    // Suez, Red Sea, Persian Gulf & Arabian Sea
    ['wp_suez_n','wp_suez_s'],['wp_suez_s','wp_redsea_n'],['wp_redsea_n','wp_redsea'],
    ['wp_redsea','wp_bab_mandeb'],['wp_bab_mandeb','wp_aden'],['wp_aden','wp_socotra'],
    ['wp_socotra','wp_oman_e'],['wp_oman_e','wp_oman_gulf'],['wp_oman_gulf','wp_hormuz'],
    ['wp_hormuz','wp_gulf_e'],['wp_oman_e','wp_arabian'],['wp_socotra','wp_arabian'],
    ['wp_arabian','wp_india_sw'],['wp_india_sw','wp_srilanka'],

    // SE Asia, East Asia & Oceania
    ['wp_srilanka','wp_malacca_w'],['wp_malacca_w','wp_malacca_mid'],['wp_malacca_mid','wp_malacca'],
    ['wp_malacca','wp_singapore_e'],['wp_singapore_e','wp_scs_s'],['wp_scs_s','wp_scs'],
    ['wp_scs','wp_hk_s'],['wp_hk_s','wp_taiwan_s'],['wp_taiwan_s','wp_taiwan_e'],
    ['wp_taiwan_e','wp_ecs'],['wp_ecs','wp_japan_w'],['wp_japan_w','wp_japan'],
    ['wp_singapore_e','wp_karimata'],['wp_karimata','wp_javasea'],['wp_javasea','wp_flores'],
    ['wp_flores','wp_timor'],['wp_timor','wp_torres_w'],['wp_torres_w','wp_coralsea_n'],
    ['wp_coralsea_n','wp_coralsea'],['wp_coralsea','wp_tasman'],
    ['wp_japan','wp_philippine_e'],['wp_philippine_e','wp_png_e'],['wp_png_e','wp_coralsea'],
    ['wp_indian_sw','wp_australia_w'],['wp_australia_w','wp_australia_sw'],['wp_australia_sw','wp_bight'],
    ['wp_bight','wp_bass'],['wp_bass','wp_tasman'],

    // Africa & Cape Route
    ['wp_stvincent','wp_canary'],['wp_canary','wp_dakar'],['wp_dakar','wp_liberia_sw'],
    ['wp_liberia_sw','wp_guinea'],['wp_guinea','wp_angola'],['wp_angola','wp_namibia'],
    ['wp_namibia','wp_cape'],['wp_cape','wp_agulhas'],['wp_agulhas','wp_indian_sw'],
    ['wp_indian_sw','wp_srilanka'],['wp_indian_sw','wp_socotra'],

    // Americas, Atlantic & Pacific
    ['wp_biscay','wp_atlantic_n'],['wp_finisterre','wp_atlantic_n'],['wp_atlantic_n','wp_us_e'],
    ['wp_us_e','wp_hatteras'],['wp_hatteras','wp_bahamas_n'],['wp_bahamas_n','wp_florida_e'],
    ['wp_florida_e','wp_bahamas_e'],['wp_bahamas_n','wp_bahamas_e'],['wp_canary','wp_bahamas_e'],
    ['wp_bahamas_e','wp_windward'],['wp_windward','wp_carib_c'],['wp_carib_c','wp_panama_n'],
    ['wp_canary','wp_antilles_e'],['wp_antilles_e','wp_bahamas_e'],['wp_antilles_e','wp_carib_c'],
    ['wp_panama_n','wp_panama_c'],['wp_panama_c','wp_panama_sw'],['wp_panama_sw','wp_central_am_w'],
    ['wp_central_am_w','wp_mexico_w'],['wp_mexico_w','wp_baja_s'],['wp_baja_s','wp_us_w'],
    ['wp_dakar','wp_brazil_n'],['wp_antilles_e','wp_guyana'],['wp_guyana','wp_brazil_n'],
    ['wp_brazil_n','wp_recife_e'],['wp_recife_e','wp_bahia_e'],['wp_bahia_e','wp_rio_se'],
    ['wp_rio_se','wp_brazil'],['wp_brazil','wp_cape'],
  ];

  // Build adjacency list with Haversine nautical miles!
  function haversineNm(lat1, lon1, lat2, lon2) {
    const R = 3440.065; // Earth radius in nautical miles
    const toR = Math.PI / 180;
    const dLat = (lat2 - lat1) * toR;
    const dLon = (lon2 - lon1) * toR;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  const SEA_ADJ = {};
  for (const k of Object.keys(WAYPOINTS)) SEA_ADJ[k] = [];
  for (const [a, b] of SEA_EDGES) {
    const d = haversineNm(WAYPOINTS[a].lat, WAYPOINTS[a].lon, WAYPOINTS[b].lat, WAYPOINTS[b].lon);
    SEA_ADJ[a].push({ to: b, d });
    SEA_ADJ[b].push({ to: a, d });
  }

  const routeCache = new Map();
  function getSeaRoute(portAId, portBId) {
    const key = `${portAId}->${portBId}`;
    if (routeCache.has(key)) return routeCache.get(key);
    const pA = getPort(portAId), pB = getPort(portBId);
    if (portAId === portBId) return [{ lat: pA.lat, lon: pA.lon }];

    // Only 100% unobstructed open-water straight shortcuts (zero land/island crossings!)
    const directPairs = new Set([
      'marseille-alger','alger-marseille',
      'marseille-barcelona','barcelona-marseille',
      'gibraltar-tangier','tangier-gibraltar',
    ]);
    if (directPairs.has(`${portAId}-${portBId}`)) {
      const pts = [{ lat: pA.lat, lon: pA.lon }, { lat: pB.lat, lon: pB.lon }];
      routeCache.set(key, pts);
      return pts;
    }

    // Dijkstra shortest open-ocean route between pA.wp and pB.wp!
    const start = pA.wp, goal = pB.wp;
    const dist = {}, prev = {}, unvisited = new Set(Object.keys(WAYPOINTS));
    for (const k of unvisited) dist[k] = Infinity;
    dist[start] = 0;

    while (unvisited.size > 0) {
      let u = null, best = Infinity;
      for (const k of unvisited) { if (dist[k] < best) { best = dist[k]; u = k; } }
      if (!u || u === goal) break;
      unvisited.delete(u);
      for (const edge of SEA_ADJ[u]) {
        if (!unvisited.has(edge.to)) continue;
        const alt = dist[u] + edge.d;
        if (alt < dist[edge.to]) { dist[edge.to] = alt; prev[edge.to] = u; }
      }
    }

    const wpPath = [];
    let cur = goal;
    while (cur) { wpPath.unshift(WAYPOINTS[cur]); cur = prev[cur]; }
    const full = [{ lat: pA.lat, lon: pA.lon }, ...wpPath, { lat: pB.lat, lon: pB.lon }];
    routeCache.set(key, full);
    return full;
  }

  function routeDistanceNm(portAId, portBId) {
    const pts = getSeaRoute(portAId, portBId);
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += haversineNm(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
    return Math.max(120, Math.round(total));
  }

  // 12 Progressive 3D Ship Classes (Balanced Sweet-Spot Progression: 3 000 € -> 4,20 M €!)
  const SHIP_CLASSES = [
    {
      id: 'trawler',
      name: 'Caboteur / Chalutier',
      defaultShipName: 'CAP NOIR I',
      role: 'Pêche & Fret Côtier',
      price: 3000,
      capacityLabel: '140 t',
      capacityMult: 1.0, fuelMult: 1.0, pilotMult: 0.72, tugsNeeded: 0, upkeep: 45,
      cargos: ['fishing', 'general'],
      length: 13.5, beam: 4.5, realLengthM: 28, realBeamM: 8, mapScale: 0.56,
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
      price: 8000,
      capacityLabel: '80 t traction',
      capacityMult: 1.55, fuelMult: 1.30, pilotMult: 0.85, tugsNeeded: 0, upkeep: 80,
      cargos: ['offshore', 'general'],
      length: 12.6, beam: 5.2, realLengthM: 34, realBeamM: 12, mapScale: 0.58,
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
      price: 18000,
      capacityLabel: '2 400 t',
      capacityMult: 2.35, fuelMult: 1.75, pilotMult: 1.15, tugsNeeded: 1, upkeep: 140,
      cargos: ['general', 'bulk', 'fishing'],
      length: 18.5, beam: 5.2, realLengthM: 82, realBeamM: 13, mapScale: 0.72,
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
      price: 40000,
      capacityLabel: '4 200 t pont',
      capacityMult: 3.45, fuelMult: 2.35, pilotMult: 1.45, tugsNeeded: 1, upkeep: 240,
      cargos: ['offshore', 'general', 'bulk'],
      length: 19.5, beam: 5.6, realLengthM: 89, realBeamM: 20, mapScale: 0.76,
      maxKnots: 16.0, maxRevKnots: 7.2,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.6, sternThrustPower: 3.1,
      mass: 2.3, inertia: 2.1, accel: 2.35, rudderTurn: 1.05, windage: 0.72,
      hornFreq: 86, engineFreq: 31, camDist: 27.0, camHeight: 9.8,
      desc: 'Étrave inversée X-Bow, hélipad avant, bimoteur et propulseurs AV+AR.',
    },
    {
      id: 'roro',
      name: 'Cargo Ro-Ro (Véhicules)',
      defaultShipName: 'MED CARRIER',
      role: 'Transport Véhicules & Remorques',
      price: 85000,
      capacityLabel: '3 800 véhicules',
      capacityMult: 5.20, fuelMult: 3.20, pilotMult: 2.00, tugsNeeded: 2, upkeep: 420,
      cargos: ['general', 'containers'],
      length: 23.0, beam: 6.2, realLengthM: 192, realBeamM: 32, mapScale: 0.88,
      maxKnots: 18.5, maxRevKnots: 6.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.1, sternThrustPower: 2.6,
      mass: 3.0, inertia: 2.8, accel: 1.85, rudderTurn: 0.86, windage: 1.40,
      hornFreq: 76, engineFreq: 28, camDist: 31.0, camHeight: 11.8,
      desc: 'Coque haute carénée avec rampe arrière. Attention au vent traversier !',
    },
    {
      id: 'bulker',
      name: 'Cargo Vraquier Panamax',
      defaultShipName: 'ARMOR BULK',
      role: 'Vrac (Minerai / Céréales)',
      price: 165000,
      capacityLabel: '38 000 t',
      capacityMult: 7.40, fuelMult: 4.10, pilotMult: 2.50, tugsNeeded: 2, upkeep: 680,
      cargos: ['bulk', 'general'],
      length: 25.0, beam: 6.4, realLengthM: 190, realBeamM: 30, mapScale: 0.94,
      maxKnots: 15.5, maxRevKnots: 5.0,
      twinScrew: false,
      hasBowThruster: true, hasSternThruster: false,
      bowThrustPower: 2.4, sternThrustPower: 0,
      mass: 3.8, inertia: 3.5, accel: 1.25, rudderTurn: 0.68, windage: 0.95,
      hornFreq: 70, engineFreq: 25, camDist: 33.0, camHeight: 12.2,
      desc: '4 grues articulées et 5 cales lourdes. Forte inertie : anticipez vos freinages.',
    },
    {
      id: 'ferry',
      name: 'Grand Ferry Express',
      defaultShipName: 'EL DJAZAÏR II',
      role: 'Passagers, Véhicules & Fret Express',
      price: 310000,
      capacityLabel: '2 200 pass. + Fret',
      capacityMult: 10.20, fuelMult: 5.30, pilotMult: 3.10, tugsNeeded: 2, upkeep: 1050,
      cargos: ['general', 'containers', 'offshore'],
      length: 27.0, beam: 6.6, realLengthM: 206, realBeamM: 30, mapScale: 1.02,
      maxKnots: 23.0, maxRevKnots: 7.5,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.8, sternThrustPower: 3.3,
      mass: 3.6, inertia: 3.4, accel: 2.15, rudderTurn: 0.92, windage: 1.48,
      hornFreq: 74, engineFreq: 27, camDist: 35.5, camHeight: 13.0,
      desc: 'Rapide (23 nds !), ponts panoramiques, double cheminée, roi de la Méditerranée.',
    },
    {
      id: 'feeder',
      name: 'Feeder Porte-Conteneurs',
      defaultShipName: 'ATLAS FEEDER',
      role: 'Lignes Conteneurs Rapides',
      price: 550000,
      capacityLabel: '2 800 EVP',
      capacityMult: 14.00, fuelMult: 6.70, pilotMult: 3.85, tugsNeeded: 2, upkeep: 1550,
      cargos: ['containers', 'general'],
      length: 24.0, beam: 6.2, realLengthM: 212, realBeamM: 32, mapScale: 0.92,
      maxKnots: 19.5, maxRevKnots: 6.2,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.2, sternThrustPower: 2.7,
      mass: 3.4, inertia: 3.1, accel: 1.75, rudderTurn: 0.82, windage: 1.15,
      hornFreq: 68, engineFreq: 26, camDist: 32.0, camHeight: 12.0,
      desc: 'Grues latérales embarquées : accès au marché ultra-rentable des conteneurs.',
    },
    {
      id: 'chem',
      name: 'Chimiquier / Tanker Produits',
      defaultShipName: 'MED CHEMIST',
      role: 'Carburants & Produits Chimiques',
      price: 950000,
      capacityLabel: '55 000 t',
      capacityMult: 19.00, fuelMult: 8.40, pilotMult: 4.80, tugsNeeded: 2, upkeep: 2250,
      cargos: ['oil', 'general'],
      length: 26.5, beam: 6.6, realLengthM: 184, realBeamM: 32, mapScale: 1.00,
      maxKnots: 16.5, maxRevKnots: 5.5,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 2.9, sternThrustPower: 2.5,
      mass: 4.3, inertia: 4.1, accel: 1.32, rudderTurn: 0.70, windage: 0.98,
      hornFreq: 64, engineFreq: 24, camDist: 35.0, camHeight: 13.2,
      desc: 'Pont vert et réseau inox haute précision : débloque le marché pétrolier !',
    },
    {
      id: 'container',
      name: 'Méga Porte-Conteneurs',
      defaultShipName: 'BRETAGNE EXPRESS',
      role: 'Fret Conteneurs Intercontinental',
      price: 1650000,
      capacityLabel: '18 000 EVP',
      capacityMult: 25.50, fuelMult: 10.80, pilotMult: 6.10, tugsNeeded: 3, upkeep: 3200,
      cargos: ['containers', 'general'],
      length: 30.0, beam: 7.0, realLengthM: 399, realBeamM: 59, mapScale: 1.16,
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
      price: 2750000,
      capacityLabel: '250 000 t brut',
      capacityMult: 33.00, fuelMult: 13.50, pilotMult: 7.50, tugsNeeded: 3, upkeep: 4200,
      cargos: ['oil'],
      length: 34.0, beam: 7.8, realLengthM: 333, realBeamM: 60, mapScale: 1.32,
      maxKnots: 16.5, maxRevKnots: 5.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 2.6, sternThrustPower: 2.2,
      mass: 6.8, inertia: 6.5, accel: 0.94, rudderTurn: 0.54, windage: 1.15,
      hornFreq: 54, engineFreq: 19, camDist: 44.0, camHeight: 16.5,
      desc: 'Géant des mers avec hélipad et pipelines. Maîtrisez le bimoteur !',
    },
    {
      id: 'lng',
      name: 'Méthanier GNL Géant',
      defaultShipName: 'ARMORIQUE LNG',
      role: 'Gaz Naturel Liquéfié',
      price: 4200000,
      capacityLabel: '174 000 m³ GNL',
      capacityMult: 42.00, fuelMult: 16.50, pilotMult: 9.00, tugsNeeded: 4, upkeep: 5500,
      cargos: ['lng', 'oil'],
      length: 35.0, beam: 7.8, realLengthM: 298, realBeamM: 48, mapScale: 1.36,
      maxKnots: 20.0, maxRevKnots: 6.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.1, sternThrustPower: 2.7,
      mass: 6.2, inertia: 5.9, accel: 1.18, rudderTurn: 0.62, windage: 1.55,
      hornFreq: 50, engineFreq: 21, camDist: 45.0, camHeight: 17.0,
      desc: 'Fleuron haute technologie à cuves sphériques Moss. Contrats records !',
    },
    // ======================== 6 NAVIRES SPÉCIAUX HORS-SÉRIE (BOUTIQUE VIP 3D!) ========================
    {
      id: 'fast_ferry',
      isSpecial: true,
      badge: '⚡ ÉDITION NGV',
      realPriceEur: 4.99,
      goldPrice: 600,
      defaultLivery: 'lic_corsicalinea',
      name: 'NGV Ferry Rapide (38 nds)',
      defaultShipName: 'CORSICA EXPRESS',
      role: 'Navire à Grande Vitesse · Hydrojet',
      price: 420000,
      capacityLabel: '1 400 pass.',
      capacityMult: 14.50, fuelMult: 5.20, pilotMult: 2.20, tugsNeeded: 1, upkeep: 950,
      cargos: ['general', 'containers', 'offshore'],
      length: 23.5, beam: 6.0, realLengthM: 120, realBeamM: 22, mapScale: 0.90,
      maxKnots: 38.0, maxRevKnots: 12.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 4.5, sternThrustPower: 4.0,
      mass: 2.4, inertia: 2.0, accel: 3.6, rudderTurn: 1.32, windage: 1.05,
      hornFreq: 92, engineFreq: 35, camDist: 31.0, camHeight: 11.4,
      speedBonusPct: 22,
      specialPerk: '⚡ Vitesse record 38 nds (-22 % durée traversées) + Maniabilité hydrojet',
      desc: 'Ferry rapide profilé à propulsion hydrojet : le plus rapide des mers !',
    },
    {
      id: 'icebreaker',
      isSpecial: true,
      badge: '❄️ NUCLÉAIRE',
      realPriceEur: 6.99,
      goldPrice: 850,
      defaultLivery: 'crimson',
      name: 'Brise-Glace Nucléaire Arktika',
      defaultShipName: 'ARKTIKA ATOM',
      role: 'Expédition Polaire & Convoi Tempête',
      price: 880000,
      capacityLabel: '75 000 ch · 0% Usure',
      capacityMult: 21.00, fuelMult: 2.50, pilotMult: 2.60, tugsNeeded: 1, upkeep: 1250,
      cargos: ['offshore', 'general', 'bulk', 'oil'],
      length: 26.0, beam: 7.0, realLengthM: 175, realBeamM: 34, mapScale: 1.02,
      maxKnots: 22.0, maxRevKnots: 10.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 4.6, sternThrustPower: 4.2,
      mass: 4.8, inertia: 4.0, accel: 2.6, rudderTurn: 1.12, windage: 0.72,
      hornFreq: 66, engineFreq: 26, camDist: 35.0, camHeight: 13.0,
      stormImmune: true,
      fuelSavePct: 55,
      specialPerk: '❄️ 0 % usure en tempête · -55 % carburant nucléaire · Hélipad 3D',
      desc: 'Brise-glace nucléaire blindé avec hélipad arrière : invincible par gros temps !',
    },
    {
      id: 'cable_layer',
      isSpecial: true,
      badge: '🔌 OFFSHORE PRO',
      realPriceEur: 7.99,
      goldPrice: 950,
      defaultLivery: 'lic_bourbon',
      name: 'Câblier & Offshore Bourbon Horizon',
      defaultShipName: 'BOURBON HORIZON',
      role: 'Câbles Sous-Marins & Éolien Offshore',
      price: 1250000,
      capacityLabel: '12 000 t câbles',
      capacityMult: 27.50, fuelMult: 6.20, pilotMult: 3.10, tugsNeeded: 1, upkeep: 1650,
      cargos: ['offshore', 'oil', 'general', 'containers'],
      length: 25.5, beam: 6.6, realLengthM: 138, realBeamM: 28, mapScale: 0.98,
      maxKnots: 19.0, maxRevKnots: 9.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 4.8, sternThrustPower: 4.5,
      mass: 3.5, inertia: 3.1, accel: 2.5, rudderTurn: 1.20, windage: 0.85,
      hornFreq: 78, engineFreq: 29, camDist: 34.0, camHeight: 12.8,
      cargoBonusPct: 30,
      specialPerk: '🔌 +30 % revenus sur tous les contrats · Portique A-Frame + Hélipad AV',
      desc: 'Navire technique d’élite à positionnement dynamique DP3, carrousel câble et grue offshore.',
    },
    {
      id: 'cruise',
      isSpecial: true,
      badge: '👑 PRESTIGE 360m',
      realPriceEur: 9.99,
      goldPrice: 1200,
      defaultLivery: 'white',
      name: 'Méga-Paquebot de Croisière',
      defaultShipName: 'SYMPHONY OF SEAS',
      role: 'Croisières Luxe · 6 500 Passagers',
      price: 2900000,
      capacityLabel: '6 500 pass. · 18 ponts',
      capacityMult: 38.00, fuelMult: 11.20, pilotMult: 5.50, tugsNeeded: 2, upkeep: 3400,
      cargos: ['general', 'containers', 'offshore'],
      length: 34.5, beam: 7.8, realLengthM: 362, realBeamM: 66, mapScale: 1.34,
      maxKnots: 24.5, maxRevKnots: 8.5,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 4.4, sternThrustPower: 4.0,
      mass: 5.6, inertia: 5.1, accel: 1.75, rudderTurn: 0.88, windage: 1.65,
      hornFreq: 56, engineFreq: 22, camDist: 44.5, camHeight: 16.8,
      cargoBonusPct: 20,
      specialPerk: '👑 ×38 revenus Prestige +20 % bonus · 5 ponts illuminés & 2 piscines 3D',
      desc: 'Ville flottante monumentale de 362 m avec balcons panoramiques et double cheminée.',
    },
    {
      id: 'superyacht',
      isSpecial: true,
      badge: '💎 ULTRA-LUXE',
      realPriceEur: 12.99,
      goldPrice: 1500,
      defaultLivery: 'white',
      name: 'Super-Yacht Privé Cap Noir One',
      defaultShipName: 'CAP NOIR ONE',
      role: 'Affrètement Milliardaire & VIP',
      price: 3600000,
      capacityLabel: '98 m · VIP Exclusif',
      capacityMult: 34.00, fuelMult: 4.80, pilotMult: 1.80, tugsNeeded: 0, upkeep: 1800,
      cargos: ['general', 'offshore', 'containers', 'bulk', 'oil', 'lng'],
      length: 22.0, beam: 5.6, realLengthM: 98, realBeamM: 17, mapScale: 0.88,
      maxKnots: 31.0, maxRevKnots: 11.0,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 4.8, sternThrustPower: 4.4,
      mass: 2.2, inertia: 1.9, accel: 3.3, rudderTurn: 1.38, windage: 0.76,
      hornFreq: 88, engineFreq: 34, camDist: 29.0, camHeight: 10.6,
      pilotCutPct: 50,
      cargoBonusPct: 25,
      specialPerk: '💎 Accepte TOUS les contrats · +25 % VIP · -50 % frais de pilote · 31 nds',
      desc: 'Le joyau absolu : coque blanc & or, piscine à débordement, hélipad et vitesse de 31 nds.',
    },
    {
      id: 'flagship_lng',
      isSpecial: true,
      badge: '🏆 FLAGSHIP 400m',
      realPriceEur: 14.99,
      goldPrice: 1800,
      defaultLivery: 'lic_cmacgm',
      name: 'Flagship Conteneurs GNL 400 m',
      defaultShipName: 'JACQUES SAADÉ',
      role: 'Ultra-Large Container Vessel · GNL',
      price: 5500000,
      capacityLabel: '24 000 EVP · GNL',
      capacityMult: 54.00, fuelMult: 10.50, pilotMult: 7.20, tugsNeeded: 3, upkeep: 4600,
      cargos: ['containers', 'general', 'lng', 'bulk'],
      length: 36.5, beam: 8.0, realLengthM: 400, realBeamM: 61, mapScale: 1.42,
      maxKnots: 24.0, maxRevKnots: 7.2,
      twinScrew: true,
      hasBowThruster: true, hasSternThruster: true,
      bowThrustPower: 3.8, sternThrustPower: 3.4,
      mass: 6.4, inertia: 6.0, accel: 1.45, rudderTurn: 0.72, windage: 1.45,
      hornFreq: 48, engineFreq: 19, camDist: 47.0, camHeight: 17.5,
      fuelSavePct: 35,
      cargoBonusPct: 18,
      specialPerk: '🏆 N°1 Rentabilité (×54 fret +18 %) · -35 % carburant GNL · 24 000 EVP',
      desc: 'Le plus puissant porte-conteneurs GNL du monde (400 m) : rentabilité hors norme !',
    },
  ];

  // ======================== BOUTIQUE VIP & MONÉTISATION SANDBOX (v27) ========================
  const STORE_CONFIG = {
    sandboxMode: true,
    sandboxLabel: 'MODE TEST SANDBOX · 0,00 €',
    currencySymbol: '🪙',
    currencyName: 'Crédits Or',
  };

  const GOLD_PACKS = [
    { id: 'gold_100',  icon: '🪙', title: 'Poignée d’Or',        gold: 100,  bonusPct: 0,  realPriceEur: 0.99,  tag: '' },
    { id: 'gold_550',  icon: '💰', title: 'Sac de l’Officier',   gold: 550,  bonusPct: 10, realPriceEur: 4.99,  tag: '+10 % BONUS' },
    { id: 'gold_1200', icon: '🧰', title: 'Coffre du Capitaine', gold: 1200, bonusPct: 20, realPriceEur: 9.99,  tag: '⭐ POPULAIRE' },
    { id: 'gold_2600', icon: '👑', title: 'Trésor d’Armateur',   gold: 2600, bonusPct: 30, realPriceEur: 19.99, tag: '+30 % BONUS' },
    { id: 'gold_7000', icon: '💎', title: 'Lingots d’Empire',    gold: 7000, bonusPct: 40, realPriceEur: 49.99, tag: '🔥 MEILLEURE OFFRE' },
  ];

  const CASH_INJECTIONS = [
    { id: 'cash_250k', icon: '💶', title: 'Apport Trésorerie +250 000 €',   cash: 250000,  goldPrice: 140, desc: 'Injection bancaire immédiate pour acheter un navire ou un dock.' },
    { id: 'cash_1m2',  icon: '🏦', title: 'Fonds d’Investissement +1,2 M €',cash: 1200000, goldPrice: 520, desc: 'Accélérez votre flotte vers les Supertankers & Terminaux.' },
    { id: 'cash_4m',   icon: '🏛️', title: 'Méga-Capital +4 500 000 €',      cash: 4500000, goldPrice: 1450, desc: 'Trésorerie colossale pour racheter vos concurrents (OPA).' },
  ];

  const VIP_BUNDLES = [
    {
      id: 'pack_starter',
      oneTime: true,
      icon: '🚀',
      badge: '🔥 -80 % · VALEUR ×5',
      title: 'Pack Débutant "Cap sur l’Empire"',
      realPriceEur: 2.99,
      oldPriceEur: 14.99,
      accent: '#10b981',
      items: ['+500 🪙 Crédits Or', '+250 000 € Trésorerie', 'Licence Officielle CMA CGM', '3× Caisse Atelier Complète'],
      rewards: { gold: 500, cash: 250000, licenses: ['cmacgm'], crates: { master_crate: 3 } },
      desc: 'Offre de bienvenue unique pour propulser immédiatement votre compagnie maritime.',
    },
    {
      id: 'pass_vip_30d',
      oneTime: false,
      isVipPass: true,
      icon: '👑',
      badge: '⭐ PASS AMIRAL · 30 JOURS',
      title: 'Pass Amiral VIP (30 jours)',
      realPriceEur: 9.99,
      oldPriceEur: 19.99,
      accent: '#f59e0b',
      items: ['+25 % revenus fret sur TOUTE la flotte', 'Remorqueurs 3D 100 % GRATUITS', '-25 % temps de traversée & -50 % pilote', '+300 🪙 immédiats + 50 🪙/jour'],
      rewards: { gold: 300, vipDays: 30 },
      desc: 'L’abonnement ultime des grands armateurs : rentabilité maximale et privilèges VIP.',
    },
    {
      id: 'pack_flash_polar',
      oneTime: false,
      isFlash: true,
      icon: '⚡',
      badge: '⏱️ OFFRE FLASH -42 %',
      title: 'Pack Expédition Polaire & Or',
      realPriceEur: 7.99,
      oldPriceEur: 13.99,
      accent: '#38bdf8',
      items: ['Brise-Glace Nucléaire ARKTIKA (3D)', '+800 🪙 Crédits Or', '+600 000 € Trésorerie', 'Licence Bourbon Offshore'],
      rewards: { gold: 800, cash: 600000, specialShips: ['icebreaker'], licenses: ['bourbon'] },
      desc: 'Offre limitée du jour : navire polaire invincible + trésorerie massive.',
    },
    {
      id: 'pack_alliance_all',
      oneTime: true,
      icon: '🌍',
      badge: '🏷️ -45 % TOUTES COMPAGNIES',
      title: 'Pack Alliance Mondiale (7 Licences)',
      realPriceEur: 11.99,
      oldPriceEur: 19.93,
      accent: '#8b5cf6',
      items: ['CMA CGM, Corsica Linea, Algérie Ferries', 'Maersk, MSC, Hapag-Lloyd, Bourbon', 'Tous les pavillons & livrées 3D', '+400 🪙 Crédits Or offerts'],
      rewards: { gold: 400, licenses: ['cmacgm', 'corsicalinea', 'algerieferries', 'maersk', 'msc', 'hapag', 'bourbon'] },
      desc: 'Débloquez d’un coup les 7 vraies compagnies maritimes avec leurs bonus de fret !',
    },
    {
      id: 'pack_emperor',
      oneTime: false,
      icon: '🏆',
      badge: '💎 ÉDITION EMPEREUR',
      title: 'Méga-Pack Empereur des Mers',
      realPriceEur: 24.99,
      oldPriceEur: 49.99,
      accent: '#ec4899',
      items: ['Flagship GNL 400m + Méga-Paquebot 362m', '+2 500 🪙 Crédits Or + 2 500 000 €', 'Pass Amiral VIP (30 jours)', 'Licences CMA CGM + MSC + Maersk'],
      rewards: { gold: 2500, cash: 2500000, vipDays: 30, specialShips: ['flagship_lng', 'cruise'], licenses: ['cmacgm', 'msc', 'maersk'] },
      desc: 'Le coffret suprême pour dominer les 28 ports mondiaux et racheter tous vos rivaux.',
    },
  ];

  const BOOSTERS = [
    { id: 'turbo2x',   icon: '⚡', title: 'Turbo Océan ×2 (15 min)',       goldPrice: 80,  durationSec: 900, desc: 'Double la vitesse de TOUS vos navires en mer pendant 15 minutes !' },
    { id: 'fret2x',    icon: '💰', title: 'Fret en Or ×2 (15 min)',         goldPrice: 120, durationSec: 900, desc: 'Double (+100 %) les revenus nets de tous vos contrats pendant 15 minutes !' },
    { id: 'repairAll', icon: '🔧', title: 'Réparation Flotte Complète 100%',goldPrice: 90,  instant: true,    desc: 'Restaure instantanément Coque, Moteurs et Propulseurs à 100 % sur TOUTE votre flotte.' },
  ];

  const MYSTERY_CRATES = [
    {
      id: 'crate_sailor', icon: '📦', title: 'Coffre Matelot', goldPrice: 120, accent: '#38bdf8',
      oddsText: '180k–450k € · Kits Réparation · Booster Turbo ×2',
      desc: 'Récompense garantie instantanée pour dynamiser vos traversées.',
    },
    {
      id: 'crate_captain', icon: '🧰', title: 'Coffre du Capitaine', goldPrice: 300, accent: '#a855f7',
      oddsText: '600k–1,5 M € · Licence Compagnie · 30% chance Navire Spécial !',
      desc: 'Haute probabilité de débloquer une vraie compagnie ou un navire hors-série !',
    },
    {
      id: 'crate_admiral', icon: '👑', title: 'Coffre Légendaire Amiral', goldPrice: 650, accent: '#f59e0b',
      oddsText: '55% chance NAVIRE SPÉCIAL 3D · 2,5M–5M € · Licence Officielle !',
      desc: 'Le coffre le plus prestigieux : jackpot de navires 3D hors-série et millions € !',
    },
  ];

  const HQ_UPGRADES = [
    { id: 'meteo_sat',     icon: '🛰️', title: 'Centre Météo Satellite',        cashPrice: 450000,  goldPrice: 280, desc: '-50 % d’usure en tempête sur toute votre flotte à vie.' },
    { id: 'academy',       icon: '🎓', title: 'Académie des Capitaines',       cashPrice: 650000,  goldPrice: 390, desc: '-30 % frais de pilote auto + +15 % prime sur vos manœuvres 3D.' },
    { id: 'fuel_contract', icon: '⛽', title: 'Contrat Carburant Mondial',     cashPrice: 850000,  goldPrice: 480, desc: '-25 % sur la facture de carburant dans les 28 ports à vie.' },
    { id: 'private_tugs',  icon: '🚤', title: 'Flotte de Remorqueurs Privés',  cashPrice: 1200000, goldPrice: 650, desc: 'Remorqueur d’assistance 3D 100 % GRATUIT dans tous les ports !' },
  ];

  const UPGRADES = {
    engine: { id: 'engine', label: 'Moteurs +18%', icon: '⚙️', costPct: 0.22, desc: 'Traversée plus rapide + meilleure poussée 3D' },
    cargo:  { id: 'cargo',  label: 'Cales +22%',   icon: '📦', costPct: 0.26, desc: '+22 % de revenus sur chaque contrat' },
    eco:    { id: 'eco',    label: 'Éco-Fuel -30%',icon: '⛽', costPct: 0.16, desc: '-30 % sur les coûts de carburant' },
  };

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
  const getLivery = (id) => SHIP_LIVERIES.find((l) => l.id === id) || SHIP_LIVERIES[0];
  const getCompanyLicense = (id) => COMPANY_LICENSES.find((l) => l.id === id) || null;
  const isVipActive = (co) => !!(co && co.vipPassUntil && co.vipPassUntil > Date.now());
  const isBoosterActive = (co, key) => !!(co && co.activeBoosters && co.activeBoosters[key + 'Until'] > Date.now());
  const hasCompanyLicense = (co, licId) => !!(co && Array.isArray(co.unlockedLicenses) && co.unlockedLicenses.includes(licId));
  const isSpecialShipUnlocked = (co, classId) => !!(co && Array.isArray(co.unlockedSpecialShips) && co.unlockedSpecialShips.includes(classId));
  const getUpgradeCost = (shipClass, upgKey) => Math.round((shipClass.price * UPGRADES[upgKey].costPct) / 50) * 50;

  let contractSeq = 1;
  function generateContractsForPort(portId, count = 8, marketEvent = null, guaranteedCargos = null) {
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

    const byDist = [...others].sort((a, b) => routeDistanceNm(origin.id, a.id) - routeDistanceNm(origin.id, b.id));
    const nearPool = byDist.slice(0, 7).sort(() => Math.random() - 0.5);
    const midPool  = byDist.slice(7, 17).sort(() => Math.random() - 0.5);
    const farPool  = byDist.slice(17).sort(() => Math.random() - 0.5);

    const chosen = [];
    const pushUnique = (p) => { if (p && !chosen.includes(p)) chosen.push(p); };
    nearPool.slice(0, 3).forEach(pushUnique);
    midPool.slice(0, 3).forEach(pushUnique);
    farPool.slice(0, 2).forEach(pushUnique);
    while (chosen.length < count && others.length > chosen.length) {
      pushUnique(others[Math.floor(Math.random() * others.length)]);
    }

    const validGuaranteed = Array.isArray(guaranteedCargos)
      ? guaranteedCargos.filter((k) => !!CARGO_TYPES[k])
      : [];

    for (let i = 0; i < Math.min(count, chosen.length); i++) {
      const dest = chosen[i];
      const dist = routeDistanceNm(origin.id, dest.id);
      let cargoType;
      if (validGuaranteed.length > 0 && i < 2) {
        cargoType = validGuaranteed[i % validGuaranteed.length];
      } else if (i === 0) cargoType = 'general';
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

      let boom = false, eventMult = 1.0;
      if (marketEvent && (origin.region === marketEvent.region || dest.region === marketEvent.region || cargoType === marketEvent.cargoType)) {
        eventMult = marketEvent.mult;
        boom = true;
      }

      // Storm-risk routes (+30% bonus, light hull wear only in storms!) & VIP Large-Ship Contracts!
      const roughRegions = ['Europe', 'Océanie', 'Afrique', 'Amériques'];
      const stormBonus = (i === 3 || (i === 5 && (roughRegions.includes(dest.region) || dest.windKnots >= 16)));
      let vipMinLengthM = 0;
      let vipMult = 1.0;
      if (i === 6) { vipMinLengthM = 150; vipMult = 1.40; }
      else if (i === 7) { vipMinLengthM = 280; vipMult = 1.60; }

      const stormMult = stormBonus ? 1.30 : 1.0;
      // Sweet-spot margins: fuel ~13-18%, pilot ~12-18%, clear profit on every voyage!
      const reward = Math.round((740 + dist * 0.34) * cMeta.baseRate * eventMult * stormMult * vipMult * (0.92 + Math.random() * 0.18) / 10) * 10;
      const fuelCost = Math.round((65 + dist * 0.055) * (0.78 + cMeta.baseRate * 0.20));
      // Realistic maritime voyage duration: minimum 62s (~1 min) for short coastal routes, up to 240s (~4 min) long-haul!
      const transitSec = Math.max(62, Math.min(240, Math.round(58 + dist / 48)));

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
        stormBonus,
        stormWear: stormBonus ? (5 + Math.floor(Math.random() * 5)) : 0,
        vipMinLengthM,
        pilotFee: Math.round(dest.pilotFee * (0.75 + cMeta.baseRate * 0.26)),
      });
    }
    return list;
  }

  // Real-World Tonnage / Capacity-Scaled Contract Economics for a Specific Ship!
  function computeContractForShip(contract, ship, company = null) {
    const sc = ship ? getShipClass(ship.classId) : SHIP_CLASSES[0];
    const capMult = sc.capacityMult || 1.0;
    const fuelMult = sc.fuelMult || 1.0;
    const pilotMult = sc.pilotMult || 1.0;
    const up = (ship && ship.upgrades) || {};
    const cargoBoost = up.cargo ? 1.22 : 1.0;
    const ecoCut = up.eco ? 0.70 : 1.0;
    const engBoost = up.engine ? 1.18 : 1.0;
    const hull = ship ? Math.max(10, ship.hull || 100) : 100;
    const hullSpeedFactor = hull < 85 ? (0.70 + 0.30 * (hull / 85)) : 1.0;

    // VIP Pass, Official Company License, Special Ship Perks, Boosters & HQ Upgrades!
    const liv = ship ? getLivery(ship.liveryId) : null;
    const licMult = (liv && liv.freightBonusPct) ? (1 + liv.freightBonusPct / 100) : 1.0;
    const spCargoMult = sc.cargoBonusPct ? (1 + sc.cargoBonusPct / 100) : 1.0;
    const spFuelCut = sc.fuelSavePct ? (1 - sc.fuelSavePct / 100) : 1.0;
    const spPilotCut = sc.pilotCutPct ? (1 - sc.pilotCutPct / 100) : 1.0;
    const spSpeedMult = sc.speedBonusPct ? (1 + sc.speedBonusPct / 100) : 1.0;

    const vipMult = isVipActive(company) ? 1.25 : 1.0;
    const vipPilotCut = isVipActive(company) ? 0.50 : 1.0;
    const vipSpeedMult = isVipActive(company) ? 1.25 : 1.0;
    const hqUp = (company && company.hqUpgrades) || {};
    const hqFuelCut = hqUp.fuel_contract ? 0.75 : 1.0;
    const hqPilotCut = hqUp.academy ? 0.70 : 1.0;
    const boosterFret = isBoosterActive(company, 'fret2x') ? 2.0 : 1.0;

    const reward = Math.round((contract.reward * capMult * cargoBoost * licMult * spCargoMult * vipMult * boosterFret) / 10) * 10;
    const fuelCost = Math.round((contract.fuelCost * fuelMult * ecoCut * spFuelCut * hqFuelCut) / 10) * 10;
    const pilotFee = Math.round((contract.pilotFee * pilotMult * spPilotCut * vipPilotCut * hqPilotCut) / 10) * 10;
    const speedRatio = 15.0 / Math.max(8, (sc.maxKnots || 14) * engBoost * hullSpeedFactor * spSpeedMult * vipSpeedMult);
    const minTransit = (isVipActive(company) || sc.speedBonusPct) ? 45 : 60;
    const transitSec = Math.max(minTransit, Math.min(260, Math.round((contract.transitSec || 68) * speedRatio)));
    const vipOk = !contract.vipMinLengthM || (sc.realLengthM || 30) >= contract.vipMinLengthM;
    const cargoOk = sc.cargos.includes(contract.cargoType);

    return {
      reward,
      fuelCost,
      pilotFee,
      netProfit: reward - fuelCost,
      transitSec,
      tugsNeeded: sc.tugsNeeded || 0,
      volumeLabel: sc.capacityLabel,
      capacityMult: capMult,
      vipOk,
      cargoOk,
      eligible: vipOk && cargoOk,
      hullSlowed: hull < 85,
      bonusApplied: licMult * spCargoMult * vipMult * boosterFret > 1.01,
    };
  }

  // Maritime Bank Loan Tiers (fair 16% interest & 20% auto-repayment from voyages!)
  const BANK_LOANS = [
    { id: 'loan_coastal', label: 'Prêt Côtier',      principal: 10000,  repayTotal: 11600,  minFleet: 1, desc: 'Crédit de trésorerie pour accélérer vers le Cargo Côtier.' },
    { id: 'loan_armateur',label: 'Prêt Armateur',    principal: 55000,  repayTotal: 64000,  minFleet: 2, desc: 'Financez un Ro-Ro, Vraquier Panamax ou Grand Ferry.' },
    { id: 'loan_mega',    label: 'Prêt Méga-Flotte', principal: 250000, repayTotal: 290000, minFleet: 4, desc: 'Levier bancaire pour les géants 399 m, VLCC et GNL.' },
  ];

  // Career Milestones & Rewarding Progressive Cash Bonuses!
  const CAREER_GOALS = [
    { id: 'g_first_ship',  icon: '🚢', title: 'Premier Armement',        desc: 'Acheter votre premier navire au Chantier.',              reward: 1200,   check: (c) => (c.fleet || []).length >= 1 },
    { id: 'g_first_trip',  icon: '📜', title: 'Baptême Commercial',      desc: 'Terminer votre premier contrat maritime.',               reward: 1800,   check: (c) => (c.completedContracts || 0) >= 1 },
    { id: 'g_med_shuttle', icon: '⚓', title: 'Pont Marseille–Alger',    desc: 'Réussir une traversée entre Marseille et Alger.',        reward: 3500,   check: (c) => !!c.medShuttleDone },
    { id: 'g_s_rank_3',    icon: '🏆', title: 'Capitaine d’Élite',       desc: 'Réussir 3 accostages manuels 3D Rang S.',                reward: 6500,   check: (c) => (c.sRankCount || 0) >= 3 },
    { id: 'g_staff_2',     icon: '👔', title: 'Patron d’Affréteurs',     desc: 'Recruter 2 affréteurs dans l’onglet Équipe.',            reward: 8000,   check: (c) => (c.staff || []).length >= 2 },
    { id: 'g_storm_2',     icon: '⛈️', title: 'Chasseur de Tempêtes',    desc: 'Livrer 2 contrats en zone de Tempête (+30 %).',          reward: 10000,  check: (c) => (c.stormTrips || 0) >= 2 },
    { id: 'g_fleet_4',     icon: '🌍', title: 'Armateur Confirmé',       desc: 'Posséder au moins 4 navires dans votre flotte.',         reward: 32000,  check: (c) => (c.fleet || []).length >= 4 },
    { id: 'g_val_1m',      icon: '💎', title: 'Premier Million (1 M €)', desc: 'Atteindre 1 000 000 € de valorisation de compagnie.',    reward: 110000, check: (c) => companyValuation(c) >= 1000000 },
  ];

  const SAVE_KEY = 'cap_noir_armateur_v6';

  function createInitialRivals() {
    return [
      {
        id: 'r_breizh', name: 'Breizh Offshore SAS', color: '#fb923c', specialty: 'Cabotage & Offshore',
        cash: 25000, fleetCount: 2,
        ships: [
          { from: 'brest', to: 'lehavre', progress: 0.35, speed: 0.032, classId: 'psv' },
          { from: 'dakar', to: 'tangier', progress: 0.55, speed: 0.025, classId: 'coaster' },
        ],
      },
      {
        id: 'r_medlink', name: 'MedLink Maritime', color: '#4ade80', specialty: 'Méditerranée & Afrique',
        cash: 95000, fleetCount: 3,
        ships: [
          { from: 'marseille', to: 'alger', progress: 0.45, speed: 0.036, classId: 'coaster' },
          { from: 'barcelona', to: 'piraeus', progress: 0.20, speed: 0.028, classId: 'feeder' },
          { from: 'genoa', to: 'suez', progress: 0.65, speed: 0.026, classId: 'feeder' },
        ],
      },
      {
        id: 'r_pacific', name: 'Pacific Bulk Corp', color: '#a78bfa', specialty: 'Vrac & Minerais Mondiaux',
        cash: 310000, fleetCount: 4,
        ships: [
          { from: 'santos', to: 'capetown', progress: 0.25, speed: 0.019, classId: 'bulker' },
          { from: 'sydney', to: 'shanghai', progress: 0.60, speed: 0.021, classId: 'bulker' },
          { from: 'abidjan', to: 'rotterdam', progress: 0.40, speed: 0.022, classId: 'bulker' },
        ],
      },
      {
        id: 'r_atlas', name: 'Atlas Oil Tankers', color: '#f87171', specialty: 'Pétrole Brut VLCC',
        cash: 950000, fleetCount: 5,
        ships: [
          { from: 'dubai', to: 'mumbai', progress: 0.30, speed: 0.027, classId: 'tanker' },
          { from: 'jeddah', to: 'suez', progress: 0.50, speed: 0.030, classId: 'tanker' },
          { from: 'alger', to: 'newyork', progress: 0.20, speed: 0.018, classId: 'tanker' },
        ],
      },
      {
        id: 'r_nord', name: 'Nordic Container Line', color: '#38bdf8', specialty: 'Méga Conteneurs',
        cash: 2400000, fleetCount: 6,
        ships: [
          { from: 'rotterdam', to: 'newyork', progress: 0.52, speed: 0.022, classId: 'container' },
          { from: 'singapore', to: 'rotterdam', progress: 0.15, speed: 0.017, classId: 'container' },
          { from: 'losangeles', to: 'panama', progress: 0.70, speed: 0.024, classId: 'container' },
        ],
      },
      {
        id: 'r_nippon', name: 'Nippon LNG Express', color: '#facc15', specialty: 'GNL & Asie-Pacifique',
        cash: 5500000, fleetCount: 8,
        ships: [
          { from: 'tokyo', to: 'sydney', progress: 0.40, speed: 0.021, classId: 'lng' },
          { from: 'dubai', to: 'hongkong', progress: 0.65, speed: 0.019, classId: 'lng' },
          { from: 'panama', to: 'miami', progress: 0.30, speed: 0.032, classId: 'lng' },
        ],
      },
    ];
  }

  // =========================================================================
  // MARITIME STAFF / SHIPPING BROKERS RECRUITMENT SYSTEM (RH & AUTO-FLOTTE!)
  // =========================================================================
  const STAFF_NAMES = [
    { name: 'Karim Benali',      origin: 'Alger',      avatar: '🧔🏽‍♂️' },
    { name: 'Claire Delacroix',  origin: 'Marseille',  avatar: '👩🏼‍💼' },
    { name: 'Youssef Mansouri',  origin: 'Oran',       avatar: '👨🏽‍✈️' },
    { name: 'Thomas Lefèvre',    origin: 'Le Havre',   avatar: '👨🏻‍💼' },
    { name: 'Nadia Khelifi',     origin: 'Tunis',      avatar: '👩🏽‍💼' },
    { name: 'Sébastien Morel',   origin: 'Brest',      avatar: '👨🏼‍✈️' },
    { name: 'Amine Boudiaf',     origin: 'Alger',      avatar: '👨🏽‍💼' },
    { name: 'Elena Rossi',       origin: 'Gênes',      avatar: '👩🏻‍💼' },
    { name: 'Kenji Sato',        origin: 'Tokyo',      avatar: '👨🏻‍💻' },
    { name: 'Camille Laurent',   origin: 'Rotterdam',  avatar: '👩🏼‍✈️' },
    { name: 'Mehdi Haddad',      origin: 'Tanger',     avatar: '🧔🏽‍♂️' },
    { name: 'Henrik Lindqvist',  origin: 'Hambourg',   avatar: '👨🏼‍💼' },
    { name: 'Sofia Morales',     origin: 'Barcelone',  avatar: '👩🏽‍💼' },
    { name: 'David Chen',        origin: 'Singapour',  avatar: '👨🏻‍💼' },
    { name: 'Mourad Zeroual',    origin: 'Marseille',  avatar: '👨🏽‍✈️' },
    { name: 'Amina Diallo',      origin: 'Dakar',      avatar: '👩🏾‍💼' },
  ];

  const STAFF_SPECIALTIES = [
    { id: 'all',        label: 'Fret Polyvalent' },
    { id: 'med',        label: 'Méditerranée & Maghreb' },
    { id: 'containers', label: 'Conteneurs Express' },
    { id: 'oil',        label: 'Pétrole & GNL' },
    { id: 'bulk',       label: 'Vrac & Matières Premières' },
  ];

  const STAFF_TIERS = {
    poor: {
      tier: 'poor', label: 'Débutant (Moyen)', color: '#94a3b8', stars: 1,
      hireMin: 1000, hireMax: 2000, salMin: 120, salMax: 200,
      negMin: -0.05, negMax: 0.04, speedMin: 14, speedMax: 22,
      pilotDisc: 0.05, maxShips: 1,
      bio: 'Peu expérimenté : lent à trouver du fret, petites marges.',
    },
    good: {
      tier: 'good', label: 'Bon Affréteur', color: '#38bdf8', stars: 3,
      hireMin: 4200, hireMax: 7200, salMin: 320, salMax: 520,
      negMin: 0.10, negMax: 0.18, speedMin: 8, speedMax: 12,
      pilotDisc: 0.20, maxShips: 2,
      bio: 'Fiable et sérieux : place rapidement 2 navires avec de bonnes marges.',
    },
    great: {
      tier: 'great', label: 'Très Bon (Senior)', color: '#c084fc', stars: 4,
      hireMin: 15000, hireMax: 26000, salMin: 850, salMax: 1350,
      negMin: 0.20, negMax: 0.30, speedMin: 4.5, speedMax: 7.0,
      pilotDisc: 0.32, maxShips: 3,
      bio: 'Fin négociateur : cible les booms régionaux et réduit les frais portuaires.',
    },
    elite: {
      tier: 'elite', label: 'Directeur Élite', color: '#fbbf24', stars: 5,
      hireMin: 45000, hireMax: 72000, salMin: 2200, salMax: 3200,
      negMin: 0.34, negMax: 0.46, speedMin: 2.5, speedMax: 4.0,
      pilotDisc: 0.48, maxShips: 5,
      bio: 'Légende du fret mondial : gère 5 navires, contrats VIP ultra-rentables.',
    },
  };

  let staffSeq = 1;
  function generateStaffCandidates(count = 7) {
    // Always guarantee a realistic mix of poor, good, great, and elite profiles!
    const tierPlan = ['poor', 'poor', 'good', 'good', 'great', 'great', 'elite'];
    const pool = [...STAFF_NAMES].sort(() => Math.random() - 0.5);
    const out = [];
    for (let i = 0; i < count; i++) {
      const tKey = tierPlan[i % tierPlan.length];
      const cfg = STAFF_TIERS[tKey];
      const p = pool[i % pool.length];
      const spec = STAFF_SPECIALTIES[Math.floor(Math.random() * STAFF_SPECIALTIES.length)];
      const r = () => Math.random();
      const hireCost = Math.round((cfg.hireMin + r() * (cfg.hireMax - cfg.hireMin)) / 50) * 50;
      const salary = Math.round((cfg.salMin + r() * (cfg.salMax - cfg.salMin)) / 10) * 10;
      const negotiation = Math.round((cfg.negMin + r() * (cfg.negMax - cfg.negMin)) * 100) / 100;
      const speedSec = Math.round((cfg.speedMin + r() * (cfg.speedMax - cfg.speedMin)) * 10) / 10;
      const stars = tKey === 'poor' ? (Math.random() > 0.5 ? 2 : 1) : cfg.stars;
      out.push({
        uid: 'stf_' + Date.now() + '_' + (staffSeq++),
        name: p.name,
        origin: p.origin,
        avatar: p.avatar,
        specialty: spec.label,
        specialtyId: spec.id,
        tier: tKey,
        tierLabel: cfg.label,
        tierColor: cfg.color,
        stars,
        hireCost,
        salary,
        negotiation, // -0.08 .. +0.44
        speedSec,    // seconds between auto-dispatches
        pilotDiscount: cfg.pilotDisc,
        maxShips: cfg.maxShips,
        bio: cfg.bio,
        autoCharter: true,
        autoDock: false, // Par défaut, le Capitaine choisit à l'arrivée s'il manœuvre en 3D ou paie le pilote!
        workTimer: 1.5,
        contractsSigned: 0,
        revenueGenerated: 0,
        lastAction: 'En poste — recherche de fret...',
      });
    }
    return out;
  }

  // =========================================================================
  // PORTABLE REPAIR KITS, LIVE MARITIME AUCTIONS (MISES À PRIX) & TERMINALS!
  // =========================================================================
  const REPAIR_ITEMS = [
    {
      id: 'hull_kit',
      icon: '🧰',
      name: 'Kit Coque & Carénage',
      label: 'Kit Coque & Carénage',
      short: 'Coque +35 %',
      price: 2800,
      target: 'hull',
      restore: 35,
      effects: { hull: 35 },
      desc: 'Plaques d’acier, résine marine & antifouling : répare +35 % de coque partout (même en mer).',
    },
    {
      id: 'engine_kit',
      icon: '⚙️',
      name: 'Pièces Moteur & Injecteurs',
      label: 'Pièces Moteur & Injecteurs',
      short: 'Moteurs +40 %',
      price: 3900,
      target: 'engine',
      restore: 40,
      effects: { engineHealth: 40 },
      desc: 'Injecteurs, filtres et joints haute pression : restaure +40 % d’état moteur partout.',
    },
    {
      id: 'thruster_kit',
      icon: '🎛️',
      name: 'Module Propulseurs & Radar',
      label: 'Module Propulseurs & Radar',
      short: 'Prop. +45 %',
      price: 3400,
      target: 'thruster',
      restore: 45,
      effects: { thrusterHealth: 45 },
      desc: 'Vérins hydrauliques & capteurs passerelle : restaure +45 % de réactivité propulseurs.',
    },
    {
      id: 'master_crate',
      icon: '🔧',
      name: 'Caisse Atelier Naval Complète',
      label: 'Caisse Atelier Naval Complète',
      short: 'Tout +35 %',
      price: 8500,
      target: 'all',
      restore: 35,
      effects: { hull: 35, engineHealth: 35, thrusterHealth: 35 },
      desc: 'Lot complet d’urgence : répare +35 % Coque, Moteurs et Propulseurs en un seul clic !',
    },
  ];

  const getRepairItem = (id) => REPAIR_ITEMS.find((x) => x.id === id) || REPAIR_ITEMS[0];

  const MEGA_HUBS = new Set(['rotterdam', 'singapore', 'shanghai', 'newyork', 'dubai', 'tokyo', 'hongkong', 'losangeles']);
  const MAJOR_HUBS = new Set(['marseille', 'alger', 'barcelona', 'hamburg', 'lehavre', 'suez', 'panama', 'sydney', 'genoa', 'piraeus', 'tangier']);

  function getTerminalPrice(portId) {
    if (MEGA_HUBS.has(portId)) return 145000;
    if (MAJOR_HUBS.has(portId)) return 82000;
    return 46000;
  }

  function getDockPassiveIncome(portId, isDrydock = false) {
    const base = MEGA_HUBS.has(portId) ? 2600 : (MAJOR_HUBS.has(portId) ? 1650 : 980);
    return isDrydock ? Math.round(base * 0.85) : base;
  }

  const AUCTION_RIVALS = [
    'Breizh Offshore', 'MedLink Maritime', 'Pacific Bulk', 'Atlas Tankers', 'Nordic Line', 'Nippon LNG',
  ];

  const SEIZED_SHIP_NAMES = [
    'ATLANTIC SPIRIT', 'MED EXPRESS', 'MASSILIA STAR', 'CASBAH TRADER', 'BREIZH FALCON',
    'NORDIC HORIZON', 'PACIFIC DAWN', 'LEVANT CARRIER', 'GIBRALTAR WAVE', 'SANTOS VENTURE',
    'CORSICA PRIDE', 'ROTTERDAM GIANT', 'ALGERIA GLORY', 'SOLARIS MARINER',
  ];

  let auctionSeq = 1;
  function generateAuctionLots(companyOrCount = null, countArg = 4) {
    const co = (companyOrCount && typeof companyOrCount === 'object') ? companyOrCount : null;
    const count = typeof companyOrCount === 'number' ? companyOrCount : countArg;
    const ownedTerms = new Set((co && co.ownedTerminals) || []);
    const ownedDrys = new Set((co && co.ownedDrydocks) || []);
    const wealth = co ? Math.max(4500, (co.cash || 0) + companyValuation(co) * 0.35) : 12000;
    const lots = [];

    // 1) Lot #1: Private Dock / Terminal Concession (Mise à prix -45% to -55%!)
    const availDockPorts = PORTS.filter((p) => !ownedTerms.has(p.id));
    const dockPool = availDockPorts.length > 0 ? availDockPorts : PORTS;
    // Prefer affordable regional/major ports early on so players can actually bid!
    const affordableDocks = dockPool.filter((p) => getTerminalPrice(p.id) <= Math.max(42000, wealth * 2.2));
    const dockPort = (affordableDocks.length ? affordableDocks : dockPool)[Math.floor(Math.random() * (affordableDocks.length || dockPool.length))];
    if (dockPort) {
      const marketValue = getTerminalPrice(dockPort.id);
      const startPrice = Math.round((marketValue * (0.44 + Math.random() * 0.08)) / 250) * 250;
      const minStep = Math.max(500, Math.round((marketValue * 0.06) / 250) * 250);
      const maxRivalBid = Math.round((marketValue * (0.64 + Math.random() * 0.16)) / 250) * 250;
      const shortName = dockPort.name.split('·')[0].trim();
      const dockNum = 2 + (auctionSeq % 7);
      lots.push({
        id: 'auc_' + Date.now() + '_' + (auctionSeq++),
        kind: 'dock',
        icon: '🏢',
        title: `Dock & Terminal n°${dockNum} · ${shortName}`,
        portId: dockPort.id,
        portName: shortName,
        perkSummary: `+${getDockPassiveIncome(dockPort.id, false)} €/cycle · +15 % Fret · -50 % Pilote · -40 % Cale`,
        marketValue,
        startPrice,
        currentBid: startPrice,
        minStep,
        highestBidder: null,
        rivalName: AUCTION_RIVALS[Math.floor(Math.random() * AUCTION_RIVALS.length)],
        maxRivalBid,
        timeLeftSec: 55,
        status: 'open',
      });
    }

    // 2) Lot #2: Private Dry-Dock / Naval Shipyard Slipway Concession!
    const availDryPorts = PORTS.filter((p) => !ownedDrys.has(p.id) && (!dockPort || p.id !== dockPort.id));
    const dryPool = availDryPorts.length > 0 ? availDryPorts : PORTS;
    const dryPort = dryPool[Math.floor(Math.random() * dryPool.length)];
    if (dryPort && lots.length < count) {
      const marketValue = Math.round(getTerminalPrice(dryPort.id) * 0.85 / 500) * 500;
      const startPrice = Math.round((marketValue * (0.42 + Math.random() * 0.10)) / 250) * 250;
      const minStep = Math.max(500, Math.round((marketValue * 0.06) / 250) * 250);
      const maxRivalBid = Math.round((marketValue * (0.62 + Math.random() * 0.18)) / 250) * 250;
      const shortName = dryPort.name.split('·')[0].trim();
      lots.push({
        id: 'auc_' + Date.now() + '_' + (auctionSeq++),
        kind: 'drydock',
        icon: '⚓',
        title: `Cale Sèche Privée · ${shortName}`,
        portId: dryPort.id,
        portName: shortName,
        perkSummary: `Réparations -85 % à ${shortName} · +${getDockPassiveIncome(dryPort.id, true)} €/cycle atelier`,
        marketValue,
        startPrice,
        currentBid: startPrice,
        minStep,
        highestBidder: null,
        rivalName: AUCTION_RIVALS[Math.floor(Math.random() * AUCTION_RIVALS.length)],
        maxRivalBid,
        timeLeftSec: 70,
        status: 'open',
      });
    }

    // 3) Lots #3 & #4: Seized Second-Hand Vessels at Huge Auction Discounts (-40% to -52%)!
    const regularShips = SHIP_CLASSES.filter((sc) => !sc.isSpecial);
    const baseLiveries = SHIP_LIVERIES.filter((l) => !l.licenseId);
    const eligibleNear = regularShips.filter((sc) => sc.price <= Math.max(18000, wealth * 2.4));
    const eligibleHigher = regularShips.filter((sc) => sc.price >= Math.max(12000, wealth * 0.8) && sc.price <= Math.max(120000, wealth * 6.0));
    const shipPicks = [
      eligibleNear[Math.floor(Math.random() * Math.max(1, eligibleNear.length))] || regularShips[0],
      eligibleHigher[Math.floor(Math.random() * Math.max(1, eligibleHigher.length))] || regularShips[Math.min(4, regularShips.length - 1)],
    ];
    for (let i = 0; i < shipPicks.length && lots.length < count; i++) {
      const sc = shipPicks[i];
      const port = PORTS[Math.floor(Math.random() * PORTS.length)];
      const shortName = port.name.split('·')[0].trim();
      const liv = baseLiveries[Math.floor(Math.random() * baseLiveries.length)];
      const shipName = SEIZED_SHIP_NAMES[(auctionSeq + i * 3) % SEIZED_SHIP_NAMES.length];
      const condHull = 76 + Math.floor(Math.random() * 16);
      const condEng = 74 + Math.floor(Math.random() * 16);
      const condThr = 78 + Math.floor(Math.random() * 15);
      const marketValue = sc.price;
      const startPrice = Math.max(1200, Math.round((marketValue * (0.46 + Math.random() * 0.08)) / 100) * 100);
      const minStep = Math.max(150, Math.round((marketValue * 0.05) / 100) * 100);
      const maxRivalBid = Math.round((marketValue * (0.66 + Math.random() * 0.14)) / 100) * 100;
      lots.push({
        id: 'auc_' + Date.now() + '_' + (auctionSeq++),
        kind: 'ship',
        icon: '🚢',
        title: `Navire Saisi · ${sc.name}`,
        shipClassId: sc.id,
        shipClassName: sc.name,
        shipName,
        liveryId: liv.id,
        condHull,
        condEng,
        condThr,
        portId: port.id,
        portName: shortName,
        perkSummary: `"${shipName}" · ${sc.capacityLabel} · État ${condHull}% Coque / ${condEng}% Mot. · Livré à ${shortName}`,
        marketValue,
        startPrice,
        currentBid: startPrice,
        minStep,
        highestBidder: null,
        rivalName: AUCTION_RIVALS[Math.floor(Math.random() * AUCTION_RIVALS.length)],
        maxRivalBid,
        timeLeftSec: 85 + i * 20,
        status: 'open',
      });
    }

    return lots;
  }

  function createFreshCompany() {
    const initialEvent = MARKET_EVENTS[0];
    return {
      companyName: 'MA COMPAGNIE MARITIME',
      homePortId: 'marseille',
      cash: 4500,
      goldCoins: 150,
      vipPassUntil: 0,
      vipDailyClaimDay: '',
      unlockedSpecialShips: [],
      unlockedLicenses: [],
      purchasedPacks: [],
      hqUpgrades: {},
      activeBoosters: { turbo2xUntil: 0, fret2xUntil: 0 },
      acquiredRivals: [],
      rivalDividendTimer: 0,
      purchaseHistory: [],
      loanDebt: 0,
      reputation: 1,
      totalEarnings: 0,
      totalFuelSpent: 0,
      totalPilotSpent: 0,
      totalPayrollSpent: 0,
      totalUpkeepSpent: 0,
      upkeepTimer: 0,
      dockIncomeTimer: 0,
      manualDockings: 0,
      sRankCount: 0,
      stormTrips: 0,
      medShuttleDone: false,
      claimedGoals: [],
      completedContracts: 0,
      stage: 6,
      timeScale: 1,
      mapLayer: 'satellite', // 'satellite' (Real Earth) | 'nautical' (Dark Pro Radar)
      selectedShipUid: null,
      fleet: [],
      staff: [],
      candidates: generateStaffCandidates(7),
      inventory: { hull_kit: 1, engine_kit: 1, thruster_kit: 0, master_crate: 0 },
      ownedTerminals: [],
      ownedDrydocks: [],
      auctions: generateAuctionLots(4),
      payrollTimer: 0,
      staffLog: [],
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
      if (!Array.isArray(parsed.staff)) parsed.staff = [];
      if (!Array.isArray(parsed.candidates) || parsed.candidates.length === 0) parsed.candidates = generateStaffCandidates(7);
      if (!parsed.inventory || typeof parsed.inventory !== 'object') {
        parsed.inventory = { hull_kit: 1, engine_kit: 1, thruster_kit: 0, master_crate: 0 };
      }
      if (!Array.isArray(parsed.ownedTerminals)) parsed.ownedTerminals = [];
      if (!Array.isArray(parsed.ownedDrydocks)) parsed.ownedDrydocks = [];
      if (typeof parsed.dockIncomeTimer !== 'number') parsed.dockIncomeTimer = 0;
      if (!Array.isArray(parsed.auctions) || parsed.auctions.length === 0 || !parsed.auctions[0].kind) {
        parsed.auctions = generateAuctionLots(parsed, 4);
      }
      for (const s of parsed.fleet) {
        if (typeof s.hull !== 'number') s.hull = 100;
        if (typeof s.engineHealth !== 'number') s.engineHealth = 100;
        if (typeof s.thrusterHealth !== 'number') s.thrusterHealth = 100;
      }
      // Backwards-compatible v27 Boutique VIP & Sandbox fields!
      if (typeof parsed.goldCoins !== 'number') parsed.goldCoins = 150;
      if (typeof parsed.vipPassUntil !== 'number') parsed.vipPassUntil = 0;
      if (typeof parsed.vipDailyClaimDay !== 'string') parsed.vipDailyClaimDay = '';
      if (!Array.isArray(parsed.unlockedSpecialShips)) parsed.unlockedSpecialShips = [];
      if (!Array.isArray(parsed.unlockedLicenses)) parsed.unlockedLicenses = [];
      if (!Array.isArray(parsed.purchasedPacks)) parsed.purchasedPacks = [];
      if (!parsed.hqUpgrades || typeof parsed.hqUpgrades !== 'object') parsed.hqUpgrades = {};
      if (!parsed.activeBoosters || typeof parsed.activeBoosters !== 'object') {
        parsed.activeBoosters = { turbo2xUntil: 0, fret2xUntil: 0 };
      }
      if (!Array.isArray(parsed.acquiredRivals)) parsed.acquiredRivals = [];
      if (typeof parsed.rivalDividendTimer !== 'number') parsed.rivalDividendTimer = 0;
      if (!Array.isArray(parsed.purchaseHistory)) parsed.purchaseHistory = [];

      if (typeof parsed.payrollTimer !== 'number') parsed.payrollTimer = 0;
      if (!Array.isArray(parsed.staffLog)) parsed.staffLog = [];
      if (!parsed.homePortId) parsed.homePortId = 'marseille';
      if (!parsed.mapLayer) parsed.mapLayer = 'satellite';
      if (typeof parsed.loanDebt !== 'number') parsed.loanDebt = 0;
      if (typeof parsed.totalFuelSpent !== 'number') parsed.totalFuelSpent = 0;
      if (typeof parsed.totalPilotSpent !== 'number') parsed.totalPilotSpent = 0;
      if (typeof parsed.totalPayrollSpent !== 'number') parsed.totalPayrollSpent = 0;
      if (typeof parsed.totalUpkeepSpent !== 'number') parsed.totalUpkeepSpent = 0;
      if (typeof parsed.upkeepTimer !== 'number') parsed.upkeepTimer = 0;
      if (typeof parsed.sRankCount !== 'number') parsed.sRankCount = 0;
      if (typeof parsed.stormTrips !== 'number') parsed.stormTrips = 0;
      if (!Array.isArray(parsed.claimedGoals)) parsed.claimedGoals = [];
      if (!parsed.marketEvent) parsed.marketEvent = MARKET_EVENTS[0];
      return parsed;
    } catch {
      return createFreshCompany();
    }
  }

  function saveCompany(company) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(company)); } catch {}
  }

  function shipValue(ship) {
    const sc = getShipClass(ship.classId);
    let val = sc.price;
    const up = ship.upgrades || {};
    for (const k of Object.keys(UPGRADES)) if (up[k]) val += getUpgradeCost(sc, k);
    return Math.round(val);
  }

  function companyValuation(company) {
    const fleetVal = (company.fleet || []).reduce((sum, s) => sum + Math.round(shipValue(s) * 0.85), 0);
    const termVal = (company.ownedTerminals || []).reduce((sum, pid) => sum + Math.round(getTerminalPrice(pid) * 0.75), 0);
    const dryVal = (company.ownedDrydocks || []).reduce((sum, pid) => sum + Math.round(getTerminalPrice(pid) * 0.60), 0);
    const hqVal = Object.keys(company.hqUpgrades || {}).reduce((sum, k) => {
      const h = HQ_UPGRADES.find((x) => x.id === k);
      return sum + (h && company.hqUpgrades[k] ? Math.round(h.cashPrice * 0.75) : 0);
    }, 0);
    const rivalVal = (company.acquiredRivals || []).length * 380000;
    return Math.max(0, Math.round((company.cash || 0) + fleetVal + termVal + dryVal + hqVal + rivalVal - (company.loanDebt || 0)));
  }

  const PORT_PHOTO_MAP = {
    marseille: 'marseille',
    alger: 'alger',
    lehavre: 'lehavre',
    santos: 'santos',
    dubai: 'dubai',
    newyork: 'newyork',
    tokyo: 'tokyo',
    sydney: 'sydney',
    rotterdam: 'rotterdam',
    singapore: 'singapore',
    barcelona: 'barcelona',
    capetown: 'capetown',
    hamburg: 'hamburg',
    brest: 'hamburg',
    hongkong: 'hongkong',
    shanghai: 'hongkong',
    mumbai: 'hongkong',
    genoa: 'med',
    piraeus: 'med',
    tangier: 'med',
    gibraltar: 'med',
    dakar: 'africa',
    abidjan: 'africa',
    suez: 'africa',
    jeddah: 'africa',
    miami: 'americas',
    losangeles: 'americas',
    panama: 'americas',
  };

  function getPortPhotoKey(portId) {
    return PORT_PHOTO_MAP[portId] || 'marseille';
  }
  function getPortCardUrl(portId) {
    return `./assets/ports/${getPortPhotoKey(portId)}_card.webp`;
  }

  // Dedicated High-Speed Rescue Boat spec for the Storm Rescue Challenge ("Défi Tempête · Passe Rocheuse")
  const STORM_RESCUE_SPEC = {
    id: 'snsm_rescue',
    name: 'Vedette SNSM Tous Temps',
    defaultShipName: 'SNSM 084',
    role: 'Sauvetage Haute Mer · Bi-Hors-Bord V8',
    length: 13.5,
    beam: 4.5,
    realLengthM: 14,
    realBeamM: 4.6,
    maxKnots: 48.5,
    maxRevKnots: 14.0,
    twinScrew: true,
    hasBowThruster: false,
    hasSternThruster: false,
    bowThrustPower: 0,
    sternThrustPower: 0,
    mass: 1.0,
    inertia: 0.92,
    accel: 8.8,
    rudderTurn: 1.55,
    windage: 0.65,
    hornFreq: 310,
    engineFreq: 118,
    camDist: 14.5,
    camHeight: 5.0,
  };

  return {
    STAGES,
    CARGO_TYPES,
    COMPANY_LICENSES,
    SHIP_LIVERIES,
    SHIP_FLAGS,
    PORTS,
    SHIP_CLASSES,
    STORM_RESCUE_SPEC,
    STORE_CONFIG,
    GOLD_PACKS,
    CASH_INJECTIONS,
    VIP_BUNDLES,
    BOOSTERS,
    MYSTERY_CRATES,
    HQ_UPGRADES,
    UPGRADES,
    MARKET_EVENTS,
    STAFF_TIERS,
    BANK_LOANS,
    CAREER_GOALS,
    REPAIR_ITEMS,
    getPort,
    rollPortWeather,
    getPortPhotoKey,
    getPortCardUrl,
    getShipClass,
    getLivery,
    getCompanyLicense,
    isVipActive,
    isBoosterActive,
    hasCompanyLicense,
    isSpecialShipUnlocked,
    getUpgradeCost,
    getRepairItem,
    getTerminalPrice,
    getDockPassiveIncome,
    generateAuctionLots,
    computeContractForShip,
    shipValue,
    getSeaRoute,
    routeDistanceNm,
    generateContractsForPort,
    generateStaffCandidates,
    createFreshCompany,
    loadCompany,
    saveCompany,
    companyValuation,
  };
})();
