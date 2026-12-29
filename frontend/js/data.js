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
  { name: 'GreenBasket Produce', initials: 'G', tone: 'green', location: 'Nashik · 18 km away', crops: ['Onion', 'Tomato'], detail: 'Seeking clean, graded produce from local growers. Indicative minimum lot: 20 quintals.' },
  { name: 'Deccan Fresh Co-op', initials: 'D', tone: 'orange', location: 'Pune · 92 km away', crops: ['Grapes', 'Tomato'], detail: 'Interested in seasonal fruit and vegetables with consistent quality. Sample listing.' },
  { name: 'Sahyadri Grain Traders', initials: 'S', tone: 'blue', location: 'Lasalgaon · 32 km away', crops: ['Onion', 'Soybean'], detail: 'Bulk buyer directory entry for locally sourced crops. Sample listing.' },
];

export const cropDemoResults = {
  tomato: { disease: 'Leaf spot (example)', symptoms: 'Small dark spots with pale edges can appear on older leaves in this fictional example.', care: ['Remove badly affected leaves and avoid handling wet foliage.', 'Keep plants spaced for airflow and water near the soil.', 'Ask a local agricultural expert before choosing any treatment.'] },
  grape: { disease: 'Powdery mildew (example)', symptoms: 'A faint pale coating on leaf surfaces is shown here as a sample symptom description.', care: ['Inspect both sides of leaves and improve airflow through the canopy.', 'Follow local extension guidance and product label directions.', 'Ask a local expert to confirm any suspected issue.'] },
  onion: { disease: 'Purple blotch (example)', symptoms: 'Elongated marks on older leaves are described in this sample result.', care: ['Avoid overhead watering where practical and remove severely affected debris.', 'Check nearby plants and monitor after humid weather.', 'Confirm the cause with a local crop adviser before treatment.'] },
  cotton: { disease: 'Leaf curl symptoms (example)', symptoms: 'Leaf curling is described as an example observation and can have many causes.', care: ['Check for insects on leaf undersides and note how widely symptoms are spread.', 'Use integrated pest management guidance from your local extension service.', 'Do not treat based only on this simulated result.'] },
  soybean: { disease: 'Leaf spot (example)', symptoms: 'Small brown lesions are included as a sample finding, not an image-based detection.', care: ['Monitor the crop and remove plant debris after harvest.', 'Avoid prolonged leaf wetness when planning irrigation.', 'Seek a confirmed diagnosis before any crop protection action.'] },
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
