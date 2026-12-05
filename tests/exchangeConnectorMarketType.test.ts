import { ExchangeNameEnum, MarketTypeEnum, PositionModeEnum } from '@solncebro/exchange-engine';

import { ExchangeConnector } from '../src/services/exchangeConnector';
import type { TickerPollingConfig } from '../src/services/exchangeConnector';
import { ExchangeConfig } from '../src/types';

jest.mock('../src/core/logger', () => ({
  logger: { trace: jest.fn(), debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn(), fatal: jest.fn() },
}));

interface MockClient {
  apiKey: string;
  tradeSymbols: Map<string, unknown>;
  loadTradeSymbols: jest.Mock;
  fetchTickers: jest.Mock;
  fetchTicker: jest.Mock;
  fetchAllLeverageTierList: jest.Mock;
  getOrderRateLimit: jest.Mock;
  subscribeKlines: jest.Mock;
  unsubscribeKlines: jest.Mock;
  priceToPrecision: jest.Mock;
  amountToPrecision: jest.Mock;
  isUserDataStreamConnected: jest.Mock;
}

interface MockExchange {
  futuresClient: MockClient | undefined;
  spotClient: MockClient | undefined;
}

// mock-prefixed so the jest.mock factory may reference it. One entry per Exchange the connector built.
const mockExchangeList: MockExchange[] = [];

function createMockClient(symbol: string): MockClient {
  const tradeSymbols = new Map<string, unknown>();

  return {
    apiKey: 'k',
    tradeSymbols,
    loadTradeSymbols: jest.fn().mockImplementation(async () => {
      tradeSymbols.set(symbol, { filter: { tickSize: '0.1', stepSize: '0.001' } });

      return tradeSymbols;
    }),
    fetchTickers: jest.fn().mockResolvedValue(new Map([[symbol, { symbol, last: 1 }]])),
    fetchTicker: jest.fn().mockResolvedValue({ symbol, last: 1 }),
    fetchAllLeverageTierList: jest.fn().mockResolvedValue(new Map()),
    getOrderRateLimit: jest.fn().mockResolvedValue({ writeRequestsPerSecond: 5, source: 'test' }),
    subscribeKlines: jest.fn(),
    unsubscribeKlines: jest.fn(),
    priceToPrecision: jest.fn().mockImplementation((_symbol: string, price: number) => price),
    amountToPrecision: jest.fn().mockImplementation((_symbol: string, amount: number) => amount),
    isUserDataStreamConnected: jest.fn().mockReturnValue(true),
  };
}

// Mirrors the real Exchange: the market not declared in config.marketType has no client and its
// getter throws, so a connector that touches it fails the test.
jest.mock('@solncebro/exchange-engine', () => {
  const actual = jest.requireActual('@solncebro/exchange-engine');

  return {
    ...actual,
    Exchange: jest.fn().mockImplementation((_name: unknown, args: { config: { marketType?: string } }) => {
      const declared = args.config.marketType;
      const exchange: MockExchange = {
        futuresClient: declared === undefined || declared === 'futures' ? createMockClient('BTCUSDT') : undefined,
        spotClient: declared === undefined || declared === 'spot' ? createMockClient('ETHUSDT') : undefined,
      };

      mockExchangeList.push(exchange);

      return {
        get futures(): MockClient {
          if (exchange.futuresClient === undefined) {
            throw new Error('mock Exchange: futures client touched in a spot-only instance');
          }

          return exchange.futuresClient;
        },
        get spot(): MockClient {
          if (exchange.spotClient === undefined) {
            throw new Error('mock Exchange: spot client touched in a futures-only instance');
          }

          return exchange.spotClient;
        },
        close: jest.fn(),
      };
    }),
  };
});

const SPOT_UNAVAILABLE_TEXT = 'the spot market is not available — this ExchangeConnector instance is created for the futures market only (config.marketType)';
const FUTURES_UNAVAILABLE_TEXT = 'the futures market is not available — this ExchangeConnector instance is created for the spot market only (config.marketType)';

interface BuildConnectorArgs {
  marketType?: MarketTypeEnum;
  tickerPollingConfig?: TickerPollingConfig;
  tradeSymbolsRefreshIntervalMs?: number;
  rateLimit?: null;
}

const connectorList: ExchangeConnector[] = [];

function buildConnector(args: BuildConnectorArgs = {}): ExchangeConnector {
  const connector = new ExchangeConnector(
    ExchangeNameEnum.Bybit,
    { apiKey: 'k', secret: 's', marketType: args.marketType } as ExchangeConfig,
    undefined,
    PositionModeEnum.OneWay,
    undefined,
    args.rateLimit,
    undefined,
    { tradeSymbolsRefreshIntervalMs: args.tradeSymbolsRefreshIntervalMs },
    args.tickerPollingConfig
  );

  connectorList.push(connector);

  return connector;
}

function lastExchange(): MockExchange {
  return mockExchangeList[mockExchangeList.length - 1];
}

function futuresClientOf(exchange: MockExchange): MockClient {
  if (exchange.futuresClient === undefined) {
    throw new Error('test setup: no futures client');
  }

  return exchange.futuresClient;
}

function spotClientOf(exchange: MockExchange): MockClient {
  if (exchange.spotClient === undefined) {
    throw new Error('test setup: no spot client');
  }

  return exchange.spotClient;
}

describe('ExchangeConnector instance market', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockExchangeList.length = 0;
  });

  afterEach(async () => {
    for (const connector of connectorList) {
      await connector.disconnect();
    }

    connectorList.length = 0;
    jest.useRealTimers();
  });

  describe('futures instance', () => {
    it('exposes the declared market and never touches spot on create / initialize / refresh', async () => {
      const connector = buildConnector({ marketType: MarketTypeEnum.Futures, rateLimit: null, tradeSymbolsRefreshIntervalMs: 1000 });
      const futuresClient = futuresClientOf(lastExchange());

      expect(connector.marketType).toBe(MarketTypeEnum.Futures);

      await connector.initialize();

      expect(futuresClient.loadTradeSymbols).toHaveBeenCalledTimes(1);
      expect(futuresClient.fetchTickers).toHaveBeenCalledTimes(1);
      expect(futuresClient.fetchAllLeverageTierList).toHaveBeenCalledTimes(1);

      await jest.advanceTimersByTimeAsync(1000);

      // The daily round reloads futures only; the spot getter of the mock Exchange would have thrown.
      expect(futuresClient.loadTradeSymbols).toHaveBeenCalledTimes(2);
    });

    it('answers a call without a market parameter by the futures market', async () => {
      const connector = buildConnector({ marketType: MarketTypeEnum.Futures, rateLimit: null });
      const futuresClient = futuresClientOf(lastExchange());

      await connector.initialize();
      await expect(connector.waitForTickersReady(1000)).resolves.toBe(true);

      expect(connector.getTicker('BTCUSDT')).toEqual({ symbol: 'BTCUSDT', last: 1 });
      expect(connector.getClient()).toBe(futuresClient);
      expect(connector.isUserDataStreamConnected()).toBe(true);
      expect(await connector.getFuturesSymbols()).toEqual([]);

      const handler = jest.fn();

      connector.subscribeKlines({ symbol: 'BTCUSDT', interval: '1m', handler });

      expect(futuresClient.subscribeKlines).toHaveBeenCalledTimes(1);
    });

    it('throws a clear error on every direct call into spot', async () => {
      const connector = buildConnector({ marketType: MarketTypeEnum.Futures, rateLimit: null });

      await connector.initialize();

      expect(() => connector.spot).toThrow(SPOT_UNAVAILABLE_TEXT);
      await expect(connector.getSpotSymbols()).rejects.toThrow(SPOT_UNAVAILABLE_TEXT);
      await expect(connector.resolveSpotSymbol('ETH')).rejects.toThrow(SPOT_UNAVAILABLE_TEXT);
      await expect(connector.ensureSpotTradeSymbolLoaded('ETHUSDT')).rejects.toThrow(SPOT_UNAVAILABLE_TEXT);
      expect(() => connector.getTicker('ETHUSDT', MarketTypeEnum.Spot)).toThrow(SPOT_UNAVAILABLE_TEXT);
      expect(() => connector.getClient(MarketTypeEnum.Spot)).toThrow(SPOT_UNAVAILABLE_TEXT);
      expect(() => connector.getStreamClient(MarketTypeEnum.Spot)).toThrow(SPOT_UNAVAILABLE_TEXT);
      expect(() => connector.getUserDataStreamRouter(MarketTypeEnum.Spot)).toThrow(SPOT_UNAVAILABLE_TEXT);
      expect(() => connector.subscribeOrderBook('ETHUSDT', MarketTypeEnum.Spot)).toThrow(SPOT_UNAVAILABLE_TEXT);
      expect(() => connector.subscribeKlines({ symbol: 'ETHUSDT', interval: '1m', handler: jest.fn(), marketType: MarketTypeEnum.Spot })).toThrow(
        SPOT_UNAVAILABLE_TEXT
      );
      await expect(connector.readKlines({ symbol: 'ETHUSDT', interval: '1m', marketType: MarketTypeEnum.Spot })).rejects.toThrow(SPOT_UNAVAILABLE_TEXT);
      await expect(connector.refreshTicker('ETHUSDT', MarketTypeEnum.Spot)).rejects.toThrow(SPOT_UNAVAILABLE_TEXT);
      await expect(connector.waitForTickersReady(10, MarketTypeEnum.Spot)).rejects.toThrow(SPOT_UNAVAILABLE_TEXT);
      await expect(
        connector.createOrder({ symbol: 'ETHUSDT', side: 'buy', amount: 1, price: 1, type: 'limit', marketType: MarketTypeEnum.Spot } as never)
      ).rejects.toThrow(SPOT_UNAVAILABLE_TEXT);
    });

    it('disconnects without throwing', async () => {
      const connector = buildConnector({ marketType: MarketTypeEnum.Futures, rateLimit: null });

      await connector.initialize();

      await expect(connector.disconnect()).resolves.toBeUndefined();
    });
  });

  describe('spot instance', () => {
    it('never touches futures on create / initialize / refresh and reads its own rate limit', async () => {
      const connector = buildConnector({ marketType: MarketTypeEnum.Spot, tradeSymbolsRefreshIntervalMs: 1000 });
      const spotClient = spotClientOf(lastExchange());

      expect(connector.marketType).toBe(MarketTypeEnum.Spot);

      await connector.initialize();

      expect(spotClient.loadTradeSymbols).toHaveBeenCalledTimes(1);
      expect(spotClient.fetchTickers).toHaveBeenCalledTimes(1);
      expect(spotClient.getOrderRateLimit).toHaveBeenCalledTimes(1);
      expect(connector.getAccountId()).not.toBe('default');

      await jest.advanceTimersByTimeAsync(1000);

      expect(spotClient.loadTradeSymbols).toHaveBeenCalledTimes(2);
    });

    it('answers a call without a market parameter by the spot market', async () => {
      const connector = buildConnector({ marketType: MarketTypeEnum.Spot, rateLimit: null });
      const spotClient = spotClientOf(lastExchange());

      await connector.initialize();
      await expect(connector.waitForTickersReady(1000)).resolves.toBe(true);

      expect(connector.getTicker('ETHUSDT')).toEqual({ symbol: 'ETHUSDT', last: 1 });
      expect(connector.getClient()).toBe(spotClient);
      expect(connector.getStreamClient()).toBe(connector.spot);

      connector.subscribeKlines({ symbol: 'ETHUSDT', interval: '1m', handler: jest.fn() });

      expect(spotClient.subscribeKlines).toHaveBeenCalledTimes(1);
    });

    it('throws a clear error on every direct call into futures', async () => {
      const connector = buildConnector({ marketType: MarketTypeEnum.Spot, rateLimit: null });

      await connector.initialize();

      expect(() => connector.futures).toThrow(FUTURES_UNAVAILABLE_TEXT);
      await expect(connector.getFuturesSymbols()).rejects.toThrow(FUTURES_UNAVAILABLE_TEXT);
      await expect(connector.resolveFuturesSymbol('BTC')).rejects.toThrow(FUTURES_UNAVAILABLE_TEXT);
      await expect(connector.ensureFuturesTradeSymbolLoaded('BTCUSDT')).rejects.toThrow(FUTURES_UNAVAILABLE_TEXT);
      await expect(connector.refreshFuturesTradeSymbols()).rejects.toThrow(FUTURES_UNAVAILABLE_TEXT);
      await expect(connector.loadFuturesLeverageTiers('test')).rejects.toThrow(FUTURES_UNAVAILABLE_TEXT);
      await expect(connector.ensureFuturesLeverageTierListLoaded('BTCUSDT')).rejects.toThrow(FUTURES_UNAVAILABLE_TEXT);
      expect(() => connector.getFuturesLeverageTierList('BTCUSDT')).toThrow(FUTURES_UNAVAILABLE_TEXT);
      expect(() => connector.getFuturesOrderRules('BTCUSDT')).toThrow(FUTURES_UNAVAILABLE_TEXT);
      expect(() => connector.startWatchingMarkPrices()).toThrow(FUTURES_UNAVAILABLE_TEXT);
      expect(() => connector.getMarkPrice('BTCUSDT')).toThrow(FUTURES_UNAVAILABLE_TEXT);
      expect(() => connector.getTicker('BTCUSDT', MarketTypeEnum.Futures)).toThrow(FUTURES_UNAVAILABLE_TEXT);
      expect(() => connector.getClient(MarketTypeEnum.Futures)).toThrow(FUTURES_UNAVAILABLE_TEXT);
      expect(() => connector.getUserDataStreamRouter(MarketTypeEnum.Futures)).toThrow(FUTURES_UNAVAILABLE_TEXT);
    });

    it('disconnects without throwing', async () => {
      const connector = buildConnector({ marketType: MarketTypeEnum.Spot, rateLimit: null });

      await connector.initialize();

      await expect(connector.disconnect()).resolves.toBeUndefined();
    });
  });

  describe('combined instance (no marketType)', () => {
    it('loads both markets and keeps the futures default', async () => {
      const connector = buildConnector({ rateLimit: null });
      const exchange = lastExchange();

      expect(connector.marketType).toBeUndefined();

      await connector.initialize();

      expect(futuresClientOf(exchange).loadTradeSymbols).toHaveBeenCalledTimes(1);
      expect(spotClientOf(exchange).loadTradeSymbols).toHaveBeenCalledTimes(1);
      expect(futuresClientOf(exchange).fetchTickers).toHaveBeenCalledTimes(1);
      expect(spotClientOf(exchange).fetchTickers).toHaveBeenCalledTimes(1);
      expect(futuresClientOf(exchange).fetchAllLeverageTierList).toHaveBeenCalledTimes(1);
      expect(connector.getClient()).toBe(futuresClientOf(exchange));
      expect(connector.getClient(MarketTypeEnum.Spot)).toBe(spotClientOf(exchange));
      expect(connector.getTicker('ETHUSDT', MarketTypeEnum.Spot)).toEqual({ symbol: 'ETHUSDT', last: 1 });
    });
  });

  describe('shared market data', () => {
    it('a futures follower takes only the futures data from a combined primary', async () => {
      const primary = buildConnector({ rateLimit: null });
      const follower = buildConnector({ marketType: MarketTypeEnum.Futures, rateLimit: null });
      const followerExchange = lastExchange();

      follower.shareMarketDataFrom(primary);
      await primary.initialize();
      await follower.initialize();

      const followerFuturesClient = futuresClientOf(followerExchange);

      expect(followerFuturesClient.tradeSymbols.has('BTCUSDT')).toBe(true);
      expect(followerFuturesClient.loadTradeSymbols).not.toHaveBeenCalled();
      expect(follower.isMarketDataFollower()).toBe(true);

      // A spot reload of the primary is not copied into a follower that has no spot.
      await expect(primary.ensureSpotTradeSymbolLoaded('NEWUSDT')).resolves.toBe(false);
    });

    it('rejects a follower and a primary declared for different markets', () => {
      const futuresPrimary = buildConnector({ marketType: MarketTypeEnum.Futures, rateLimit: null });
      const spotFollower = buildConnector({ marketType: MarketTypeEnum.Spot, rateLimit: null });

      expect(() => spotFollower.shareMarketDataFrom(futuresPrimary)).toThrow(/created for the futures market only/);
    });

    it('rejects a combined follower of a single-market primary', () => {
      const futuresPrimary = buildConnector({ marketType: MarketTypeEnum.Futures, rateLimit: null });
      const combinedFollower = buildConnector({ rateLimit: null });

      expect(() => combinedFollower.shareMarketDataFrom(futuresPrimary)).toThrow(/created for the futures market only/);
    });

    it('lets a follower of the same declared market share from its primary', () => {
      const futuresPrimary = buildConnector({ marketType: MarketTypeEnum.Futures, rateLimit: null });
      const futuresFollower = buildConnector({ marketType: MarketTypeEnum.Futures, rateLimit: null });

      expect(() => futuresFollower.shareMarketDataFrom(futuresPrimary)).not.toThrow();
    });
  });

  describe('ticker polling config', () => {
    it('rejects a polled market the instance does not serve', () => {
      expect(() =>
        buildConnector({ marketType: MarketTypeEnum.Futures, tickerPollingConfig: { marketTypeList: [MarketTypeEnum.Spot] } })
      ).toThrow(/tickerPollingConfig\.marketTypeList names the spot market/);
      expect(() =>
        buildConnector({ marketType: MarketTypeEnum.Spot, tickerPollingConfig: { marketTypeList: [MarketTypeEnum.Futures, MarketTypeEnum.Spot] } })
      ).toThrow(/tickerPollingConfig\.marketTypeList names the futures market/);
    });

    it('accepts the instance market and leaves the combined form unrestricted', () => {
      expect(() =>
        buildConnector({ marketType: MarketTypeEnum.Futures, tickerPollingConfig: { marketTypeList: [MarketTypeEnum.Futures] } })
      ).not.toThrow();
      expect(() =>
        buildConnector({ tickerPollingConfig: { marketTypeList: [MarketTypeEnum.Futures, MarketTypeEnum.Spot] } })
      ).not.toThrow();
    });
  });
});
