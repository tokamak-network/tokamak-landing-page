const fetchTONPriceInfo = async () => {
  try {
    const response = await fetch(
      "https://api.upbit.com/v1/ticker?markets=KRW-tokamak",
      { next: { revalidate: 120 } }
    );
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const text = await response.text();
    const data = JSON.parse(text);
    return JSON.parse(JSON.stringify(data).replace(/]|[[]/g, ""));
  } catch (error) {
    console.error("setPosts error:", error);
    // Without the Upbit price nothing else can be computed — fail loudly
    // instead of returning undefined (which used to surface as a TypeError).
    throw error;
  }
};

const getUSDPrice = async () => {
  const response = await fetch("https://open.er-api.com/v6/latest/KRW", {
    next: { revalidate: 120 },
  });
  if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
  const text = await response.text();
  const data = JSON.parse(text);
  return data.rates.USD;
};

const getStakingVolume = async () => {
  const [currentStaked, DAOStaked] = await Promise.all([
    fetch("https://price.api.tokamak.network/staking/current", {
      next: { revalidate: 120 },
    }).then(async (res) => {
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const text = await res.text();
      return JSON.parse(text);
    }),
    fetch("https://price.api.tokamak.network/supply", {
      next: { revalidate: 120 },
    }).then(async (res) => {
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const text = await res.text();
      return JSON.parse(text);
    }),
  ]);

  return {
    currentStaked,
    DAOStaked: DAOStaked.daoValue,
  };
};

// Public static JSON published by tokamak-network/TON-total-supply (GitHub
// Pages, no auth). Same source price.tokamak.network reads. Numbers are decimal
// strings; `updated_at` is when the file was last regenerated — it can lag
// behind today, so we surface it instead of implying the data is current.
const SUPPLY_URL =
  "https://tokamak-network.github.io/TON-total-supply/api/v1/supply.json";

type SupplyInfo = {
  /** total supply, TON */
  totalSupply: number;
  /** circulating supply (total - staked - locked), TON */
  C1: number;
  /** circulating, Upbit standard (staked counted as circulating), TON */
  circulatingUpbit: number;
  /** ISO date (YYYY-MM-DD) the supply data was actually generated; "" if unknown */
  asOf: string;
};

const positive = (v: unknown): number => {
  const n = typeof v === "string" ? parseFloat(v) : (v as number);
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : NaN;
};

const getSuuplyInfo = async (): Promise<SupplyInfo> => {
  const res = await fetch(SUPPLY_URL, { next: { revalidate: 600 } });
  if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
  const data = await res.json();
  const s = data?.supply ?? {};
  const totalSupply = positive(s.total?.result);
  let C1 = positive(s.circulating?.result);
  let circulatingUpbit = positive(s["circulating-upbit"]?.result);
  // Sanity: circulating can never exceed total. Treat violations as missing.
  if (!Number.isFinite(totalSupply)) {
    C1 = NaN;
    circulatingUpbit = NaN;
  } else {
    if (C1 > totalSupply) C1 = NaN;
    if (circulatingUpbit > totalSupply) circulatingUpbit = NaN;
  }
  const asOf =
    typeof data?.updated_at === "string" &&
    /^\d{4}-\d{2}-\d{2}/.test(data.updated_at)
      ? data.updated_at.slice(0, 10)
      : "";
  return { totalSupply, C1, circulatingUpbit, asOf };
};

/**
 * 24x 60-minute candles from Upbit (KRW-TOKAMAK). Returned chronologically
 * (oldest → newest) so we can render a sparkline directly. Each entry is
 * the candle's close price in KRW; convert to USD at the caller.
 */
const get24hKrwCandles = async (): Promise<number[]> => {
  try {
    const res = await fetch(
      "https://api.upbit.com/v1/candles/minutes/60?market=KRW-tokamak&count=24",
      { next: { revalidate: 120 } }
    );
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = (await res.json()) as Array<{ trade_price: number }>;
    // Upbit returns newest first — reverse for chronological order.
    return data.map((c) => c.trade_price).reverse();
  } catch (error) {
    console.error("Error fetching Upbit candles:", error);
    return [];
  }
};

// Supply/staking come from price.api.tokamak.network, which is no longer
// reachable. Don't let that take down the price (Upbit) or the build: use NaN
// so every value derived from it (market cap, FDV, ratios…) renders as "—".
const MISSING_STAKING = { currentStaked: NaN, DAOStaked: NaN };
const MISSING_SUPPLY: SupplyInfo = {
  totalSupply: NaN,
  C1: NaN,
  circulatingUpbit: NaN,
  asOf: "",
};

export const fetchPriceDatas = async () => {
  const [priceInfo, krwToUsdRate, stakingVolume, suuplyInfo, krwCandles] =
    await Promise.all([
      fetchTONPriceInfo(),
      getUSDPrice(),
      getStakingVolume().catch((error) => {
        console.error("Staking data unavailable:", error);
        return MISSING_STAKING;
      }),
      getSuuplyInfo().catch((error) => {
        console.error("Supply data unavailable:", error);
        return MISSING_SUPPLY;
      }),
      get24hKrwCandles(),
    ]);

  // Unrounded on purpose: rounding here ($0.1955 -> $0.20) skewed the change %,
  // market cap and FDV by ~2%. Round only when formatting for display.
  const usdCurrentPrice = priceInfo.trade_price * krwToUsdRate;

  const tradingVolumeUSD = Math.floor(
    priceInfo.acc_trade_volume_24h * usdCurrentPrice
  );
  const marketCap = Math.floor(usdCurrentPrice * suuplyInfo.C1);
  const fullyDilutedValuation = Math.floor(
    usdCurrentPrice * suuplyInfo.totalSupply
  );

  // 24h sparkline in USD — derived from Upbit KRW candles × current FX rate.
  const priceHistoryUSD = krwCandles.map((krw) => krw * krwToUsdRate);

  return {
    tonPrice: {
      current: {
        usd: usdCurrentPrice,
        krw: priceInfo.trade_price,
      },
      opening: {
        usd: priceInfo.opening_price * krwToUsdRate,
        krw: priceInfo.opening_price,
      },
      closing: {
        usd: priceInfo.prev_closing_price * krwToUsdRate,
        krw: priceInfo.prev_closing_price,
      },
    },
    priceHistoryUSD,
    marketCap,
    tradingVolumeUSD,
    fullyDilutedValuation,
    totalSupply: suuplyInfo.totalSupply,
    totalSupplyUSD: Math.floor(suuplyInfo.totalSupply * usdCurrentPrice),
    circulatingSupply: suuplyInfo.C1,
    circulatingSupplyUSD: Math.floor(suuplyInfo.C1 * usdCurrentPrice),
    circulatingSuupplyUpbitStandard: suuplyInfo.circulatingUpbit,
    supplyAsOf: suuplyInfo.asOf,
    // Not provided by the supply file.
    burnedSupply: NaN,
    burnedSupplyUSD: NaN,
    stakedVolume: stakingVolume.currentStaked,
    stakedVolumeUSD: Math.floor(stakingVolume.currentStaked * usdCurrentPrice),
    DAOStakedVolume: stakingVolume.DAOStaked,
    DAOStakedVolumeUSD: Math.floor(stakingVolume.DAOStaked * usdCurrentPrice),
    vestedSupply: NaN,
    vestedSupplyUSD: NaN,
    liquidity: { c1: suuplyInfo.C1, c2: NaN, c3: NaN },
    liquidityUSD: {
      c1: Math.floor(suuplyInfo.C1 * usdCurrentPrice),
      c2: NaN,
      c3: NaN,
    },
  };
};
