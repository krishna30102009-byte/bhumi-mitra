const MSAMB_CROPS = [
  { code: '08035', crop: 'Onion', key: 'onion', category: 'vegetable', icon: '◒', preferred: ['नाशिक', 'लासलगाव', 'पिंपळगाव', 'पुणे'] },
  { code: '07008', crop: 'Grapes', key: 'grapes', category: 'fruit', icon: '◉', preferred: ['पिंपळगाव', 'नाशिक', 'पुणे', 'सांगली'] },
  { code: '08071', crop: 'Tomato', key: 'tomato', category: 'vegetable', icon: '●', preferred: ['नाशिक', 'पुणे', 'सातारा', 'कोल्हापूर'] },
  { code: '02009', crop: 'Wheat', key: 'wheat', category: 'grain', icon: '✣', preferred: ['पुणे', 'नागपूर', 'लासलगाव', 'नाशिक'] },
  { code: '01001', crop: 'Cotton', key: 'cotton', category: 'grain', icon: '✿', preferred: ['नागपूर', 'अकोला', 'अमरावती', 'जळगाव'] },
  { code: '04017', crop: 'Soybean', key: 'soybean', category: 'grain', icon: '❋', preferred: ['पुणे', 'लातूर', 'नागपूर', 'अकोला'] },
  { code: '07007', crop: 'Pomegranate', key: 'pomegranate', category: 'fruit', icon: '◈', preferred: ['सोलापूर', 'पुणे', 'नाशिक', 'सांगली'] },
  { code: '03020', crop: 'Tur (Pigeon Pea)', key: 'tur', category: 'grain', icon: '✦', preferred: ['नागपूर', 'अकोला', 'लातूर', 'अमरावती'] },
  { code: '07014', crop: 'Banana', key: 'banana', category: 'fruit', icon: '☾', preferred: ['जळगाव', 'पुणे', 'कोल्हापूर', 'सोलापूर'] },
  { code: '10013', crop: 'Green Chilli', key: 'chilli', category: 'vegetable', icon: '✧', preferred: ['पुणे', 'नाशिक', 'कोल्हापूर', 'नागपूर'] },
  { code: '08007', crop: 'Potato', key: 'potato', category: 'vegetable', icon: '●', preferred: ['पुणे', 'नाशिक', 'कोल्हापूर', 'नागपूर'] },
];

const APMC_EN_MAP = {
  'अहिल्यानगर': 'Ahilyanagar APMC',
  'अकोला': 'Akola APMC',
  'अमरावती': 'Amravati APMC',
  'कोल्हापूर': 'Kolhapur APMC',
  'जळगाव': 'Jalgaon APMC',
  'नागपूर': 'Nagpur APMC',
  'नाशिक': 'Nashik APMC',
  'पिंपळगाव': 'Pimpalgaon APMC',
  'पुणे': 'Pune APMC',
  'लातूर': 'Latur APMC',
  'लासलगाव': 'Lasalgaon APMC',
  'सातारा': 'Satara APMC',
  'सांगली': 'Sangli APMC',
  'सोलापूर': 'Solapur APMC',
  'छत्रपती संभाजीनगर': 'Chhatrapati Sambhajinagar APMC',
};

let cachedMsamb = { data: null, updatedAt: '', expiresAt: 0 };
const MSAMB_TTL_MS = 30 * 60 * 1000;

function toEnglishMarket(marathiMarket) {
  for (const [mrPrefix, enName] of Object.entries(APMC_EN_MAP)) {
    if (marathiMarket.includes(mrPrefix)) return enName;
  }
  return `${marathiMarket} APMC`;
}

function parseMsambRows(html) {
  const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  const byDate = [];
  let currentBlock = null;

  for (const match of rows) {
    const cells = [...match[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => c[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
    if (cells.length === 1 && /^\d{2}\/\d{2}\/\d{4}$/.test(cells[0])) {
      currentBlock = { date: cells[0], entries: [] };
      byDate.push(currentBlock);
      continue;
    }
    if (cells.length >= 7 && currentBlock) {
      const min = Number(cells[4]);
      const max = Number(cells[5]);
      const modal = Number(cells[6]);
      if (Number.isFinite(modal) && modal > 0) {
        currentBlock.entries.push({
          marketMr: cells[0],
          variety: cells[1],
          unit: cells[2],
          min: Number.isFinite(min) && min > 0 ? min : modal,
          max: Number.isFinite(max) && max > 0 ? max : modal,
          modal,
        });
      }
    }
  }
  return byDate;
}

function pickBestEntry(entries, preferred) {
  for (const pref of preferred) {
    const found = entries.find((e) => e.marketMr.includes(pref));
    if (found) return found;
  }
  return entries[0] || null;
}

async function fetchOneMsambCrop(meta) {
  const url = `https://www.msamb.com/ApmcDetail/GetArrivalPriceInfoByDistrictWise?commodityCode=${meta.code}&apmcCode=19`;
  const res = await fetch(url, {
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      Referer: 'https://www.msamb.com/ApmcDetail/APMCPriceInformation',
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return null;
  const html = await res.text();
  if (!html || html.length < 40) return null;

  const blocks = parseMsambRows(html);
  if (!blocks.length) return null;

  const latestBlock = blocks[0];
  const latestEntry = pickBestEntry(latestBlock.entries, meta.preferred);
  if (!latestEntry) return null;

  const seriesPoints = [];
  for (const block of blocks.slice(0, 7).reverse()) {
    const match = block.entries.find((e) => e.marketMr === latestEntry.marketMr) || pickBestEntry(block.entries, meta.preferred);
    if (match) seriesPoints.push(match.modal);
  }
  const series = seriesPoints.length >= 2 ? seriesPoints : [latestEntry.min, latestEntry.modal, latestEntry.max];
  const first = series[0];
  const last = series[series.length - 1];
  const pct = first > 0 ? (((last - first) / first) * 100) : 0;
  const trend = pct < -0.2 ? 'down' : 'up';
  const change = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;

  const sMin = Math.min(...series);
  const sMax = Math.max(...series);
  const sRange = Math.max(1, sMax - sMin);
  const bars = series.slice(-7).map((v) => Math.max(5, Math.round(5 + ((v - sMin) / sRange) * 10)));

  return {
    crop: meta.crop,
    key: meta.key,
    category: meta.category,
    icon: meta.icon,
    market: toEnglishMarket(latestEntry.marketMr),
    min: latestEntry.min,
    max: latestEntry.max,
    modal: latestEntry.modal,
    change,
    trend,
    bars,
    series,
    recordedDate: latestBlock.date,
  };
}

export async function fetchLiveMsambPrices(forceRefresh = false) {
  if (!forceRefresh && cachedMsamb.data && cachedMsamb.expiresAt > Date.now()) {
    return { prices: cachedMsamb.data, updatedAt: cachedMsamb.updatedAt, fetchedAt: cachedMsamb.fetchedAt, cached: true };
  }

  const prices = [];
  const batchSize = 3;
  for (let i = 0; i < MSAMB_CROPS.length; i += batchSize) {
    const batch = MSAMB_CROPS.slice(i, i + batchSize);
    const settled = await Promise.allSettled(batch.map((meta) => fetchOneMsambCrop(meta)));
    for (const r of settled) {
      if (r.status === 'fulfilled' && r.value) prices.push(r.value);
    }
  }

  if (!prices.length) return null;

  const updatedAt = prices[0].recordedDate || new Date().toLocaleDateString('en-IN');
  const fetchedAt = new Date().toISOString();
  cachedMsamb = { data: prices, updatedAt, fetchedAt, expiresAt: Date.now() + MSAMB_TTL_MS };
  return { prices, updatedAt, fetchedAt, cached: false };
}
