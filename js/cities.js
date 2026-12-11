// 6 Iconic Indian City Maps: Hyderabad, Bengaluru, Chennai, Mumbai, Goa, Kolkata
// Each city defines its authentic geography (ocean coastlines, lakes, rivers, bridges, roads,
// transit lines, runways, biome palette, 2D landmarks, and local street flavor).

export const CITIES = {
  hyderabad: {
    id: 'hyderabad',
    name: 'Hyderabad',
    region: 'Greater Hyderabad',
    tagline: 'Charminar · Hussain Sagar · HITEC City · Golconda',
    stormName: 'Deccan Heatwave',
    transitName: 'Hyderabad Metro',
    transitColor: '#0284c7',
    vehicleSprite: 'auto',
    vehicleName: 'Auto-Rickshaw',
    treeSprite: 'gulmohar',
    groundColor: '#8aa85a',
    defaultDropPoi: 'charminar',
    quickPois: ['charminar', 'hussainsagar', 'hitec', 'golconda', 'begumpet', 'uppal'],
    stalls: ['stall_chai', 'stall_biryani', 'stall_pearls', 'stall_nimrah'],
    oceans: [],
    lakes: [
      {
        name: 'Hussain Sagar',
        poly: [[3640, 2980], [3920, 2860], [4200, 2940], [4350, 3260], [4320, 3680], [4120, 3960], [3860, 4040], [3600, 3860], [3480, 3520], [3500, 3200]]
      },
      {
        name: 'Durgam Cheruvu',
        poly: [[2130, 3130], [2420, 3050], [2620, 3210], [2590, 3480], [2340, 3580], [2110, 3460], [2060, 3270]]
      }
    ],
    islands: [{ x: 3920, y: 3420, r: 162 }],
    rivers: [
      { width: 195, pts: [[0, 5260], [920, 5200], [1860, 5300], [2780, 5140], [3560, 4960], [4280, 4880], [5040, 4980], [5880, 5120], [6780, 5020], [7680, 5140]] }
    ],
    bridges: [
      { x1: 3920, y1: 3420, x2: 4380, y2: 3420, width: 82, wood: true },
      { x1: 2020, y1: 3320, x2: 2740, y2: 3320, width: 105, cable: true },
      { x1: 2480, y1: 4990, x2: 2480, y2: 5340, width: 96 },
      { x1: 3460, y1: 4820, x2: 3460, y2: 5160, width: 96 },
      { x1: 4180, y1: 4720, x2: 4180, y2: 5060, width: 112 },
      { x1: 5380, y1: 4860, x2: 5380, y2: 5220, width: 100 }
    ],
    roads: [
      { w: 112, isORR: true, pts: [[820, 2600], [1320, 1340], [2680, 780], [4520, 760], [6260, 1460], [6920, 2980], [6960, 4840], [6480, 6280], [4820, 7020], [2740, 7040], [1160, 6160], [720, 4560], [820, 2600]] },
      { w: 88, pts: [[4380, 3960], [4420, 3360], [4520, 2860], [4960, 2380], [5480, 1460]] },
      { w: 72, pts: [[3640, 2920], [3440, 3260], [3460, 3740], [3860, 4120], [4380, 3960]] },
      { w: 90, pts: [[4380, 3960], [4220, 4560], [4180, 5060], [4160, 5560], [3920, 6360], [2740, 6820]] },
      { w: 86, pts: [[1180, 3480], [1920, 2740], [2120, 3320], [2740, 3320], [2740, 3820], [3340, 4040], [3860, 4120], [4420, 3920], [5380, 3860], [6180, 3860], [6920, 3860]] },
      { w: 82, pts: [[1120, 4460], [1180, 3480], [1920, 2740], [2180, 1620], [3260, 2320], [3780, 2340], [4960, 2380]] },
      { w: 76, pts: [[2180, 1620], [3260, 3060], [3640, 2920], [3780, 2340]] },
      { w: 76, pts: [[1120, 4460], [2480, 4920], [3340, 4040]] },
      { w: 76, pts: [[2480, 4920], [3460, 5420], [4160, 5560], [5380, 5660], [6420, 5860]] },
      { w: 80, pts: [[6180, 3860], [6340, 4920], [6420, 5860]] }
    ],
    transitLine: [[1820, 2740], [2620, 2920], [3260, 3060], [4120, 2720], [4960, 2380], [5620, 3120], [6180, 3860]],
    railways: [[[4120, 1280], [4960, 2240], [6640, 1980]]],
    runways: [
      { x: 3780, y: 2140, w: 640, h: 92, angle: -0.06 },
      { x: 2740, y: 6960, w: 760, h: 102, angle: 0.04 }
    ],
    plazas: [
      { x: 4160, y: 5560, w: 540, h: 500, col: '#e2c598', border: '#a38255' },
      { x: 1920, y: 2740, w: 500, h: 460, col: '#cbd5e1', border: '#64748b' },
      { x: 4960, y: 2380, w: 460, h: 380, col: '#dfd0b8', border: '#8c7a60' }
    ],
    biomes: [
      { x: 4160, y: 5560, r: 920, col: 'rgba(218, 178, 122, 0.42)' },
      { x: 1920, y: 2740, r: 960, col: 'rgba(130, 155, 175, 0.28)' },
      { x: 2740, y: 4240, r: 1020, col: 'rgba(182, 148, 108, 0.28)' }
    ],
    pois: [
      { id: 'hussainsagar', name: 'Hussain Sagar', sub: 'Buddha Island · Tank Bund', x: 3920, y: 3420, radius: 560, landmark: 'buddha', tier: 'gold' },
      { id: 'charminar', name: 'Charminar', sub: 'Laad Bazaar · Nimrah Café', x: 4160, y: 5560, radius: 540, landmark: 'charminar', tier: 'gold', stalls: 6 },
      { id: 'hitec', name: 'HITEC City', sub: 'Cyber Towers · IKEA', x: 1920, y: 2740, radius: 520, landmark: 'cybertowers', tier: 'gold', extra: { sprite: 'ikea', dx: 250, dy: -160, r: 74 } },
      { id: 'durgam', name: 'Durgam Cheruvu', sub: 'Cable-Stayed Bridge', x: 2380, y: 3320, radius: 420, landmark: 'durgambridge', tier: 'high', offsetY: -82, extra: { sprite: 'durgambridge', dx: 170, dy: -82, r: 44 } },
      { id: 'golconda', name: 'Golconda Fort', sub: 'Bala Hissar Citadel', x: 2480, y: 4920, radius: 540, landmark: 'golconda', tier: 'gold' },
      { id: 'jubilee', name: 'Jubilee Hills', sub: 'Deccan Boulders · Villas', x: 2740, y: 3820, radius: 460, landmark: 'villa', tier: 'mid' },
      { id: 'banjara', name: 'Banjara Hills', sub: 'Road No. 12 · KBR Edge', x: 3340, y: 4040, radius: 450, landmark: 'villa', tier: 'mid' },
      { id: 'ameerpet', name: 'Ameerpet', sub: 'Metro Interchange Hub', x: 3260, y: 3060, radius: 420, landmark: 'metrostation', tier: 'mid', stalls: 3 },
      { id: 'secunderabad', name: 'Secunderabad', sub: 'Clock Tower · Paradise', x: 4960, y: 2380, radius: 540, landmark: 'clocktower', tier: 'high', stalls: 3, extra: { sprite: 'paradise', dx: -220, dy: 165, r: 64 } },
      { id: 'begumpet', name: 'Begumpet Airport', sub: 'Old Runway & Hangars', x: 3780, y: 2340, radius: 520, landmark: 'airport', tier: 'high' },
      { id: 'kphb', name: 'Kukatpally (KPHB)', sub: 'North Metro Corridor', x: 2180, y: 1620, radius: 460, landmark: 'kphb', tier: 'mid', stalls: 3 },
      { id: 'gachibowli', name: 'Gachibowli', sub: 'Stadium & ORR West', x: 1180, y: 3480, radius: 480, landmark: 'gachibowli', tier: 'high' },
      { id: 'findist', name: 'Financial District', sub: 'T-Hub · Nanakramguda', x: 1120, y: 4460, radius: 460, landmark: 'thub', tier: 'high' },
      { id: 'salarjung', name: 'Salar Jung Museum', sub: 'Musi Riverfront · Nayapul', x: 4280, y: 4960, radius: 400, landmark: 'salarjung', tier: 'mid', stalls: 3 },
      { id: 'falaknuma', name: 'Falaknuma Palace', sub: 'South Hilltop Palace', x: 3920, y: 6360, radius: 460, landmark: 'falaknuma', tier: 'gold' },
      { id: 'rgia', name: 'Shamshabad (RGIA)', sub: 'South Airport Runway', x: 2740, y: 6820, radius: 520, landmark: 'rgia', tier: 'high' },
      { id: 'uppal', name: 'Uppal Stadium', sub: 'Rajiv Gandhi Cricket Arena', x: 6180, y: 3860, radius: 520, landmark: 'uppal', tier: 'gold' },
      { id: 'ramoji', name: 'Ramoji Film City', sub: 'Grand Studio Gate · SE ORR', x: 6420, y: 5860, radius: 500, landmark: 'ramoji', tier: 'high' }
    ]
  },

  bangalore: {
    id: 'bangalore',
    name: 'Bengaluru',
    region: 'Garden City · Silicon Valley',
    tagline: 'Vidhana Soudha · Cubbon Park · Indiranagar · Whitefield',
    stormName: 'Silk Board Storm',
    transitName: 'Namma Metro',
    transitColor: '#7e22ce',
    vehicleSprite: 'auto',
    vehicleName: 'Namma Auto',
    treeSprite: 'gulmohar',
    groundColor: '#6d9b58', // Lush Garden City green!
    defaultDropPoi: 'vidhana',
    quickPois: ['vidhana', 'chinnaswamy', 'indiranagar', 'lalbagh', 'whitefield', 'ecity'],
    stalls: ['stall_kaapi', 'stall_dosa', 'stall_chai', 'stall_mtr'],
    oceans: [],
    lakes: [
      { name: 'Ulsoor Lake', poly: [[4540, 2940], [4920, 2860], [5160, 3120], [5040, 3440], [4620, 3460], [4460, 3200]] },
      { name: 'Bellandur Lake', poly: [[5180, 5020], [5860, 4920], [6160, 5260], [5920, 5580], [5260, 5540], [5020, 5280]] },
      { name: 'Hebbal Lake', poly: [[3520, 1280], [4040, 1220], [4220, 1520], [3980, 1740], [3540, 1660]] }
    ],
    islands: [{ x: 4820, y: 3180, r: 95 }],
    rivers: [],
    bridges: [
      { x1: 4820, y1: 3180, x2: 5140, y2: 3180, width: 74, wood: true }
    ],
    roads: [
      { w: 112, isORR: true, pts: [[1240, 2240], [2480, 1140], [4580, 1080], [6340, 1980], [6780, 3860], [6320, 5780], [4620, 6720], [2280, 6420], [1120, 4640], [1240, 2240]] },
      { w: 92, pts: [[1820, 3680], [3540, 3620], [4180, 3620], [5320, 3560], [6560, 3520]] }, // MG Road -> Indiranagar -> Whitefield
      { w: 88, pts: [[3860, 1680], [3720, 2840], [3640, 3620], [3620, 4880], [4560, 5660], [5240, 6680]] }, // Hebbal -> Vidhana -> Lalbagh -> Silk Board -> E-City
      { w: 80, pts: [[4560, 5660], [4860, 4560], [5320, 3560]] }, // Koramangala -> Indiranagar
      { w: 76, pts: [[2360, 2760], [3640, 3620], [2680, 4920]] }
    ],
    transitLine: [[1480, 3760], [2640, 3680], [3640, 3620], [4620, 3580], [5420, 3540], [6520, 3480]],
    railways: [[[1280, 1840], [2780, 3460], [4120, 2480], [6480, 2120]]],
    runways: [{ x: 5640, y: 4240, w: 680, h: 92, angle: 0.05 }], // HAL Old Airport Runway
    plazas: [
      { x: 3640, y: 3620, w: 640, h: 520, col: '#5a8f49', border: '#3f6e32' }, // Cubbon Park green oasis
      { x: 3620, y: 4880, w: 560, h: 460, col: '#558b45', border: '#38662c' }, // Lalbagh botanical gardens
      { x: 6520, y: 3480, w: 480, h: 420, col: '#cbd5e1', border: '#64748b' }  // ITPL Whitefield
    ],
    biomes: [
      { x: 3640, y: 4100, r: 1200, col: 'rgba(34, 139, 34, 0.25)' },
      { x: 6420, y: 3560, r: 900, col: 'rgba(130, 155, 175, 0.3)' },
      { x: 5240, y: 6520, r: 850, col: 'rgba(130, 155, 175, 0.28)' }
    ],
    pois: [
      { id: 'vidhana', name: 'Vidhana Soudha', sub: 'Cubbon Park · Granite Dome', x: 3420, y: 3580, radius: 540, landmark: 'vidhanasoudha', tier: 'gold', stalls: 4 },
      { id: 'chinnaswamy', name: 'Chinnaswamy', sub: 'MG Road Cricket Arena', x: 4040, y: 3620, radius: 480, landmark: 'uppal', tier: 'gold' },
      { id: 'lalbagh', name: 'Lalbagh Glass House', sub: 'Botanical Gardens · South', x: 3620, y: 4880, radius: 520, landmark: 'lalbagh', tier: 'gold', stalls: 3 },
      { id: 'indiranagar', name: 'Indiranagar', sub: '100ft Road · Café Strip', x: 5320, y: 3560, radius: 480, landmark: 'metrostation', tier: 'high', stalls: 5 },
      { id: 'koramangala', name: 'Koramangala', sub: 'Startup Hub · 80ft Road', x: 4720, y: 4680, radius: 480, landmark: 'villa', tier: 'high', stalls: 4 },
      { id: 'whitefield', name: 'Whitefield ITPL', sub: 'Tech Park · East Metro', x: 6520, y: 3480, radius: 520, landmark: 'cybertowers', tier: 'gold' },
      { id: 'ecity', name: 'Electronic City', sub: 'Hosur Flyover · South Tech', x: 5240, y: 6520, radius: 520, landmark: 'thub', tier: 'gold' },
      { id: 'silkboard', name: 'Silk Board', sub: 'ORR Flyover Choke Point', x: 4560, y: 5660, radius: 460, landmark: 'durgambridge', tier: 'high', stalls: 3 },
      { id: 'hal', name: 'HAL Runway', sub: 'Old Airport Tarmac', x: 5640, y: 4240, radius: 500, landmark: 'airport', tier: 'high' },
      { id: 'majestic', name: 'Majestic Hub', sub: 'Kempegowda Rail & Metro', x: 2680, y: 3580, radius: 460, landmark: 'centralstation', tier: 'mid', stalls: 4 },
      { id: 'malleshwaram', name: 'Malleshwaram', sub: 'CTR Dosa · Heritage Lanes', x: 2360, y: 2480, radius: 450, landmark: 'kphb', tier: 'mid', stalls: 4 },
      { id: 'hebbal', name: 'Hebbal Flyover', sub: 'North Lake Gateway', x: 3820, y: 1860, radius: 460, landmark: 'clocktower', tier: 'mid' }
    ]
  },

  chennai: {
    id: 'chennai',
    name: 'Chennai',
    region: 'Gateway of South · Marina Coast',
    tagline: 'Marina Lighthouse · Mylapore · Central · Chepauk · OMR',
    stormName: 'Bay of Bengal Cyclone',
    transitName: 'Chennai Metro',
    transitColor: '#0ea5e9',
    vehicleSprite: 'auto',
    vehicleName: 'Chennai Auto',
    treeSprite: 'palm',
    groundColor: '#9db064',
    defaultDropPoi: 'marina',
    quickPois: ['marina', 'central', 'chepauk', 'mylapore', 'tidel', 'airport_maa'],
    stalls: ['stall_coffee_tn', 'stall_idli', 'stall_silks', 'stall_chai'],
    // Bay of Bengal ocean along entire eastern coast!
    oceans: [
      { poly: [[6240, 0], [7680, 0], [7680, 7680], [5680, 7680], [5960, 5600], [6120, 3800], [6340, 1800]], beachWidth: 190 }
    ],
    lakes: [
      { name: 'Chembarambakkam', poly: [[880, 3920], [1560, 3820], [1740, 4340], [1360, 4660], [820, 4420]] }
    ],
    islands: [],
    rivers: [
      // Cooum River flowing east into Bay of Bengal
      { width: 145, pts: [[0, 3120], [1840, 3080], [3620, 3040], [5160, 2940], [6380, 2980]] },
      // Adyar River flowing east into Bay of Bengal
      { width: 155, pts: [[1480, 4620], [3120, 4920], [4560, 5040], [6140, 5120]] }
    ],
    bridges: [
      { x1: 3560, y1: 2880, x2: 3560, y2: 3200, width: 96 },
      { x1: 5480, y1: 2780, x2: 5480, y2: 3120, width: 108 },
      { x1: 3920, y1: 4840, x2: 3920, y2: 5180, width: 96 },
      { x1: 5360, y1: 4920, x2: 5360, y2: 5260, width: 106 }
    ],
    roads: [
      { w: 96, isORR: true, pts: [[5840, 820], [5620, 2560], [5560, 3860], [5480, 5120], [5260, 6780]] }, // Kamarajar / Marina / OMR Coastal Spine
      { w: 92, pts: [[5620, 2560], [4280, 2520], [2680, 2420], [1120, 2540]] }, // Mount Road / Anna Salai West
      { w: 88, pts: [[5560, 3860], [4120, 3920], [2540, 4460], [1640, 5480]] }, // Guindy -> Airport
      { w: 82, pts: [[2680, 2420], [2860, 3780], [3420, 5120], [4420, 6240], [5260, 6780]] } // Inner Ring Road -> Velachery -> OMR
    ],
    transitLine: [[5460, 2440], [4480, 3260], [3620, 4120], [2760, 4880], [2180, 5580]],
    railways: [[[2200, 620], [4620, 1780], [5420, 2440], [3580, 4420], [1820, 6420]]],
    runways: [{ x: 2120, y: 5620, w: 720, h: 98, angle: -0.22 }], // Chennai Airport (MAA)
    plazas: [
      { x: 5680, y: 3780, w: 460, h: 640, col: '#f2d399', border: '#c49a52' }, // Golden Marina Sands
      { x: 5240, y: 2440, w: 500, h: 400, col: '#e2c598', border: '#9c7853' }
    ],
    biomes: [
      { x: 5760, y: 4000, r: 950, col: 'rgba(244, 211, 140, 0.35)' },
      { x: 3560, y: 4720, r: 750, col: 'rgba(34, 139, 34, 0.28)' } // Guindy National Park
    ],
    pois: [
      { id: 'marina', name: 'Marina Beach', sub: 'Red-White Lighthouse · Sands', x: 5680, y: 3780, radius: 520, landmark: 'lighthouse', tier: 'gold', stalls: 5 },
      { id: 'central', name: 'Chennai Central', sub: 'Red-Brick Heritage Station', x: 5240, y: 2440, radius: 520, landmark: 'centralstation', tier: 'gold', stalls: 4 },
      { id: 'chepauk', name: 'Chepauk Stadium', sub: 'MA Chidambaram Cricket Arena', x: 5520, y: 3180, radius: 460, landmark: 'uppal', tier: 'gold' },
      { id: 'mylapore', name: 'Mylapore Temple', sub: 'Kapaleeshwarar Gopuram', x: 5340, y: 4380, radius: 480, landmark: 'gopuram', tier: 'gold', stalls: 5 },
      { id: 'fortstgeorge', name: 'Fort St. George', sub: 'Coastal Bastion · North Marina', x: 5740, y: 2560, radius: 440, landmark: 'golconda', tier: 'high' },
      { id: 'tnagar', name: 'T. Nagar Bazaar', sub: 'Ranganathan Silks · CQB', x: 4220, y: 3860, radius: 480, landmark: 'kphb', tier: 'high', stalls: 6 },
      { id: 'tidel', name: 'Tidel Park (OMR)', sub: 'IT Corridor · Tech Plaza', x: 5080, y: 5760, radius: 500, landmark: 'cybertowers', tier: 'gold' },
      { id: 'besant', name: 'Besant Nagar', sub: 'Elliot Beach · Sea Breeze', x: 5520, y: 5420, radius: 440, landmark: 'beachshack', tier: 'mid', stalls: 3 },
      { id: 'guindy', name: 'Guindy Park', sub: 'Urban Forest · Kathipara', x: 3560, y: 4720, radius: 480, landmark: 'metrostation', tier: 'mid' },
      { id: 'annanagar', name: 'Anna Nagar', sub: 'Tower Park · West Grid', x: 3240, y: 2380, radius: 460, landmark: 'clocktower', tier: 'mid', stalls: 3 },
      { id: 'velachery', name: 'Velachery', sub: 'South Hub · Mall Strip', x: 4160, y: 5860, radius: 460, landmark: 'thub', tier: 'mid', stalls: 3 },
      { id: 'airport_maa', name: 'Chennai Airport', sub: 'Meenambakkam Runway', x: 2120, y: 5620, radius: 520, landmark: 'airport', tier: 'high' }
    ]
  },

  mumbai: {
    id: 'mumbai',
    name: 'Mumbai',
    region: 'Maximum City · Island Peninsula',
    tagline: 'Gateway of India · Sea Link · Marine Drive · CSMT · Juhu',
    stormName: 'Arabian Sea Monsoon',
    transitName: 'Mumbai Local',
    transitColor: '#ea580c',
    vehicleSprite: 'taxi_mumbai',
    vehicleName: 'Kaali-Peeli Taxi',
    treeSprite: 'palm',
    groundColor: '#8d9d62',
    defaultDropPoi: 'gateway',
    quickPois: ['gateway', 'sealink', 'csmt', 'bkc', 'juhu', 'powai'],
    stalls: ['stall_vadapav', 'stall_chai', 'stall_pavbhaji', 'stall_bhel'],
    // Arabian Sea on the West & South + Thane Creek on the Far East!
    oceans: [
      { poly: [[0, 0], [2180, 0], [1920, 1840], [2120, 3260], [1860, 4420], [2280, 5680], [2680, 6860], [3420, 7680], [0, 7680]], beachWidth: 155 },
      { poly: [[6420, 0], [7680, 0], [7680, 7680], [5480, 7680], [5880, 5620], [6280, 3580]], beachWidth: 130 }
    ],
    lakes: [
      { name: 'Powai Lake', poly: [[4320, 1520], [4960, 1460], [5160, 1860], [4780, 2120], [4280, 1920]] }
    ],
    islands: [],
    rivers: [
      { width: 135, pts: [[2120, 3680], [3260, 3720], [4520, 3880], [6080, 3960]] } // Mithi River / Mahim Creek
    ],
    bridges: [
      // Iconic Bandra-Worli Sea Link sweeping over the Arabian Sea!
      { x1: 2140, y1: 3520, x2: 1920, y2: 4780, width: 108, cable: true },
      { x1: 3680, y1: 3560, x2: 3680, y2: 3920, width: 104 },
      { x1: 4860, y1: 3720, x2: 4860, y2: 4080, width: 96 }
    ],
    roads: [
      { w: 96, isORR: true, pts: [[2420, 960], [2540, 2480], [2340, 3480], [2480, 4820], [2840, 5940], [3620, 6680]] }, // Western Express -> Worli -> Marine Drive -> Colaba
      { w: 92, pts: [[5240, 980], [4920, 2560], [4560, 3860], [4420, 5420], [4080, 6580]] }, // Eastern Express -> CSMT -> Gateway
      { w: 80, pts: [[2540, 2480], [3720, 2680], [4920, 2560]] }, // Santacruz -> BKC -> Powai
      { w: 80, pts: [[2840, 5940], [3860, 5920], [4420, 5420]] }
    ],
    transitLine: [[2620, 820], [2960, 2320], [3380, 3680], [3680, 5120], [3860, 6080]], // Mumbai Western Local
    railways: [[[5120, 840], [4720, 2720], [4340, 4560], [4020, 6020]]],
    runways: [{ x: 3560, y: 2480, w: 720, h: 96, angle: 0.14 }], // Mumbai Airport
    plazas: [
      { x: 4040, y: 6620, w: 540, h: 460, col: '#e2c598', border: '#9c7853' }, // Gateway Promenade
      { x: 3860, y: 5980, w: 480, h: 380, col: '#dfd0b8', border: '#8c7a60' }, // CSMT
      { x: 3920, y: 3440, w: 500, h: 420, col: '#cbd5e1', border: '#64748b' }  // BKC
    ],
    biomes: [
      { x: 3720, y: 6120, r: 920, col: 'rgba(218, 178, 122, 0.38)' },
      { x: 3920, y: 3440, r: 860, col: 'rgba(130, 155, 175, 0.30)' }
    ],
    pois: [
      { id: 'gateway', name: 'Gateway of India', sub: 'Colaba Seafront · Taj Palace', x: 4040, y: 6620, radius: 520, landmark: 'gateway', tier: 'gold', stalls: 5, extra: { sprite: 'tajhotel', dx: -210, dy: -40, r: 74 } },
      { id: 'csmt', name: 'CSMT Terminus', sub: 'Gothic Heritage Station', x: 3860, y: 5980, radius: 480, landmark: 'centralstation', tier: 'gold', stalls: 4 },
      { id: 'marinedrive', name: 'Marine Drive', sub: "Queen's Necklace · Chowpatty", x: 2880, y: 6040, radius: 480, landmark: 'beachshack', tier: 'high', stalls: 5 },
      { id: 'sealink', name: 'Bandra-Worli Sea Link', sub: 'Arabian Sea Cable Bridge', x: 2040, y: 4160, radius: 460, landmark: 'durgambridge', tier: 'gold', offsetY: -60 },
      { id: 'wankhede', name: 'Wankhede Stadium', sub: 'Churchgate Cricket Arena', x: 3260, y: 6260, radius: 460, landmark: 'uppal', tier: 'gold' },
      { id: 'bkc', name: 'BKC Financial Hub', sub: 'Glass Towers · Business Core', x: 3920, y: 3440, radius: 500, landmark: 'cybertowers', tier: 'gold' },
      { id: 'bandra', name: 'Bandra Bandstand', sub: 'Sea Fort · Promenade', x: 2360, y: 3320, radius: 460, landmark: 'golconda', tier: 'high', stalls: 4 },
      { id: 'juhu', name: 'Juhu Beach', sub: 'Golden Sands · Street Chaat', x: 2320, y: 2120, radius: 480, landmark: 'beachshack', tier: 'high', stalls: 5 },
      { id: 'airport_bom', name: 'Santacruz Runway', sub: 'CSMIA Tarmac & Hangars', x: 3560, y: 2480, radius: 500, landmark: 'airport', tier: 'high' },
      { id: 'powai', name: 'Powai Lake', sub: 'Hiranandani Towers · Lakeside', x: 4760, y: 1860, radius: 480, landmark: 'thub', tier: 'high' },
      { id: 'dadar', name: 'Dadar Market', sub: 'Central Railway Junction', x: 3560, y: 4680, radius: 460, landmark: 'metrostation', tier: 'mid', stalls: 5 },
      { id: 'filmcity_bom', name: 'Goregaon Film City', sub: 'North Studio Hills', x: 3680, y: 1120, radius: 480, landmark: 'ramoji', tier: 'high' }
    ]
  },

  goa: {
    id: 'goa',
    name: 'Goa',
    region: 'Konkan Coast · Sun & Forts',
    tagline: 'Fort Aguada · Baga Shacks · Panjim · Old Goa · Palolem',
    stormName: 'Konkan Coastal Squall',
    transitName: 'Konkan Express',
    transitColor: '#059669',
    vehicleSprite: 'auto',
    vehicleName: 'Goa Pilot Auto',
    treeSprite: 'palm',
    groundColor: '#6fa856', // Lush tropical palm green!
    defaultDropPoi: 'aguada',
    quickPois: ['aguada', 'baga', 'chapora', 'panjim', 'oldgoa', 'palolem'],
    stalls: ['stall_shack', 'stall_fishcurry', 'stall_feni', 'stall_chai'],
    // Golden sandy Arabian Sea coastline along the entire West!
    oceans: [
      { poly: [[0, 0], [2280, 0], [2020, 1480], [2180, 2940], [2380, 4420], [2680, 5980], [3120, 7680], [0, 7680]], beachWidth: 230 }
    ],
    lakes: [
      { name: 'Mayem Lake', poly: [[4820, 1980], [5280, 1880], [5460, 2240], [5140, 2480], [4740, 2300]] }
    ],
    islands: [{ x: 3920, y: 3620, r: 145 }], // Divar Island in Mandovi River!
    rivers: [
      // Mandovi River
      { width: 200, pts: [[2120, 3580], [3260, 3620], [4620, 3540], [6120, 3380], [7680, 3260]] },
      // Zuari River
      { width: 210, pts: [[2420, 5120], [3860, 5240], [5480, 5360], [7680, 5480]] }
    ],
    bridges: [
      { x1: 3180, y1: 3420, x2: 3180, y2: 3800, width: 108, cable: true }, // Atal Setu!
      { x1: 4920, y1: 3340, x2: 4920, y2: 3720, width: 96 },
      { x1: 3820, y1: 5040, x2: 3820, y2: 5440, width: 108, cable: true }, // Zuari Bridge!
      { x1: 5420, y1: 5160, x2: 5420, y2: 5560, width: 92 }
    ],
    roads: [
      { w: 92, isORR: true, pts: [[2780, 860], [3180, 2260], [3180, 3620], [3680, 4680], [3820, 5240], [4380, 6460], [4920, 7220]] }, // NH-66 Coastal Spine
      { w: 78, pts: [[2360, 1320], [2380, 2320], [2480, 3120], [3180, 3620]] }, // Chapora -> Baga -> Calangute -> Aguada -> Panjim
      { w: 78, pts: [[3180, 3920], [4560, 4080], [5960, 4120]] }, // Panjim -> Old Goa -> Ponda
      { w: 76, pts: [[3820, 5480], [2980, 5480], [3580, 6560]] }  // Zuari -> Vasco/Dabolim -> Palolem
    ],
    transitLine: [[4560, 920], [4780, 2480], [5160, 4120], [5080, 5860], [5420, 7180]], // Konkan Railway inland
    railways: [[[4560, 920], [4780, 2480], [5160, 4120], [5080, 5860], [5420, 7180]]],
    runways: [{ x: 3120, y: 5460, w: 680, h: 94, angle: 0.08 }], // Dabolim Airport
    plazas: [
      { x: 3260, y: 3980, w: 480, h: 420, col: '#f3d5a5', border: '#c2783a' }, // Panjim Fontainhas
      { x: 4680, y: 4060, w: 480, h: 420, col: '#e7c697', border: '#9c6644' }  // Old Goa Basilica courtyard
    ],
    biomes: [
      { x: 2420, y: 2480, r: 900, col: 'rgba(250, 215, 135, 0.35)' },
      { x: 5860, y: 4320, r: 1200, col: 'rgba(22, 101, 52, 0.25)' } // Western Ghats jungle
    ],
    pois: [
      { id: 'aguada', name: 'Fort Aguada', sub: 'Sea Fort · Lighthouse Point', x: 2480, y: 3120, radius: 520, landmark: 'aguada', tier: 'gold', stalls: 4 },
      { id: 'baga', name: 'Baga Beach', sub: "Tito's Lane · Beach Shacks", x: 2380, y: 2140, radius: 500, landmark: 'beachshack', tier: 'gold', stalls: 6 },
      { id: 'calangute', name: 'Calangute Strip', sub: 'Golden Sands · Coastal Market', x: 2460, y: 2640, radius: 460, landmark: 'beachshack', tier: 'high', stalls: 4 },
      { id: 'chapora', name: 'Chapora Fort', sub: 'Cliff Fortress · North Overlook', x: 2360, y: 1280, radius: 500, landmark: 'golconda', tier: 'gold' },
      { id: 'panjim', name: 'Panjim Fontainhas', sub: 'Latin Quarter · Mandovi Waterfront', x: 3260, y: 3980, radius: 500, landmark: 'clocktower', tier: 'high', stalls: 5 },
      { id: 'oldgoa', name: 'Old Goa Basilica', sub: 'Bom Jesus · Heritage Plaza', x: 4680, y: 4060, radius: 500, landmark: 'basilica', tier: 'gold', stalls: 3 },
      { id: 'atalsetu', name: 'Atal Setu', sub: 'Mandovi Cable Bridge', x: 3180, y: 3580, radius: 420, landmark: 'durgambridge', tier: 'high', offsetY: -60 },
      { id: 'donapaula', name: 'Dona Paula Jetty', sub: 'Rocky Cape · Arabian View', x: 2560, y: 4480, radius: 440, landmark: 'lighthouse', tier: 'high' },
      { id: 'dabolim', name: 'Dabolim Runway', sub: 'Coastal Airfield & Hangars', x: 3120, y: 5460, radius: 500, landmark: 'airport', tier: 'high' },
      { id: 'margao', name: 'Margao Market', sub: 'South Goa Commercial Hub', x: 4520, y: 6180, radius: 480, landmark: 'kphb', tier: 'mid', stalls: 4 },
      { id: 'palolem', name: 'Palolem Cove', sub: 'South Palm Beach · Huts', x: 3320, y: 6820, radius: 500, landmark: 'beachshack', tier: 'gold', stalls: 4 },
      { id: 'dudhsagar', name: 'Ghats Outpost', sub: 'Spice Plantations · Jungle', x: 6180, y: 4380, radius: 480, landmark: 'villa', tier: 'mid' }
    ]
  },

  kolkata: {
    id: 'kolkata',
    name: 'Kolkata',
    region: 'City of Joy · Hooghly Riverfront',
    tagline: 'Victoria Memorial · Howrah Bridge · Eden Gardens · Park St',
    stormName: "Hooghly Nor'wester",
    transitName: 'Kolkata Metro',
    transitColor: '#dc2626',
    vehicleSprite: 'taxi_kolkata',
    vehicleName: 'Yellow Ambassador',
    treeSprite: 'gulmohar',
    groundColor: '#7ea45c',
    defaultDropPoi: 'victoria',
    quickPois: ['victoria', 'howrah', 'eden', 'parkstreet', 'saltlake', 'dumdum'],
    stalls: ['stall_mishti', 'stall_roll', 'stall_phuchka', 'stall_chaa'],
    oceans: [],
    lakes: [
      { name: 'Eco Park Lake', poly: [[5920, 2120], [6520, 2040], [6740, 2480], [6420, 2820], [5880, 2660]] },
      { name: 'Rabindra Sarobar', poly: [[3360, 5620], [4120, 5580], [4280, 5860], [3440, 5920]] }
    ],
    islands: [{ x: 6280, y: 2420, r: 105 }],
    rivers: [
      // Majestic Hooghly River sweeping north-to-south on the West!
      { width: 260, pts: [[2420, 0], [2380, 1480], [2480, 2940], [2320, 4420], [1860, 5980], [1340, 7680]] }
    ],
    bridges: [
      // Iconic Howrah Bridge!
      { x1: 2140, y1: 3120, x2: 2820, y2: 3120, width: 118, cable: true },
      // Vidyasagar Setu (Second Hooghly Bridge)!
      { x1: 1960, y1: 4540, x2: 2680, y2: 4540, width: 108, cable: true },
      // Dakshineswar / Vivekananda Bridge!
      { x1: 2060, y1: 1280, x2: 2740, y2: 1280, width: 96 }
    ],
    roads: [
      { w: 96, isORR: true, pts: [[4820, 1120], [5260, 2580], [5340, 4240], [4920, 5820], [3980, 6860]] }, // EM Bypass
      { w: 90, pts: [[3120, 1280], [3180, 2860], [3260, 4120], [3480, 5420], [3620, 6840]] }, // Chowringhee / Central Ave
      { w: 86, pts: [[1380, 3120], [2820, 3120], [4180, 3180], [5520, 3260], [6480, 3220]] }, // Howrah -> Esplanade -> Salt Lake Sec V
      { w: 80, pts: [[2680, 4540], [3680, 4580], [5340, 4240]] } // Vidyasagar -> Victoria -> Park St -> Science City
    ],
    transitLine: [[3180, 1220], [3220, 2680], [3260, 3860], [3360, 4860], [3560, 6340]], // North-South Kolkata Metro
    railways: [[[1280, 1620], [1860, 3120], [1420, 4920]], [[3860, 3240], [5260, 1940], [6620, 1280]]],
    runways: [{ x: 5280, y: 1280, w: 720, h: 98, angle: -0.05 }], // Dum Dum Airport (CCU)
    plazas: [
      { x: 3320, y: 4380, w: 680, h: 680, col: '#5f994a', border: '#3e6e2e' }, // Lush Maidan & Victoria Gardens!
      { x: 3960, y: 4220, w: 480, h: 360, col: '#e2c598', border: '#9c7853' }  // Park Street heritage avenue
    ],
    biomes: [
      { x: 3320, y: 4260, r: 1050, col: 'rgba(34, 139, 34, 0.25)' },
      { x: 5620, y: 3180, r: 950, col: 'rgba(130, 155, 175, 0.28)' }
    ],
    pois: [
      { id: 'victoria', name: 'Victoria Memorial', sub: 'White Marble Dome · Maidan', x: 3420, y: 4580, radius: 540, landmark: 'victoria', tier: 'gold', stalls: 4 },
      { id: 'howrah', name: 'Howrah Bridge', sub: 'Steel Cantilever · Rail Terminus', x: 2480, y: 3120, radius: 480, landmark: 'howrahbridge', tier: 'gold', offsetY: -65, extra: { sprite: 'centralstation', dx: -480, dy: 20, r: 82 } },
      { id: 'eden', name: 'Eden Gardens', sub: 'Iconic Cricket Coliseum', x: 3060, y: 3980, radius: 480, landmark: 'uppal', tier: 'gold' },
      { id: 'parkstreet', name: 'Park Street', sub: 'Flurys · Kathi Rolls · CQB', x: 3960, y: 4220, radius: 480, landmark: 'kphb', tier: 'high', stalls: 6 },
      { id: 'saltlake', name: 'Salt Lake Sec V', sub: 'IT Hub · Stadium East', x: 5620, y: 3260, radius: 520, landmark: 'cybertowers', tier: 'gold' },
      { id: 'ecopark', name: 'New Town Eco Park', sub: 'Lakeside Island · East', x: 6280, y: 2420, radius: 480, landmark: 'thub', tier: 'high' },
      { id: 'dumdum', name: 'Dum Dum Airport', sub: 'NSCBI North Runway', x: 5280, y: 1280, radius: 520, landmark: 'airport', tier: 'high' },
      { id: 'dakshineswar', name: 'Dakshineswar', sub: 'Riverfront Heritage Temple', x: 2880, y: 1280, radius: 480, landmark: 'gopuram', tier: 'gold', stalls: 3 },
      { id: 'collegest', name: 'College Street', sub: 'Boi Para · Coffee House', x: 3560, y: 2880, radius: 460, landmark: 'clocktower', tier: 'mid', stalls: 5 },
      { id: 'sciencecity', name: 'Science City', sub: 'EM Bypass Dome · East', x: 5240, y: 4320, radius: 460, landmark: 'lalbagh', tier: 'high' },
      { id: 'kalighat', name: 'Kalighat', sub: 'South Heritage Lanes', x: 3420, y: 5280, radius: 460, landmark: 'salarjung', tier: 'mid', stalls: 4 },
      { id: 'vidyasagar', name: 'Vidyasagar Setu', sub: 'Second Hooghly Cable Bridge', x: 2320, y: 4540, radius: 440, landmark: 'durgambridge', tier: 'high', offsetY: -60 }
    ]
  }
};

export const CITY_ORDER = ['hyderabad', 'bangalore', 'chennai', 'mumbai', 'goa', 'kolkata'];
