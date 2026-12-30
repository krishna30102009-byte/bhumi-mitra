// All values in this file are fictional prototype content, not live farm data.
export const districtWeather = {
  'Nashik, Maharashtra': {
    coords: { lat: 19.9975, lon: 73.7898 },
    locationKey: 'locationNashik',
    temp: 28, diff: '↑ 2°', humidity: 62, rainChance: 10, rainfall: '0.0 mm',
    windSpeed: 12, windDir: 'NW', uv: '6 · High', icon: '☀', conditionKey: 'partlyCloudy',
    bestWindow: '8 AM – 11 AM', rainRiskKey: 'low',
    alertTitleKey: 'tomorrowRain', alertSubKey: 'tomorrowRainSub',
    forecast: [
      { day: 'Today', short: 'Mon', icon: '☀', kind: 'sun', high: 28, low: 19, rain: 10 },
      { day: 'Tue', short: 'Tue', icon: '☂', kind: 'rain', high: 26, low: 19, rain: 45 },
      { day: 'Wed', short: 'Wed', icon: '☁', kind: 'cloud', high: 27, low: 18, rain: 20 },
      { day: 'Thu', short: 'Thu', icon: '☀', kind: 'sun', high: 29, low: 19, rain: 5 },
      { day: 'Fri', short: 'Fri', icon: '☀', kind: 'sun', high: 30, low: 20, rain: 5 },
      { day: 'Sat', short: 'Sat', icon: '☁', kind: 'cloud', high: 28, low: 19, rain: 15 },
      { day: 'Sun', short: 'Sun', icon: '☀', kind: 'sun', high: 29, low: 18, rain: 5 },
    ],
  },
  'Pune, Maharashtra': {
    coords: { lat: 18.5204, lon: 73.8567 },
    locationKey: 'locationPune',
    temp: 27, diff: '↓ 1°', humidity: 68, rainChance: 25, rainfall: '1.2 mm',
    windSpeed: 14, windDir: 'W', uv: '5 · Moderate', icon: '☁', conditionKey: 'partlyCloudy',
    bestWindow: '7 AM – 10 AM', rainRiskKey: 'moderate',
    alertTitleKey: 'puneAlertTitle', alertSubKey: 'puneAlertSub',
    forecast: [
      { day: 'Today', short: 'Mon', icon: '☁', kind: 'cloud', high: 27, low: 20, rain: 25 },
      { day: 'Tue', short: 'Tue', icon: '☂', kind: 'rain', high: 25, low: 19, rain: 60 },
      { day: 'Wed', short: 'Wed', icon: '☂', kind: 'rain', high: 24, low: 19, rain: 55 },
      { day: 'Thu', short: 'Thu', icon: '☁', kind: 'cloud', high: 26, low: 19, rain: 20 },
      { day: 'Fri', short: 'Fri', icon: '☀', kind: 'sun', high: 28, low: 20, rain: 10 },
      { day: 'Sat', short: 'Sat', icon: '☀', kind: 'sun', high: 29, low: 20, rain: 10 },
      { day: 'Sun', short: 'Sun', icon: '☁', kind: 'cloud', high: 27, low: 19, rain: 20 },
    ],
  },
  'Nagpur, Maharashtra': {
    coords: { lat: 21.1458, lon: 79.0882 },
    locationKey: 'locationNagpur',
    temp: 33, diff: '↑ 3°', humidity: 44, rainChance: 5, rainfall: '0.0 mm',
    windSpeed: 9, windDir: 'NE', uv: '8 · Very High', icon: '☀', conditionKey: 'clearSunny',
    bestWindow: '6 AM – 9 AM', rainRiskKey: 'low',
    alertTitleKey: 'nagpurAlertTitle', alertSubKey: 'nagpurAlertSub',
    forecast: [
      { day: 'Today', short: 'Mon', icon: '☀', kind: 'sun', high: 33, low: 23, rain: 5 },
      { day: 'Tue', short: 'Tue', icon: '☀', kind: 'sun', high: 34, low: 24, rain: 5 },
      { day: 'Wed', short: 'Wed', icon: '☀', kind: 'sun', high: 35, low: 24, rain: 10 },
      { day: 'Thu', short: 'Thu', icon: '☁', kind: 'cloud', high: 32, low: 23, rain: 20 },
      { day: 'Fri', short: 'Fri', icon: '☀', kind: 'sun', high: 33, low: 23, rain: 10 },
      { day: 'Sat', short: 'Sat', icon: '☀', kind: 'sun', high: 34, low: 24, rain: 5 },
      { day: 'Sun', short: 'Sun', icon: '☀', kind: 'sun', high: 33, low: 23, rain: 5 },
    ],
  },
  'Kolhapur, Maharashtra': {
    coords: { lat: 16.7050, lon: 74.2433 },
    locationKey: 'locationKolhapur',
    temp: 25, diff: '↓ 2°', humidity: 78, rainChance: 55, rainfall: '6.4 mm',
    windSpeed: 18, windDir: 'SW', uv: '4 · Moderate', icon: '☂', conditionKey: 'lightShowers',
    bestWindow: 'Pause spraying today', rainRiskKey: 'high',
    alertTitleKey: 'kolhapurAlertTitle', alertSubKey: 'kolhapurAlertSub',
    forecast: [
      { day: 'Today', short: 'Mon', icon: '☂', kind: 'rain', high: 25, low: 20, rain: 55 },
      { day: 'Tue', short: 'Tue', icon: '☂', kind: 'rain', high: 24, low: 20, rain: 70 },
      { day: 'Wed', short: 'Wed', icon: '☁', kind: 'cloud', high: 25, low: 19, rain: 35 },
      { day: 'Thu', short: 'Thu', icon: '☁', kind: 'cloud', high: 26, low: 19, rain: 25 },
      { day: 'Fri', short: 'Fri', icon: '☀', kind: 'sun', high: 27, low: 20, rain: 15 },
      { day: 'Sat', short: 'Sat', icon: '☁', kind: 'cloud', high: 26, low: 20, rain: 30 },
      { day: 'Sun', short: 'Sun', icon: '☂', kind: 'rain', high: 25, low: 19, rain: 50 },
    ],
  },
};

export const demoForecast = districtWeather['Nashik, Maharashtra'].forecast;

export const demoMarkets = [
  { crop: 'Onion', key: 'onion', category: 'vegetable', icon: '◒', market: 'Nashik APMC', min: 2050, max: 2820, modal: 2450, change: '+4.2%', trend: 'up', bars: [6, 7, 9, 8, 11, 12, 15], series: [2240, 2290, 2320, 2360, 2390, 2420, 2450] },
  { crop: 'Grapes', key: 'grapes', category: 'fruit', icon: '◉', market: 'Pimpalgaon APMC', min: 4800, max: 6700, modal: 5800, change: '+2.1%', trend: 'up', bars: [8, 9, 8, 11, 12, 13, 15], series: [5520, 5600, 5580, 5660, 5710, 5760, 5800] },
  { crop: 'Tomato', key: 'tomato', category: 'vegetable', icon: '●', market: 'Nashik APMC', min: 1300, max: 2400, modal: 1900, change: '-1.5%', trend: 'down', bars: [15, 13, 14, 11, 10, 8, 7], series: [2120, 2080, 2050, 1990, 1960, 1920, 1900] },
  { crop: 'Wheat', key: 'wheat', category: 'grain', icon: '✣', market: 'Pune APMC', min: 2250, max: 2700, modal: 2475, change: '+1.8%', trend: 'up', bars: [6, 8, 7, 10, 9, 12, 13], series: [2380, 2410, 2395, 2430, 2445, 2460, 2475] },
  { crop: 'Cotton', key: 'cotton', category: 'grain', icon: '✿', market: 'Lasalgaon APMC', min: 6700, max: 7350, modal: 7100, change: '-2.3%', trend: 'down', bars: [14, 13, 12, 13, 10, 9, 8], series: [7280, 7250, 7210, 7220, 7170, 7140, 7100] },
  { crop: 'Soybean', key: 'soybean', category: 'grain', icon: '❋', market: 'Pune APMC', min: 4150, max: 4620, modal: 4380, change: '+3.1%', trend: 'up', bars: [5, 7, 8, 7, 10, 11, 12], series: [4210, 4240, 4265, 4290, 4320, 4355, 4380] },
  { crop: 'Pomegranate', key: 'pomegranate', category: 'fruit', icon: '◈', market: 'Solapur APMC', min: 6500, max: 11200, modal: 8900, change: '+5.4%', trend: 'up', bars: [6, 8, 9, 10, 12, 13, 15], series: [8100, 8250, 8400, 8550, 8650, 8780, 8900] },
  { crop: 'Sugarcane', key: 'sugarcane', category: 'grain', icon: '▤', market: 'Kolhapur APMC', min: 2950, max: 3400, modal: 3180, change: '+1.2%', trend: 'up', bars: [7, 8, 8, 9, 10, 11, 12], series: [3090, 3110, 3120, 3140, 3150, 3165, 3180] },
  { crop: 'Tur (Pigeon Pea)', key: 'tur', category: 'grain', icon: '✦', market: 'Nagpur APMC', min: 8200, max: 9850, modal: 9100, change: '+2.9%', trend: 'up', bars: [6, 7, 9, 10, 11, 13, 14], series: [8720, 8800, 8860, 8920, 8990, 9050, 9100] },
  { crop: 'Banana', key: 'banana', category: 'fruit', icon: '☾', market: 'Jalgaon APMC', min: 1200, max: 2100, modal: 1650, change: '-1.1%', trend: 'down', bars: [13, 12, 11, 12, 10, 9, 8], series: [1730, 1710, 1700, 1685, 1675, 1660, 1650] },
  { crop: 'Green Chilli', key: 'chilli', category: 'vegetable', icon: '✧', market: 'Pune APMC', min: 3200, max: 5400, modal: 4300, change: '+6.1%', trend: 'up', bars: [5, 7, 8, 10, 12, 14, 15], series: [3880, 3960, 4050, 4120, 4190, 4250, 4300] },
  { crop: 'Potato', key: 'potato', category: 'vegetable', icon: '●', market: 'Pune APMC', min: 1500, max: 2250, modal: 1850, change: '+0.8%', trend: 'up', bars: [8, 9, 8, 9, 10, 10, 11], series: [1810, 1815, 1825, 1830, 1835, 1842, 1850] },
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
