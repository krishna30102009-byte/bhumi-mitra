// All values in this file are fictional prototype content, not live farm data.
export const demoForecast = [
  { day: 'Today', short: 'Mon', icon: '☀', kind: 'sun', high: 28, low: 19, rain: 10 },
  { day: 'Tue', short: 'Tue', icon: '☂', kind: 'rain', high: 26, low: 19, rain: 45 },
  { day: 'Wed', short: 'Wed', icon: '☁', kind: 'cloud', high: 27, low: 18, rain: 20 },
  { day: 'Thu', short: 'Thu', icon: '☀', kind: 'sun', high: 29, low: 19, rain: 5 },
  { day: 'Fri', short: 'Fri', icon: '☀', kind: 'sun', high: 30, low: 20, rain: 5 },
  { day: 'Sat', short: 'Sat', icon: '☁', kind: 'cloud', high: 28, low: 19, rain: 15 },
  { day: 'Sun', short: 'Sun', icon: '☀', kind: 'sun', high: 29, low: 18, rain: 5 },
];

export const demoMarkets = [
  { crop: 'Onion', key: 'onion', category: 'vegetable', icon: '◒', market: 'Nashik APMC', min: 2050, max: 2820, modal: 2450, trend: 'up', bars: [6, 7, 9, 8, 11, 12, 15] },
  { crop: 'Grapes', key: 'grapes', category: 'fruit', icon: '◉', market: 'Pimpalgaon APMC', min: 4800, max: 6700, modal: 5800, trend: 'up', bars: [8, 9, 8, 11, 12, 13, 15] },
  { crop: 'Tomato', key: 'tomato', category: 'vegetable', icon: '●', market: 'Nashik APMC', min: 1300, max: 2400, modal: 1900, trend: 'down', bars: [15, 13, 14, 11, 10, 8, 7] },
  { crop: 'Wheat', key: 'wheat', category: 'grain', icon: '✣', market: 'Pune APMC', min: 2250, max: 2700, modal: 2475, trend: 'up', bars: [6, 8, 7, 10, 9, 12, 13] },
  { crop: 'Cotton', key: 'cotton', category: 'grain', icon: '✿', market: 'Lasalgaon APMC', min: 6700, max: 7350, modal: 7100, trend: 'down', bars: [14, 13, 12, 13, 10, 9, 8] },
  { crop: 'Soybean', key: 'soybean', category: 'grain', icon: '❋', market: 'Pune APMC', min: 4150, max: 4620, modal: 4380, trend: 'up', bars: [5, 7, 8, 7, 10, 11, 12] },
];

export const demoBuyers = [
  { name: 'GreenBasket Produce', initials: 'G', tone: 'green', locationKey: 'buyer1Location', cropKeys: ['onion', 'tomato'], detailKey: 'buyer1Detail' },
  { name: 'Deccan Fresh Co-op', initials: 'D', tone: 'orange', locationKey: 'buyer2Location', cropKeys: ['grapes', 'tomato'], detailKey: 'buyer2Detail' },
  { name: 'Sahyadri Grain Traders', initials: 'S', tone: 'blue', locationKey: 'buyer3Location', cropKeys: ['onion', 'soybean'], detailKey: 'buyer3Detail' },
];

export const cropDemoResults = {
  tomato: { diseaseKey: 'cropTomatoDisease', symptomsKey: 'cropTomatoSymptoms', careKeys: ['cropTomatoCare1', 'cropTomatoCare2', 'cropTomatoCare3'] },
  grape: { diseaseKey: 'cropGrapeDisease', symptomsKey: 'cropGrapeSymptoms', careKeys: ['cropGrapeCare1', 'cropGrapeCare2', 'cropGrapeCare3'] },
  onion: { diseaseKey: 'cropOnionDisease', symptomsKey: 'cropOnionSymptoms', careKeys: ['cropOnionCare1', 'cropOnionCare2', 'cropOnionCare3'] },
  cotton: { diseaseKey: 'cropCottonDisease', symptomsKey: 'cropCottonSymptoms', careKeys: ['cropCottonCare1', 'cropCottonCare2', 'cropCottonCare3'] },
  soybean: { diseaseKey: 'cropSoybeanDisease', symptomsKey: 'cropSoybeanSymptoms', careKeys: ['cropSoybeanCare1', 'cropSoybeanCare2', 'cropSoybeanCare3'] },
};

export const soilRecommendations = {
  black: [
    { key: 'cotton', reason: 'cottonReason', tone: 'green' },
    { key: 'soybean', reason: 'soyReason', tone: 'gold' },
    { key: 'sorghum', reason: 'sorghumReason', tone: 'purple' },
  ],
  loamy: [
    { key: 'wheat', reason: 'wheatReason', tone: 'gold' },
    { key: 'tomato', reason: 'tomatoReason', tone: 'green' },
    { key: 'soybean', reason: 'soyReason', tone: 'purple' },
  ],
  sandy: [
    { key: 'groundnut', reason: 'groundnutReason', tone: 'gold' },
    { key: 'onion', reason: 'onionReason', tone: 'green' },
    { key: 'cotton', reason: 'cottonReason', tone: 'purple' },
  ],
  clay: [
    { key: 'rice', reason: 'riceReason', tone: 'green' },
    { key: 'wheat', reason: 'wheatReason', tone: 'gold' },
    { key: 'sorghum', reason: 'sorghumReason', tone: 'purple' },
  ],
  unknown: [
    { key: 'wheat', reason: 'wheatReason', tone: 'green' },
    { key: 'soybean', reason: 'soyReason', tone: 'gold' },
    { key: 'tomato', reason: 'tomatoReason', tone: 'purple' },
  ],
};
