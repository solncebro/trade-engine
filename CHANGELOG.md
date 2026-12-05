# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.29.0] - 2026-12-05 — Коннектор под один рынок

- **`ExchangeConnector` учитывает `config.marketType` (экземпляр одного рынка).** С `marketType` в конфиге экземпляр обслуживает только этот рынок: сторожа потоков, загрузка и суточное обновление списков инструментов (`initialize()`, `refreshAllTradeSymbols`), загрузка ступеней плеча (только у фьючерсов), опрос сводки тикеров и копирование общих рыночных данных (`shareMarketDataFrom`, включая ведомых) идут только по своему рынку; настройка тиковой сетки и шага объёма ищет символ только в своём рынке. У методов с параметром рынка значение по умолчанию — рынок экземпляра (у совмещённого вида — фьючерсы, как раньше): `getClient`, `getStreamClient`, `getTicker`, `refreshTicker`, `waitForTickersReady`, `resolveSymbolWithPrefix`, `findSymbolWithPrefix`, `getUserDataStreamRouter`, `isUserDataStreamConnected`, `getRateLimitState`, `subscribeOrderBook`, `unsubscribeOrderBook`, `getOrderBook`, `fetchOrderBook`, `createOrder`, `createBatchOrders` (у двух последних — поле `marketType` в параметрах заявки, оно и раньше было необязательным). Обращение к чужому рынку (методы с жёстким рынком — `resolveSpotSymbol`, `getSpotSymbols`, `getFuturesOrderRules`, `getMarkPrice` и другие; явно заданный чужой рынок; `tickerPollingConfig.marketTypeList` с чужим рынком; `shareMarketDataFrom` от главного другого рынка) бросает понятную ошибку с названием операции. Новый геттер `ExchangeConnector.marketType` (`undefined` — совмещённый вид). Поле `marketType` в `SubscribeConnectorKlinesArgs` и `ReadKlinesArgs` стало необязательным (без него — рынок экземпляра, иначе фьючерсы). У `getClient` и `getStreamClient` появился второй необязательный параметр `operation` — название операции для текста ошибки при обращении к чужому рынку (по умолчанию имя метода). Доказательство: `src/services/exchangeConnector.ts`, `tests/exchangeConnectorMarketType.test.ts`.
- **Устарело:** экземпляр без `config.marketType` (оба рынка вместе) — будет убран в следующем крупном выпуске. Обратная совместимость в этом выпуске полная: без поля поведение прежнее.
- **Зависимости:** `@solncebro/exchange-engine` нижняя граница поднята до `>=0.29.0 <1.0.0` (0.29.0 добавляет `ExchangeConfig.marketType` и экземпляр `Exchange` под один рынок); остальные не менялись.

Сборка проверена целиком (`yarn build`: lint → тесты → `tsc`) 05.12.2026: 63 набора, 976 тестов, ошибок lint и tsc нет — зелёная.

## [3.28.0] - 2026-12-01 — Скрытие секретов в журнале и обратный вызов отказа TradifiSymbolGate

- **Скрытие секретов в журнале.** Каждый логгер, созданный `createLogger` (включая общий `logger`), заменяет секреты маской `<masked>`: нижние библиотеки пишут в журнал тела запросов и ключи потоков, и секрет не должен попадать в консоль, файл и BetterStack. Объект первым аргументом (`formatters.log` → `redactSecretFields`): значение поля скрывается целиком, если имя поля — одно из `listenKey`, `signature`, `apiKey`, `api_key`, `x-mbx-apikey`, `secret`, `secretKey`, `apiSecret`, `api_secret`, `token`, `accessToken`, `refreshToken`, `authorization`, `password`, `passphrase`, `privateKey` (точное имя, регистр не важен; обход вложенных простых объектов и массивов, глубина до 6 уровней, цикл обрывается строкой `[Circular]`, объект без секретов возвращается той же ссылкой). Каждый строковый аргумент вызова (`hooks.logMethod` → `redactSecretText`): значение после `имя: значение` и `имя=значение` из того же списка имён (например `signature=` в строке запроса) заменяется маской. Отключить скрытие нельзя. (`src/core/logRedaction.ts`, `src/core/logger.ts`)
- **Ограничение скрытия в тексте:** в строке `authorization: Bearer <токен>` скрывается только слово `Bearer`, сам токен остаётся; как поле объекта `authorization` скрывается целиком. Секрет в тексте без имени из списка не находится. `redactSecretFields` и `redactSecretText` из корня пакета не экспортируются.
- **`TradifiSymbolGate`: необязательный обратный вызов `onSymbolBlocked`.** `new TradifiSymbolGate({ connector, shouldAllowTradifi?, onSymbolBlocked? })`. Вызывается из `classify(symbol)` один раз на каждый свежий отрицательный вердикт (после перезагрузки универса символ всё ещё не разрешён) с аргументом `SymbolBlockedArgs` `{ symbol, reason, untilMs }`: `reason` — `'outside the tradable universe (TradFi or unlisted)'`, `untilMs` — время в мс, до которого отказ помнится. Повторный `classify` того же символа в пределах срока вердикт не повторяет и обратный вызов не вызывает. Не задан — поведение прежнее, запись `warn` в журнал остаётся. Обратно совместимо. (`src/services/tradifiSymbolGate.ts`, `src/services/tradifiSymbolGate.types.ts`)
- **Тип `SymbolBlockedArgs`** экспортируется из корня пакета. (`src/index.ts`)
- **Зависимости:** `@solncebro/exchange-engine` нижняя граница поднята до `>=0.28.1 <1.0.0` (0.28.1 убирает ключ потока `listenKey` из строки журнала подключения); остальные не менялись.

Сборка проверена целиком (`yarn build`: lint → тесты → `tsc`) 01.12.2026: 62 набора, 961 тест, ошибок lint и tsc нет — зелёная.

## [3.27.0] - 2026-11-27 — Подписка на клайны одной монеты через единую дверь коннектора

- **`ExchangeConnector.subscribeKlines(args)` / `unsubscribeKlines(args)`** — подписка и отписка клайнов одной монеты через коннектор. Аргумент — `SubscribeConnectorKlinesArgs`: `symbol`, `interval`, `handler` (как у `SubscribeKlinesArgs`) плюс `marketType`. Вызов идёт через прокси-клиент рынка (`getStreamClient`), поэтому сторож клайнов видит подписку и следит за её здоровьем; обращение к сырому клиенту его обходит. Отписка принимает те же `symbol`, `interval`, `handler`, с которыми подписывались. Дополнение, ломающих изменений нет. (`src/services/exchangeConnector.ts`, `tests/exchangeConnectorKlines.test.ts`)
- **Тип `SubscribeConnectorKlinesArgs`** экспортируется из корня пакета. (`src/index.ts`)
- **Зависимости не менялись:** `@solncebro/exchange-engine` по-прежнему `>=0.28.0 <1.0.0`.

Сборка проверена целиком (`yarn build`: lint → тесты → `tsc`) 27.11.2026: 61 набор, 948 тестов, ошибок lint и tsc нет — зелёная.

## [3.26.0] - 2026-11-17 — Выключаемый общий опрос тикеров и чтение одного тикера

- **`TickerPollingConfig` — девятый параметр конструктора `ExchangeConnector`** (необязательный): `{ isEnabled?, marketTypeList? }`. Умолчание — как раньше: опрос включён, рынки `[Futures, Spot]`, поведение прежних потребителей не меняется. `marketTypeList` сужает опрос до перечисленных рынков; `isEnabled: false` — ни первого запроса, ни таймера. `waitForTickersReady` для рынка, которого общий опрос не ведёт (выключен или рынка нет в списке), сразу возвращает `false`, не дожидаясь срока. Ведомый коннектор (`shareMarketDataFrom`) по-прежнему сам не опрашивает.
- **`ExchangeConnector.refreshTicker(symbol, marketType): Promise<Ticker | null>`** — читает один тикер (`fetchTicker` клиента биржи) и кладёт в тот же кэш тем же ключом, что общий опрос, поэтому `getTicker` его видит. Символ, обновлённый (одиночным чтением или общим опросом) меньше 5 с назад, отдаётся из кэша без запроса; одновременные вызовы по одному символу делят один запрос; у ведомого коннектора вызов уходит основному. Не бросает: при отказе — `warn` с `errorText` и возврат того, что лежит в кэше (может быть `null`). `fetchTicker` есть у фьючерсов Binance и Bybit; на остальных рынках биржа-клиент отвечает отказом, и вызов вернёт кэш.
- **`resolveFuturesSymbol` / `resolveSpotSymbol` ищут и по списку инструментов.** Если монеты нет в кэше тикеров (опрос выключен или монета ещё не опрошена), те же кандидаты в том же порядке — как есть, приставка 10…1000000, множитель после основы (`SHIB1000USDT`) — проверяются по `tradeSymbols` рынка (список грузится при запуске и обновляется раз в сутки). Монета, найденная в кэше, находится так же, как раньше. Пример: опрос выключен, кэш пуст, в инструментах `1000PEPEUSDT` — «PEPE» даёт `1000PEPEUSDT`.
- **`OrderResult.responseData.timestamp` — время приёма заявки самой биржей** (мс) для одиночного и пакетного `createOrder`. Берётся из `updatedTimestamp` заказа, который вернул exchange-engine (Binance: `updateTime` ответа на новую заявку); нет значения или оно не конечное положительное число — поле не заполняется, локальные часы не подставляются. У Bybit поле пока не заполняется: exchange-engine кладёт в результат создания собственные часы.
- **Зависимость:** `@solncebro/exchange-engine` `>=0.28.0 <1.0.0` (метод `fetchTicker`).
- **`readPriceTickSize(symbol): number | null` и `createPriceTickSnapper(readTickSize)`** — шаг цены установленной тиковой сетки (`null`: сетки нет или символ неизвестен) и снаппер, который округляет по такому шагу той же `roundToStep` из exchange-engine, что стоит в конце `priceToPrecision` (символ без шага возвращается как есть). Вместе дают рабочему потоку ту же сетку без копии математики: шаги читаются в основном потоке, снаппер собирается в потоке. `ExchangeConnector.initialize()` ставит источник шага (`configurePriceTickSizeReader`) сразу после снаппера, `configurePriceTickSnapper` сбрасывает прежний источник шага; сам коннектор по-прежнему вызывает `priceToPrecision`. Нужна exchange-engine с экспортом `roundToStep` из корня (выпуск 0.28.0). (`src/utils/priceFormat.ts`, `src/services/exchangeConnector.ts`, `tests/priceTickSnapperFactory.test.ts`)
- **`roundToStep` реэкспортируется из основного и `exchange`-входов** (вместе с типом `StepRounding`, который отдаёт `export type *`): потребителям trade-engine округление по шагу доступно без прямого импорта exchange-engine. (`src/index.ts`, `src/exchange.ts`)
- **`refreshTicker(symbol, marketType, options?)` — строгое чтение.** `options.shouldServeCacheOnFailure: false`: при отказе запроса вызов возвращает `null`, а не кэш (кэш может быть ценой общего опроса возрастом до 30 с; время тикера свежесть не доказывает — у Binance это закрытие 24-часового окна, у Bybit время ответа). Без опции поведение прежнее. Одновременные вызовы по символу по-прежнему делят один запрос; у ведомого коннектора опции уходят основному. (`src/services/exchangeConnector.ts`)
- **`SetLeverageArgs.timeoutMs` и `DeadlineExceededError`.** Необязательный срок на всю операцию `PositionManager.setLeverage` (ожидание за другими плечами и входами символа, очередь записи, попытки, паузы `Retry-After`). По истечении — `DeadlineExceededError` (исход неизвестен: биржа могла применить запрос), очередь символа освобождается в срок, запрос обрывается сигналом отмены; поздний ответ только пишется в журнал. Без `timeoutMs` поведение прежнее. `OperationDeadline` — общий помощник срока (`race`, `signal`, `dispose`). (`src/core/positionManager.ts`, `src/utils/operationDeadline.ts`)
- **`withRetryOn429`: необязательный `signal`.** После срабатывания ни попытка, ни пауза не начинаются, идущая пауза `Retry-After` обрывается, цикл бросает `signal.reason`. (`src/core/withRetryOn429.ts`)
- **Зависимость:** сигнал отмены у записей использует `SetLeverageOptions.signal` exchange-engine (0.28.0 — тот же выпуск, что несёт `roundToStep`).
- **`readOpenConditionalOrderList({ symbol })` и `readOpenOrderList({ symbol, marketType })` спрашивают биржу по инструменту.** Прежде условные заявки читались по всему счёту, а символ отбирался в библиотеке; теперь `symbol` передаётся в `fetchOpenConditionalOrders(settleCoin, symbol)`, и биржа отдаёт только заявки этого инструмента (один запрос по монете). Без `symbol` чтение всего счёта прежнее; `readOpenPlainOrderList` не менялся. Доказательство: `src/core/positionManager.ts:1036`, `src/core/positionManager.ts:1166`.
- **Зависимость:** необязательный инструмент у `fetchOpenConditionalOrders` — `@solncebro/exchange-engine` 0.28.0.

Сборка проверена целиком (`yarn build`: lint → тесты → `tsc`) на exchange-engine 0.28.0 из npm 24.11.2026: 60 наборов, 943 теста, ошибок lint и tsc нет — зелёная, включая пункты подраздела «Дополнение» ниже.

### Дополнение к 3.26.0

Сборка выше прогнана уже с этими пунктами.

- **ЛОМАЮЩЕЕ ИЗМЕНЕНИЕ: `PositionManager.cancelOrder` возвращает `CancelOrderResult` `{ orderId, isCancelled: true, filledAmount: number | null }`, а не `Order`.** Результат — ответ биржи на саму отмену, заявка после отмены не перечитывается (так же устроен `ExchangeClient.cancelOrder` exchange-engine). `filledAmount` — исполненный до снятия объём, посаженный на шаг объёма символа (`snapAmountToStep`); `null` — биржа его в ответе на отмену не даёт (условная заявка Binance, Bybit, OKX), ноль на его месте не выдумывается. Отказ, в том числе «заявки уже нет» (Binance −2011, Bybit 110001), бросается ошибкой с кодом биржи, поэтому вернувшийся исход всегда значит «снята». Тип `CancelOrderResult` объявлен в exchange-engine 0.28.0 и отдаётся из trade-engine сквозным `export type *` (`src/types/index.ts`). Потребителям, читавшим из результата поля `Order`, нужно перейти на `orderId`/`isCancelled`/`filledAmount` или перечитать заявку через `readOrder`.
- **`OrderResult.responseData.amount` и `responseData.status` — принятый биржей объём и состояние заявки из её ответа на постановку** (одиночный и пакетный `createOrder`). Берутся из `Order.acceptedAmount`/`acceptedStatus` exchange-engine: Binance урезает закрывающую заявку больше позиции уже в ответе на постановку, условный стоп — нет. Где биржа отвечает одним номером (Bybit, OKX), полей нет — `amount` там не равен запрошенному и не подставляется. (`src/services/exchangeConnector.ts`, `readAcceptedPlacement`)
- **`PositionManager.readPositionStateByDirection({ symbol, marketType })` → `{ long, short }`** — обе стороны монеты одним чтением списка позиций (`fetchPositionList(symbol)`) вместо двух чтений `readPositionState`; каждая сторона классифицируется теми же правилами, что и у `readPositionState`. Только фьючерсы (иначе отказ); при отказе чтения обе стороны — `absent`/`unconfirmed` с `reason: 'fetch_error'`, отказ не выдаётся за «позиции нет». Типы `ReadPositionStateByDirectionArgs`, `PositionStateByDirection`.
- **`readPositionState`: одностороннее место Binance определяет сторону по направлению.** В одностороннем режиме Binance отдаёт единственную позицию со стороной `both` и направлением отдельно; позиция с ненулевым объёмом и направлением, противоположным запрошенному, теперь `ambiguous` с `reason: 'side_mismatch'` — так же, как у Bybit, где противоположная сторона приходит как `Sell`/`Buy`.
- **`readPositionLeverage(symbol)` на Bybit читает плечо** (`fetchPositionLeverage` exchange-engine: список позиций монеты; `null` при пустом списке, пустом значении портфельной маржи или разном плече ячеек). Прежде у Bybit метод всегда возвращал `null`.
- **`readOpenOrderList({ symbol, marketType })` и `readOpenConditionalOrderList({ symbol })` по монете** (пункт выше про запросы по инструменту) опираются на то, что обычный список Bybit теперь содержит только обычные заявки (`orderFilter=Order`, exchange-engine); слияние с условными по номеру заявки сохранено.
- **Зависимость: требуется exchange-engine с этими изменениями** (`CancelOrderResult` у `cancelOrder`, `Order.acceptedAmount`/`acceptedStatus`, чтение плеча и листания Bybit, `orderFilter=Order` в списке обычных заявок) — версия 0.28.0 (выпущена в npm 24.11.2026); нижняя граница в `package.json` — `>=0.28.0 <1.0.0`.
- **`PersistentTradeJournal.flushSummaryNow` подтверждает закрытую сводку, которую уже записала и выселила из памяти пакетная отправка** (раньше возвращал отказ, и вызывающий считал закрытие незаписанным).
- **`removePaperState` и `removePaperStateConfirmed` принимают необязательное дополнительное условие удаления (`extraMatch`):** состояние возобновления удаляется только у указанного входа.

## [3.25.0] - 2026-11-09 — Чтения счёта и предполётная проверка в PositionManager, надёжный старт Firebase, журнал без перезатирания завершённых сделок

- **`PositionManager` — пакет чтений счёта без прямого обращения к клиенту биржи.** `readAccountTrades`, `readPositionLeverage`, `readIncome`, `readOrderHistory`, `readClosedPnl`, `readMarkPrice`, `readAccountBalance`, `readOpenPlainOrderList`, `readOpenConditionalOrderList`, `readOrderExecutionSummary`. Отдельно — `readFundingRateHistory`: читает включительное окно времени постранично в обе стороны (у Bybit страница новыми записями ограничена 200, у Binance — 1000 старыми), дочитывает короткую страницу до пустого ответа, снимает повторы по времени, переводит ставку в проценты. Все — путь чтения (без очереди записей), с повтором при ограничении частоты; отказ либо передаётся вызывающему, либо (где чтение оценочное) гасится в `null` с предупреждением в журнал.
- **`beforeOrder` — предполётная проверка перед отправкой заявки.** Необязательный асинхронный хук в `OpenPositionLimitArgs`, `OpenPositionMarketArgs`, `ClosePositionLimitArgs`, `ClosePositionMarketArgs`, `PlaceStopLossArgs`, `PlaceTakeProfitArgs`, `OpenPositionBatchLimitArgs`, `ClosePositionBatchLimitArgs`, `SpotMarketBuyByQuoteArgs`. Выполняется после ожидания очереди запросов, прямо перед отправкой; отказ прерывает операцию — заявка не уходит.
- **`openPositionLimitWithLeverage` + направление в `setLeverage`.** Новый метод `PositionManager.openPositionLimitWithLeverage(args: OpenPositionLimitWithLeverageArgs)` — для фьючерсов: сначала выставляет плечо с направлением сделки внутри общей для символа последовательности (сериализация через `PerKeySerializer`, которой теперь проходят и обычные `setLeverage`/`openPositionLimit`), при несовпадении подтверждённого плеча с запрошенным заявка не отправляется. `SetLeverageArgs.direction?` — плечо можно выставлять под конкретную сторону (на Bybit в изолированном двустороннем режиме сохраняет плечо встречной стороны).
- **`addIsolatedPositionMargin({ symbol, direction, amount })`.** Увеличение изолированной маржи позиции на Binance Futures; сторона выбирается по направлению в двустороннем режиме счёта, `Both` — в одностороннем. Проходит через общую очередь записи и НЕ повторяется при неизвестном исходе — потерянный ответ требует ручной сверки, а не повторной попытки.
- **Методы коннектора без сырого клиента.** `ExchangeConnector.readKlines`, `isUserDataStreamConnected`, `getRateLimitState`, `amountToFuturesPrecision`, и делегаты сайзинга `sizeFuturesOrder`/`splitFuturesOrderQty`/`assertFuturesSymbolLoaded` (та же форма аргументов, что у соответствующих утилит, без `exchangeClient` — коннектор подставляет свой futures-клиент сам). `FuturesOrderRules` дополнено полем `maxAmount`.
- **`PersistedListDocument` — версия документа и подтверждённая запись.** Новый `revision` (возрастает на каждое изменение) и `flushConfirmed(revision?)`, который отвечает `{ ok: true, revision }` только если указанная версия была действительно записана, иначе `{ ok: false, revision, reason }` с причиной отказа (`io-unavailable`, `document-unread`, `write-failed`, `revision-superseded`, `invalid-revision`). Нужен был способ знать не «отправлено ли», а «долетело ли» — раньше `flush()` не давал такой гарантии.
- **`PersistentTradeJournal` — сводка больше не перезатирается чужой устаревшей записью.** Новая стратегия сохранения: отсутствующая строка вставляется без перезаписи существующей при конфликте ключа, незавершённая обновляется только если в базе статус пуст или не терминальный (проверка на сервере), завершённая по-прежнему допускает явную правку. `reconcileSheetsFromSupabase` сверяет большие окна постранично (раньше рисковала молчаливо обрезаться лимитом страницы базы) и принимает `{ sinceMs?, isFull? }` вместо (точнее — вместе со старой) числа дней; канал Google Sheets, не подключившийся при старте, больше не остаётся выключенным навсегда — сверка сама пробует подключить его заново. `savePaperStateConfirmed`/`removePaperStateConfirmed` — те же записи бумажного состояния, но с ответом, долетели ли они до базы. `selectRows` принимает `select` (своё выражение выбора колонок Supabase). `TradeJournalSchema.sheetNumberFormatByColumn` — постоянный числовой формат колонки Google Sheets (не только дата, как раньше), и лист теперь сортируется по `sheetOrderColumn` на всю ширину строки после каждой записи.
- **Зависимость:** `@solncebro/exchange-engine` `>=0.27.0 <1.0.0`.

### Added

- `PositionManager`: `readAccountTrades`, `readPositionLeverage`, `readFundingRateHistory` (+ тип `FundingRateHistoryPercent`), `readIncome`, `readOrderHistory`, `readClosedPnl`, `readMarkPrice`, `readAccountBalance`, `readOpenPlainOrderList`, `readOpenConditionalOrderList`, `readOrderExecutionSummary`, `addIsolatedPositionMargin`, `openPositionLimitWithLeverage` (+ тип `OpenPositionLimitWithLeverageArgs`). `SetLeverageArgs.direction?`. `beforeOrder?` на девяти операциях открытия/закрытия/стоп-тейка/пакетных/спота. (`src/core/positionManager.ts`, `.types.ts`)
- `ExchangeConnector`: `readKlines` (+ тип `ReadKlinesArgs`), `isUserDataStreamConnected`, `getRateLimitState`, `amountToFuturesPrecision`, `sizeFuturesOrder`/`splitFuturesOrderQty`/`assertFuturesSymbolLoaded` (+ типы `SizeFuturesOrderArgs`/`SplitFuturesOrderQtyArgs`/`AssertFuturesSymbolLoadedArgs` в `utils/sizeOrder.types.ts`); `FuturesOrderRules.maxAmount`. (`src/services/exchangeConnector.ts`)
- `PersistedListDocument`: `revision`, `confirmedRevision`, `flushConfirmed(revision?)` (+ тип `ListDocumentFlushResult`). (`src/services/persistedListDocument.ts`, `.types.ts`)
- `FirebaseServiceBaseArgs`: `readDocument?`/`writeDocument?` — подмена чтения/записи документа своей реализацией вместо прямых вызовов Firestore. (`src/services/firebaseServiceBase.ts`, `.types.ts`)
- `PersistentTradeJournal`: `savePaperStateConfirmed`/`removePaperStateConfirmed`, `JournalSelectRowsArgs.select?`, `reconcileSheetsFromSupabase(args?: { sinceMs?, isFull? } | lookbackDays)` (+ тип `ReconcileSheetsFromSupabaseArgs`), `TradeJournalSchema.sheetNumberFormatByColumn?`. (`src/services/tradeJournal/persistentTradeJournal.ts`, `.types.ts`)
- `sheetsSync.ts`: постоянный числовой формат колонки (не только дата) и сортировка листа по колонке порядка после записи (`sortSheetData`); типы вынесены в новый `sheetsSync.types.ts`.
- `PerKeySerializer.activeKeyCount` — число ключей с работающей или ждущей задачей.

### Changed

- **`readPositionState`: проверка нулевого объёма позиции перенесена после проверок несовпадения стороны/`positionIdx`**, и для позиции с нулевым объёмом, стороной `Both` и совпавшим `positionIdx` несовпадение стороны больше не считается неоднозначным. Подтверждённое отсутствие по нулевому объёму теперь несёт время снимка в `positionUpdatedAtMs`, если биржа его дала.
- **`FirebaseServiceBase.initialize()` стал однополётным** — повторный вызов во время уже идущей инициализации получает тот же промис, а не запускает вторую параллельную загрузку и подписку; то же для повтора подключения (`retryConnection`) и его таймера.
- **`initialReadTimeoutMs` ограничивает не только первое чтение.** Раньше он ограничивал только `documentReference.get()`, и только при заданной копии на диске. Теперь — каждый шаг загрузки (чтение, запись значений по умолчанию) своим дедлайном и всю попытку, включая запись диск-копии, их суммой; срабатывает и без копии на диске, если значение задано явно.
- **Уведомления о создании документа и дозаполнении defaults при старте не ждут доставки** — медленный Telegram больше не задерживает инициализацию, которую Firestore уже подтвердил.
- **`PersistedListDocument`: единичный сбой чтения или записи пишется в журнал уровнем `warn`, не `error`** — уровень `error` наступает после 10 подряд неудач одного вида.
- Понижен уровень журнала (`info`/`warn` → `debug`) у диагностических строк `readAllPositions`, `readOrder`, `readOrderByClientOrderId`.

### Fixed

- **`reconcileSheetsFromSupabase` на большом окне больше не рискует молчаливо обрезаться лимитом страницы базы** — выборка строк для сверки стала постраничной.
- **Канал Google Sheets, не подключившийся при старте `initialize()`, не оставался выключенным навсегда** — теперь следующая сверка сама повторяет подключение.
- **Немедленная запись сводки (`flushSummaryNow`) могла пересечься с фоновым сливом или дозаписью со спула** — теперь идёт через ту же последовательную очередь.
- **Запись сводки могла перезатереть уже завершённую строку устаревшей версией** (например от другого экземпляра процесса или от слива, вклинившегося после завершения сделки) — новая строка не перезаписывает существующую при вставке, незавершённая обновляется только если в базе статус ещё не терминальный; явная правка завершённой сделки по-прежнему возможна.

Сборка проверена целиком (`yarn build`: lint → 862 теста → `tsc`) — зелёная.

## [3.24.0] - 2026-10-03 — Ступени плеча рядом со спецификациями символов, слова биржи в отказе заявки, субсчета, журнал без потерь, Telegram целиком на telegram-engine

- **Округление на сетку символа получило направление.** `snapPriceToTick(symbol, price, rounding?)` и `snapAmountToStep(symbol, amount, rounding?)` принимают `'nearest'` (по умолчанию — поведение прежнее), `'up'` (не ниже значения) и `'down'` (не выше); тип `StepRounding` доступен из этого пакета (реэкспорт из exchange-engine). Снапперы `PriceTickSnapper` и `AmountStepSnapper` получают направление третьим аргументом — снаппер, поставленный вручную через `configurePriceTickSnapper` / `configureAmountStepSnapper` (бэктест, утилиты), должен его принимать. `ExchangeConnector.initialize()` прокидывает направление в `priceToPrecision` / `amountToPrecision` клиента биржи; своей математики сетки в пакете нет. `formatPrice` и `formatAmount` по-прежнему округляют к ближайшему шагу. Без снаппера или для символа без фильтров значение возвращается как есть, при любом направлении. Нужна exchange-engine 0.26.0. Повод — rubber 01.10.2026: цена ручной заявки на продажу поднимается на сетку ВВЕРХ, чтобы заявка не встала ниже плановой цены. (`src/utils/priceFormat.ts`, `src/utils/numberFormat.ts`, `src/utils/numberFormat.types.ts`, `src/services/exchangeConnector.ts`, `tests/priceFormat.test.ts`, `tests/numberFormat.test.ts`)

- **`PersistedListDocument<TRecord>`** — список записей по ключу в памяти, фоном зеркалируемый в один документ (обычно соседний документ Firebase): документ хранит список, непрочитанный документ не переписывается, поздно прочитанный сливается с памятью (память главнее, забытое за время непрочитанности не возвращается), залп изменений схлопывается в одну запись, повтор каждые 30 с на таймере, не держащем процесс, `flush()` перед остановкой. Повод — rubber: один и тот же механизм был скопирован в две памяти (сетапы входа и последние сетапы).

- **Режим позиций фьючерсного счёта во время работы.** `PositionManager.setPositionMode({ mode })` переключает счёт между «одна позиция на символ» и хеджем (лонг и шорт одного символа одновременно) и с этого момента строит все заявки под новый режим; `PositionManager.readPositionMode()` — режим, как его сообщает биржа (`undefined` — биржа не может сказать: Bybit выводит его из позиций). `ExchangeConnector.futuresPositionMode` теперь не поле только для чтения, а геттер; `adoptFuturesPositionMode(mode)` — принять режим без обращения к бирже (например прочитанный при запуске). Повод — telegram-signals-trade: у трейдера по одной монете одновременно покупка и шорт, режим включается выключателем трейдера. Биржи отказывают в смене режима, пока на счёте есть позиция или заявка, — переключает вызывающий только на пустом счёте. Нужна exchange-engine 0.26.0 с монетой расчётов в смене режима Bybit.

- **`OrderManager.enqueueOpenPositionMarket`** — открывающая рыночная заявка с собственным номером вызывающего, в очереди позиции наравне с остальными заявками; ответ `{ isSuccess, orderId, errorText }`, отказ не бросает. Повод — вход «по рынку сейчас» у трейдера, после объявления которого цена сразу уходит.

- `readCapitalBase`: баланс субаккаунта читается только по считаемой монете (`assetList: [asset]`). Причина — единый счёт Bybit отклоняет чтение без списка монет (живой ответ 26.09.2026, ошибка 131203); нужна exchange-engine 0.26.0 с полем `assetList`.

- `FirebaseServiceBase`: параметр `wholeMapFieldList` — поля с набором элементов (например трейдеры), которые при запуске дописываются из значений по умолчанию только целиком, если поля нет, и никогда не по одному элементу. Причина: иначе элемент, удалённый пользователем, возвращался в документ при каждом перезапуске (telegram-signals-trade, удаление трейдера из бота).

Выпуск собран из нескольких поводов. Первый — AVAUSDT на Bybit 17.09.2026: потолки ступеней плеча
нужно знать до отправки заявок, а отказ биржи — читать её словами. Второй — приложение копирования
сделок из Telegram: ему нужны разбор имени монеты «как напишут», плечо, при котором ликвидация
дальше стопа, субсчета и база капитала «главный счёт + все субсчета».
Третий — обвязка, скопированная в шесть-семь приложений (чтение окружения, остановка, очереди,
журнал, Firebase), переехала сюда. Четвёртый — требование владельца: весь Telegram в этом пакете
идёт через `@solncebro/telegram-engine`, своих реализаций не остаётся.

**Порядок публикации:** сначала `@solncebro/telegram-engine` 0.6.0 и `@solncebro/exchange-engine`
0.26.0, затем этот пакет — он требует обе версии как минимальные.

### Added

- **`describeError(error)` — единственный помощник «ошибка → текст».** Экспорт из пакета
  (`src/utils/errorFormatter.utils.ts`): у `Error` берёт сообщение (пустое — `toString()`), у объекта
  с полем `message` — его, остальное приводит к строке (`null`/`undefined` → «Unknown error»).
  Причина: строчка `error instanceof Error ? error.message : String(error)` жила отдельной копией в
  каждом файле каждого приложения (в одном telegram-signals-trade — 12 копий) и десятком копий
  внутри этой библиотеки; `describeExchangeRefusal` теперь читает ошибку тем же способом и
  остаётся как имя для слов биржи. **Правило для приложений на этой версии:** своих
  `describeError` / `getErrorMessage` / встроенных `instanceof Error ? …` больше не заводить —
  импортировать `describeError` отсюда (см. `.claude/rules/code-conventions.md`).

- **Память ступеней плеча в коннекторе.** `ExchangeConnector` держит ступени плеча по символу
  (`LeverageTier` из exchange-engine 0.26.0): загружает их в `initialize()` сразу за спецификациями
  инструментов (сбой — предупреждение в лог, старт не прерывается), перечитывает тем же суточным
  пересмотром инструментов в 00:05 UTC, догружает по требованию —
  `ensureFuturesLeverageTierListLoaded(symbol, isForced)`: символ, которого не было в общем чтении
  (свежий листинг), читается один, одновременные вызывающие делят одно чтение, пустой ответ биржи
  не переспрашивается минуту, а `isForced` перечитывает и уже известный символ (для приложения,
  которому отказ биржи доказал, что таблица устарела). Чтение — `getFuturesLeverageTierList(symbol)`,
  без сети. Повод — AVAUSDT на Bybit 17.09.2026: потолок ступени при плече 5× — 5000 $, план входа —
  10000 $; приложению нужно знать потолки ДО отправки заявок, а не по отказу.
- **Коннектор без ключей не читает ступени плеча подписанным запросом.** Коннектор только для открытых
  рыночных данных (пустой ключ или пустой секрет) на бирже, где таблица ступеней отдаётся лишь с подписью
  (Binance, `/fapi/v1/leverageBracket`), общее чтение и догрузку по символу пропускает: ступеней у него нет,
  `ensureFuturesLeverageTierListLoaded` отвечает `false`, в лог — одна строка уровня отладки. Bybit и OKX отдают
  ступени без ключа и читают их как раньше. Повод — приложение копирования сигналов из Telegram: коннектор
  Binance без ключей при запуске писал ошибку 401 «API-key format invalid».
- **Символ из ввода человека или сигнала — одним вызовом.** `parseRawSymbolInput(raw)` превращает «$pepe», «#BTC»,
  « btc », «BTC/USDT», «BTCUSDT.P», «PEPE/USDT:USDT», «1000PEPE» в имя вида `PEPEUSDT` (без котировки дописывает USDT),
  а `ExchangeConnector.resolveFuturesSymbol(raw)` / `resolveSpotSymbol(raw)` доводят его до имени на бирже и отвечают
  `{ symbol, isFound }`: приставка 1000 по тикерам, множитель после основы, как у Bybit (`SHIB1000USDT`), и догрузка
  спецификации только что вышедшей монеты. Прежний `resolveSymbolWithPrefix` не менялся; рядом —
  `findSymbolWithPrefix`, который промах отдаёт как `null`, а не как исходное имя. Повод — четыре собственные копии
  разбора ввода в приложениях (volume-breaker, ma-chaser, market-data-feeder, kliner) и приложение копирования сигналов
  из Telegram, где имя монеты пишут как угодно; живая проверка на Bybit показала, что `shib` без суффиксного поиска
  не находился вовсе.
- **`ExchangeConnector.waitForTickersReady(timeoutMs)`.** `initialize()` запускает кэш тикеров без ожидания, поэтому
  поиск приставки сразу после старта смотрел в пустой кэш и не находил `1000PEPEUSDT`. Метод ждёт первый снимок
  (по умолчанию до 30 с), никогда не бросает и отвечает `false`, если снимок не пришёл; `resolveFuturesSymbol` ждёт сам.
- **Плечо, при котором ликвидация дальше стопа.** `computeMaxLeverageBeforeStop` — наибольшее целое плечо, при котором
  цена ликвидации изолированной позиции лежит за стопом с запасом в процентах; обслуживающая маржа — числом в процентах
  или по ступеням плеча символа (ступень выбирается по размеру позиции, её потолок плеча соблюдается).
  `estimateIsolatedLiquidationPrice` — сама формула (опубликованные формулы Binance и Bybit для изолированной маржи;
  что приближено — в комментарии). `resolveEntryLeverage` — итоговое плечо входа: плечо сигнала или по умолчанию →
  сторож стопа → `fitLeverage` по потолкам ступеней, с причиной. Повод — правило копирования сделок: плечо сигнала
  или 5, но ликвидация обязана наступать после стоп-лосса.
- **`fitLeverage` в библиотеке** (перенос из rubber вместе с тестами): плечо, при котором потолок ступени вмещает весь
  план входа, с понижением по свободной марже. Нужен не только rubber — любому приложению с входом крупнее первой ступени.
- **Баланс счёта одной функцией.** `readAccountBalance(connector.futures)` → всего / свободно / занято в долларах
  (занятая маржа читается у биржи, не вычитается), `readFreeMarginUsd`, `readSpotQuoteBalance({ client: connector.spot })`
  — монета расчёта спота. Непрочитанный баланс — `null`, а не ноль. Перенос из rubber.
- **`computeBreakevenWithFees(avgEntry, feePercent, direction)`** — безубыток с комиссией входа и выхода, комиссия в
  процентах. Перенос из volume-breaker, где функция была закрыта внутри стратегии.
- **Срок действия лимитной заявки.** `OrderParams.timeInForce` и одноимённое поле у `openPositionLimit`,
  `closePositionLimit`, `openPositionBatchLimit`, `closePositionBatchLimit`, `OrderManager.enqueueCreateLimitOrder` и
  `enqueueMoveLimitOrder` — например `PostOnly`, «только в стакан». Не задано — как раньше «до отмены»; рыночная
  заявка всегда «исполнить и отменить остаток». `isPostOnlyRejection({ errorCode, rejectReason })` узнаёт отказ
  «заявка встала бы по рынку»: Binance фьючерсы — код -5022, Bybit — причина `EC_PostOnlyWillTakeLiquidity` в потоке
  заявок (оба по официальной документации).
- **Закрывающая лимитка в очереди заявок.** `OrderManager.enqueueCreateLimitOrder` / `enqueueMoveLimitOrder` получили
  `isReduceOnly` (заявка только уменьшает позицию, `direction` — направление ПОЗИЦИИ) и отдают `errorCode` отказа
  биржи. Повод — приложению копирования сделок нужны закрывающие лимитки (тейки) через ту же очередь.
- **`UserDataStreamRouter` — один личный поток счёта на всех потребителей.** Нижняя библиотека держит один набор
  обработчиков на клиента; второй потребитель вытеснял первого. Роутер подключается один раз
  (`connector.getUserDataStreamRouter()`), раздаёт события заявок, позиций и баланса всем подписчикам, ошибка одного
  (в том числе отказ его обещания) не мешает остальным, а об обрыве и возврате потока сообщает событиями
  `onConnectionLost` / `onConnectionRestored` / `onResyncRequired` (события за время обрыва потеряны — перечитать
  состояние). Обрыв и возврат приходят от exchange-engine 0.26.0; роутер описан её собственными типами.
- **Общие рыночные данные для главного счёта и субсчетов.** `connector.shareMarketDataFrom(primary)` до `initialize()`:
  коннектор той же биржи и того же режима (демо/боевой) берёт у главного список инструментов, тикеры и ступени плеча,
  а не грузит их сам. Пять коннекторов одной биржи раньше читали всё это пять раз, тикеры — каждые 30 секунд.
  Заявки, позиции, баланс, плечо, очередь записи и личный поток остаются у каждого счёта свои. Без вызова поведение
  прежнее. Живая проверка на Bybit: ведомый коннектор стартовал за 1 мс, ни одного собственного чтения, 891 символ
  как у главного.
- **Субсчета через библиотеку.** `connector.subAccounts` (`SubAccountGateway`) — операции ключа главного счёта:
  `listSubAccounts()`, `transferToSubAccount(...)` / `transferFromSubAccount(...)` с номером перевода вызывающего
  (`transferId`, UUID годится обеим биржам), `fetchTransferStatus(...)`, `fetchSubAccountBalanceList(...)`. Ответ —
  результат с `isSuccess`, отказ несёт слова биржи в `errorText` и код в `errorCode`, ничего не бросается. Перевод
  библиотека не повторяет никогда: потерянный ответ не говорит, ушли ли деньги, — вызывающий спрашивает состояние
  по тому же номеру. В демо-режиме и на OKX нижняя библиотека отказывает без выхода в сеть — такой отказ помечен
  `isNotSupported: true`. Перечисления `WalletTypeEnum`, `SubAccountStatusEnum`, `SubAccountTransferDirectionEnum`,
  `SubAccountTransferStatusEnum` и все типы подсчётов отдаются из этого пакета. `readCapitalBase({ masterClient,
  subAccountGateway, subAccountIdList })` — «база капитала = главный счёт + все субсчета»: реализованный (кошельковый,
  без плавающего результата) остаток USDT, сложенный по всем счетам; если хоть один счёт не прочитан, итог `null`, а
  не заниженная сумма. Повод — приложению копирования сделок нельзя обращаться к exchange-engine напрямую, а субсчета
  появились только там.
- **Журнал сделок больше не теряет строки при сбое базы и перезапуске.** Новый необязательный параметр
  `PersistentTradeJournalConfig.spoolFilePath`: всё, что Supabase не принял после всех повторов — и сводки, и
  события, — дописывается в файл на диске (одна запись на строку) и досылается при `initialize()` и после
  следующего удачного слива. Повторная досылка безопасна: сводки перезаписываются по ключу (свежая версия из
  памяти всегда важнее копии с диска), события, уже лежащие в базе (тот же ключ сделки и тот же номер по порядку),
  пропускаются. Файл только дописывается и удаляется лишь после подтверждения базой; частичный успех
  переписывает его через временный файл и переименование. После перезапуска счётчики номеров событий продолжаются
  с файла, а `rehydrateSummaries` берёт из файла более новую версию сводки. Без параметра — всё как раньше.
  Повод — раньше при окончательном сбое записи события выбрасывались (так было задумано, чтобы очередь не росла
  бесконечно), а всё несохранённое жило только в памяти и пропадало при падении процесса; приложению нужно
  «никогда не терять данные» через перезапуски, обрывы сети и сбои Supabase.
- **Именованные листы Google Sheets.** `PersistentTradeJournalConfig.sheetTargetList` — список
  `{ sheetName, shouldIncludeRow(row) }` (тип `JournalSheetTarget`): живое зеркало, сверка и полная
  перезапись пишут каждую строку во все листы, которым она подходит («Сделки» — все строки, лист на каждого
  трейдера — его строки); недостающий лист создаётся с заголовком. `journal.replaceNamedSheet(sheetName, rowList)`
  и отдельная `replaceSheetValues(...)` целиком переписывают лист готовой таблицей — для «Сводки». Без списка
  листов — прежняя запись в первый лист. Повод — зеркало умело писать только в первый лист книги.
- **Supabase: общий клиент и загрузка файлов.** `createSupabaseServiceClient({ url, serviceKey })` — тот же
  способ создания клиента, что внутри журнала (журнал теперь им и пользуется), `journal.getSupabaseClient()`
  отдаёт уже созданный клиент. `uploadFileToStorage({ client, bucket, path, content, contentType, isUpsert,
  signedUrlExpiresInSeconds? })` кладёт файл (картинку сделки) в Supabase Storage с повтором через
  `withResultRetry` и возвращает путь, публичную и, по просьбе, подписанную ссылку; ошибка не бросается, а
  приходит полем `errorText`. Повод — картинки сделок хранятся в Supabase Storage, а клиент журнала был закрыт.
- **Firebase: подписка сама поднимается, настройки переживают недоступность Firestore.** В `FirebaseServiceBase`
  (все новые параметры необязательны, прежний вызов конструктора работает):
  - ошибка живой подписки больше не убивает её навсегда: подписка переоткрывается с растущей паузой
    (`resubscribeInitialDelayMs` / `resubscribeMaxDelayMs`, 1 с → 60 с);
  - сторож снимка `snapshotWatchdogIntervalMs` (по умолчанию выключен): периодически перечитывает документ и
    сравнивает с копией в памяти; при расхождении чинит копию, шлёт `dataChanged` и `snapshotDiverged`,
    переоткрывает подписку и один раз на эпизод присылает уведомление (перенесено из ma-chaser, починка кэша —
    как в kliner); публичный `checkSnapshotFreshness()` для проверки по требованию;
  - `snapshotCacheFilePath`: последняя хорошая копия документа на диске; если Firestore недоступен при старте,
    сервис стартует с неё (событие `startedFromDiskCopy`, уведомление с временем копии) вместо падения и
    продолжает пытаться подключиться (`connectionRetryIntervalMs`, 30 с); первое чтение ограничено
    `initialReadTimeoutMs` (30 с), только когда копия на диске задана;
  - события `connectionLost` / `connectionRestored` и `isConnected()`; имена событий — `FIREBASE_SERVICE_EVENT`;
  - записанное через `updateData` значение видно в `getData()` сразу, не дожидаясь эха Firestore
    (`isWriteVisibleImmediately`, по умолчанию включено; `pendingWriteMaxAgeMs`, 15 с) — перенесено из rubber и
    доработано для вложенных настроек (слияние по пути, а не замена целой ветки);
  - соседние документы `readSiblingDocument(name)` / `writeSiblingDocument(name, data)` (из rubber);
  - карта элементов внутри документа: `setMapItem(location, itemId, value)`, `updateMapItem(location, itemId,
    partial)`, `removeMapItem(location, itemId)` (из ma-chaser saveChaser/updateChaser/removeChaser); `location` —
    поле этого документа (путь через точку) или `{ siblingDocumentName, mapField? }`; ключи пишутся через
    `FieldPath`, поэтому точка в идентификаторе элемента не ломает путь;
  - `telegramNotifier` стал необязательным: вместо него можно передать `onNotify` / `onError`; без обоих
    уведомления идут в журнал логов.
  Повод — ни одна библиотека этого не умела, каждое приложение (rubber, ma-chaser, kliner) держало свою копию,
  а мёртвая подписка оставляла бота на устаревших настройках до перезапуска.
- **Общая обвязка приложений (была скопирована в 6–7 приложений).**
  - `src/core/envReaders.ts`: `readPositiveNumber`, `readOptionalString`, `readEnum`, `readBoolean`,
    `parseChatIdList` — неверное значение переменной окружения останавливает запуск, а не подменяется
    значением по умолчанию (из rubber `config/env.ts`);
  - `src/utils/gracefulShutdown.ts`: `createGracefulShutdownHandler({ stepList, exit?, log?, exitCode?,
    forcedExitTimeoutMs?, forcedExitCode? })` — шаги по порядку, у каждого свой потолок времени, сбой шага не
    мешает следующим, повторный сигнал не запускает остановку второй раз, общий потолок принудительно
    завершает процесс (kliner + rubber); `registerShutdownSignals(handler, signalList?)` — SIGINT/SIGTERM по
    одному разу; `installProcessErrorGuards({ onError? })` — перехват `unhandledRejection` /
    `uncaughtException` с записью в лог, процесс живёт дальше (из rubber);
  - `src/utils/sequentialQueue.ts`: `createSequentialQueue({ label, logger?, beforeTask?, slowTaskLogMs? })` —
    фоновая очередь «сообщить и записать» строго по порядку (из rubber);
  - `src/utils/alignedScheduler.ts`: `startAlignedScheduler(...)` и `millisecondsUntilNextAlignedTick(...)` —
    запуск по сетке настенных часов (:29:30, :59:30) без двойного срабатывания на одной отметке (из rubber);
    `errorHandler` теперь необязателен.
- **Нарезка объёма стакана — для обеих сторон.** `sliceBookVolumeWithinBand({ side, levelList, referencePrice, bandPercent, remainingQty })`
  (`side: 'ask' | 'bid'`, тип `OrderBookSide`) берёт объём стороны продавцов вверх или стороны покупателей вниз от лучшей цены
  в пределах полосы от опорной цены; результат `BookVolumeSlice` (`bestPrice` вместо `bestAskPrice`). Прежняя
  `sliceAskVolumeWithinBand` осталась тонкой обёрткой над ней с тем же именем и формой ответа. Повод — правило владельца
  25.09.2026: всё, что лежит в библиотеке, универсально, односторонних функций нет.
- **Чтение открытых заявок и заявки по своему номеру в `PositionManager`.** Приложение, которое пишет
  свой номер заявки в собственное хранилище ДО отправки на биржу, обязано после потерянного ответа
  или перезапуска найти заявку по этому номеру и увидеть все открытые заявки, включая условные
  (стопы/тейки) — без прямого обращения к `exchange-engine`. `readOpenOrderList({ symbol, marketType })`
  на futures параллельно читает `fetchOpenOrders` и `fetchOpenConditionalOrders('USDT')` (Binance держит
  условные заявки отдельно от обычного списка, у Bybit обычный список их может уже содержать) и
  сводит результат, отбрасывая повтор по `order.id`; на spot — только `fetchOpenOrders`. Отказ чтения —
  предупреждение в лог и повторный выброс исключения (пустой список от отказа нельзя принимать за
  «заявок нет»). `readOrder({ symbol, marketType, orderId })` и
  `readOrderByClientOrderId({ symbol, marketType, clientOrderId })` — точечное чтение одной заявки, тем же
  правилом (отказ — предупреждение и повторный выброс).
- **`readFeeRate({ symbol, marketType })` в `PositionManager`.** Комиссия мейкера/тейкера — всегда в
  ПРОЦЕНТАХ (`{ makerPercent, takerPercent }`), не в долях: `exchange-engine` отдаёт `makerRate`/`takerRate`
  долями (0.0002 = 0.02 %), здесь они переводятся один раз. Пустой список или нечисловой результат —
  `null`; отказ чтения — предупреждение в лог и `null` (не выброс: комиссия — оценка для расчёта, а не
  чтение, без которого нельзя продолжать, и вызывающий обязан уметь подставить значение по умолчанию).
- **Явный `clientOrderId` в `OrderManager`.** `CreateLimitOrderArgs`, `ReplaceStopLossArgs`,
  `EnqueueClosePositionMarketArgs` принимают необязательный `clientOrderId` — свой номер заявки,
  записанный в хранилище приложения ДО отправки, чтобы потерянный ответ биржи можно было потом
  найти по этому номеру. Задан — используется как есть; не задан — у лимитных и рыночных заявок номера
  нет (как раньше), у стопа (`enqueueReplaceStopLoss`) по-прежнему подставляется номер, собранный из
  `orderLinkIdPrefix`.
- **`ExchangeConnector.getFuturesOrderRules(symbol)`.** Сетка цены/объёма и пороги размера заявки
  (`{ symbol, tickSize, stepSize, minAmount, minNotionalUsd }`) для приложения, которое считает точку
  безубыточности с поправкой на комиссию (округление ОТ убыточной стороны) и делит объём на лоты биржи —
  без прямого обращения к клиенту `exchange-engine`. Читает тот же кеш `tradeSymbols`, что и
  `installPriceTickSnapper`/`installAmountStepSnapper`; `null`, когда спецификация символа не загружена
  (вызывающий грузит её заранее через `ensureFuturesTradeSymbolLoaded`).

### Changed

- **Пустой `LOG_LEVEL=` больше не роняет запуск.** `createLogger` берёт уровень по умолчанию (`info`), если строка в `.env` пустая: pino не принимает пустой уровень, и приложение копирования сделок падало при старте из-за строки-заготовки в `.env` (25.09.2026).

- **Текст отказа заявки — слова биржи как есть.** `errorText` отвергнутой заявки строился как
  строка лога: приставка «Failed to create order:» и код дважды выталкивали настоящую причину из
  виду (AVAUSDT на Bybit 17.09.2026 — код 110090 о ступени риска был прочитан как нехватка маржи).
  Теперь `errorText` несёт сообщение биржи целиком (`describeExchangeRefusal`), код едет в
  `errorCode`; строка лога не менялась.
- **Сливы журнала идут строго по одному.** Слив по таймеру, слив при остановке и досылка с диска больше не
  пересекаются во времени. Повод — досылка читает файл, пишет и удаляет его; запись, вклинившаяся между чтением
  и удалением, пропала бы.
- **Telegram — целиком на `@solncebro/telegram-engine`.** Своих реализаций Telegram в пакете не осталось:
  - `TelegramNotifier`: доступ к командам решает связка `createAccessControl` + `createAccessGuard` (только
    перечисленные чаты; чужой чат теперь один раз пишется в лог предупреждением), рассылка идёт через
    `createReporter` поверх рассыльщика, остановка — через `stop()` экземпляра `createBot`. Внешний вид и поведение
    для приложений прежние: те же методы, команда регистрируется сразу при `registerCommand` (порядок относительно
    обработчиков приложения не меняется), меню команд публикуется в `start()`, запуск опроса с отбрасыванием
    накопившихся обновлений, те же тексты «❌ Command … failed» и «❌ APPLICATION ERROR». Единственное отличие:
    `stop()` бота, который не запускался, больше не бросает исключение, а пишет предупреждение в лог.
    `registerBotCommands` не используется намеренно: он регистрирует весь список разом и заменяет обработчик
    `bot.catch`, которым `createBot` не даёт одному упавшему обработчику остановить опрос.
  - `TelegramCommandHandler`: разбор «да/нет» — `parseYesNoArgument`, проверка числа — `validatePositiveNumber`,
    имя команды из ключа — `buildCommandNameFromKey`. `getCommandFromKey` оставлен для совместимости и отдаёт
    работу `buildCommandNameFromKey`.
  - `TelegramMessageListener` — тонкая обёртка над `createUserClient` с прежним конструктором, методами и
    событиями; помечен устаревшим. Части альбома по-прежнему приходят каждая отдельным сообщением; добавились
    сторож связи клиента и понятные тексты ошибок входа.
  - `GenericPnlMonitor`: проверка чата — `createAccessGuard`.
  - Прямых импортов `telegraf` и `telegram` в пакете нет, типы `Context` / `Telegraf` берутся из
    `@solncebro/telegram-engine`; обе библиотеки удалены из зависимостей пакета (приходят через telegram-engine).
- **Зависимости:** `@solncebro/exchange-engine` `>=0.26.0 <1.0.0` (субсчета, обрыв и возврат личного потока,
  ступени плеча), `@solncebro/telegram-engine` `>=0.6.0 <1.0.0` (клиент пользователя, сторож доступа, разбор
  аргументов команд).

### Migration (для потребителей)

| Было | Стало | Что сделать |
|---|---|---|
| приложение получало `telegraf` / `telegram` через этот пакет | обе библиотеки приходят через `@solncebro/telegram-engine` | если приложение само импортирует `telegraf` или `telegram` — объявить их в своём `package.json` или брать `Context` / `Telegraf` / `Markup` из `@solncebro/telegram-engine` |
| `new TelegramMessageListener({ apiId, apiHash, appSession })` | работает как раньше, помечен устаревшим | новые приложения — `createUserClient` из `@solncebro/telegram-engine` (альбомы, правки, удаления, история, приглашения, сторож связи) |
| `getCommandFromKey(key)` | работает как раньше | можно перейти на `buildCommandNameFromKey` из `@solncebro/telegram-engine` |
| подсчёты через `@solncebro/exchange-engine` напрямую | `connector.subAccounts`, `readCapitalBase` | прямой импорт нижней библиотеки запрещён — только через этот пакет |
| свои копии разбора символа, чтения окружения, остановки, очередей, сетки часов, чтения баланса | функции этого пакета (см. Added) | удалить локальные копии, переключить импорты |
| `notifier.stop()` у бота, который не запускался, бросал исключение | пишет предупреждение в лог | ничего |

## [3.23.0] - 2026-09-14 — Числа только через форматтер, поддержка OKX, суточное обновление инструментов

Три независимых повода в одном выпуске. Главный — тревога rubber по PROMUSDT 11.08.2026 и её
повторения: сырые числа с хвостом плавающей точки утекали в Telegram и журнал не только как цена
(это уже закрывал `formatPrice`), но и как объём в USDT, маржа, количество контрактов, процент —
их этот форматтер не касался. Второй — OKX: нижняя библиотека связи её уже понимает, но в этом
пакете биржа ни разу не была протестирована и задокументирована как полноценно поддерживаемая —
теперь есть живые проверки, юнит-тесты и раздел про её особенности. Третий — процесс, живущий
неделями, никогда не узнавал о монете, вышедшей на биржу после его запуска.

### Added

- **`src/utils/numberFormat.ts`** (реэкспортируется из пакета) — тот же принцип, что у
  `formatPrice`, но для любого вычисленного числа: `formatAmount(symbol, amount)` /
  `snapAmountToStep(symbol, amount)` — количество контрактов на шаге количества символа,
  `formatUsdAmount(value)` / `roundUsdAmount(value)` — суммы USDT не точнее цента,
  `formatPercent(value, maxDigits?)` / `roundPercent(value, maxDigits?)` — проценты. Источник
  шага количества подключается сам в `ExchangeConnector.initialize()` (тем же путём, что и
  тиковая сетка цены); без коннектора — `configureAmountStepSnapper(...)` вручную.
- **Стакан OKX.** `OrderBookTracker` открывает канал `books` на глубину 400 — у OKX между 5 и 400
  уровнями ничего нет, а пяти не хватает, чтобы ответить на вопрос «сколько поместится в полосе по
  цене» (`sliceAskVolumeWithinBand`); любая другая запрошенная глубина всё равно уедет на `books`,
  только поток предупредит, что число проигнорировано. Реэкспортирован
  `parseOkxOrderbookRawFrame` (пара к уже реэкспортированному `parseBybitOrderbookRawFrame`).
- **OKX — протестированная и задокументированная биржа, а не молчаливая совместимость через
  нижнюю библиотеку.** Юнит-тесты закрывают то, что раньше проверялось только руками:
  `PositionManager` на OKX сам выбирает `quoteOrderQty` без `marketUnit` для рыночной покупки на
  споте и сам не шлёт `reduceOnly` вместе со стороной позиции в двустороннем режиме (это решает
  клиент нижней библиотеки, спросив у счёта его настоящий режим), а
  `ExchangeConnector.getFuturesSymbols`/`getSpotSymbols` отдают имена символов OKX как есть, не
  пропуская их через `normalizeSymbol` (в отличие от Bybit) — у OKX приставок в имени нет вовсе,
  множитель лежит отдельным полем контракта.
- **`tests/integration/` — живая проверка на демо-счетах впервые в этом пакете.**
  `binance.test.ts` (16 проверок), `bybit.test.ts` (16), `okx.test.ts` (17) — каждый набор
  проверяет блок `ExchangeConnector` (тикер, разрешение символа, плечо, режим маржи, заявки,
  позиция, стакан) и блок `PositionManager` (чтение позиций, плечо, открытие и закрытие рыночной
  заявкой). Общий хелпер `testnet.helpers.ts`: `createDemoConnector` спрашивает у счёта его
  настоящий режим позиций и собирает коннектор под ответ — иначе счёт в режиме «лонг и шорт»
  отвергает заявку без стороны позиции. Команды `yarn test:integration[:binance|:bybit|:okx]` идут
  через `scripts/runIntegrationJest.js`, который перед прогоном чистит proxy-переменные окружения
  (`HTTP_PROXY` и подобные) — иначе запросы к биржам уходят через локальный прокси песочницы и
  получают `403`. Заявки на демо-счёте ставятся примерно на 100 USDT и закрываются тут же, в том
  же тесте, — это штатно. OKX дополнительно требует `OKX_DEMO_PASSPHRASE` в `.env.test` — без неё
  ключ считается неполным и проверки пропускают себя.
- **`ExchangeConnector`: суточное обновление списка инструментов обоих рынков.** После успешного
  `initialize()` коннектор сам заводит внутренний таймер: ближайшие **00:05 по всемирному времени**
  (сразу за суточной границей свечей и ежедневными отчётами приложений), дальше — каждые сутки в тот
  же момент, со **случайным сдвигом 0–120 секунд**, чтобы несколько процессов на одном адресе не
  стучались в биржу в одно мгновение. Раньше инструменты грузились ровно один раз, при запуске:
  процесс, живущий неделями, не узнавал ни об одной монете, вышедшей на биржу после его старта
  (у спота перезагрузки не было вовсе). Таймер не держит процесс живым (`unref`), снимается в
  `disconnect()` и переставляется при повторном `initialize()`; следующий круг заводится только
  после того, как предыдущий закончился, поэтому два круга не наложатся.
- **`tradeSymbolsRefreshIntervalMs`** — восьмой аргумент конструктора (`TradeSymbolsRefreshConfig`,
  экспортируется): умолчание — 24 часа, `0` полностью отключает суточное обновление.
- **`refreshAllTradeSymbols(reasonLabel?)`** (публичный) — обновление обоих рынков подряд, срочный
  и спотовый по очереди, а не одновременно (предел запросов); отказ каждого рынка глотается с
  предупреждением в журнал — устаревший список лучше пустого, и второй рынок обновляется
  независимо от судьбы первого. Внутри появился спотовый близнец фьючерсной перезагрузки
  (свой однополётный промис и тот же откат в 60 секунд); `refreshFuturesTradeSymbols()` работает
  как прежде.

### Changed

- **Любое вычисленное число наружу — только через форматтер, не только цена.** Там, где раньше в
  журнал или в текст Telegram шло сырое значение после сложения, деления или умножения, теперь
  `formatPrice`/`snapPriceToTick` (цена) и `formatAmount`/`formatUsdAmount`/`formatPercent`/
  `roundPercent`/`snapAmountToStep` (всё остальное). Затронуты `OrderManager` (цена в каждой
  заявке и в каждой строке журнала), `PositionMonitor` (стоп-лосс, вход, WS-обновления позиции),
  `GenericPnlMonitor` (профит/лосс-алерты, halve-at-breakeven, скользящий стоп, Split-TP — и в
  журнале, и в тексте Telegram), `positionManager` (`modifyOrder`, `readPositionState`),
  `ChartGenerator` (MA-линии, ценовые границы графика, лог рендера) и весь текст позиций в
  Telegram (`pnlMessageTemplates.ts` — вход, цена закрытия, ликвидация, безубыток, количество
  контрактов, суммы TP).
- **`trimPriceTail` → `trimNumberTail`** (по-прежнему экспортируется) — общая реализация для цены
  и для любого другого числа вместо копии под каждый формат.

### Fixed

- **Обрезка числа печатала экспоненциальную запись для очень дешёвых монет.**
  `String(Number(value.toFixed(maxDigits)))` переключается на экспоненциальную запись ниже
  `1e-6` (например, `"3.4e-7"` вместо `"0.00000034"`) — так печаталась цена любой монеты дешевле
  микроцента. Теперь при обнаружении `"e"` в строке используется `toFixed(maxDigits)` с обрезкой
  хвостовых нулей — тот же читаемый формат, что и у всех остальных цен.

## [3.22.0] - 2026-08-28 — Стакан через единую дверь и один сторож потоков вместо двух

Повод — TACUSDT 27.08.2026: два торговых инстанса одной стратегии вышли по рынку в один миг
и выели один тонкий стакан друг перед другом. Вежливый выход кусками по глубине стакана
живёт в приложении, но саму глубину приложению взять было неоткуда, кроме сырого клиента
нижней библиотеки — а это обход единой двери. Заодно закрыт давний список дублей внутри
самой библиотеки.

### Added

- **Стакан — метод `ExchangeConnector`, а не сырого клиента.** `subscribeOrderBook(symbol,
  marketType)` / `unsubscribeOrderBook(...)` (со счётчиком ссылок — топик открывается на первой
  подписке и закрывается на последней), `getOrderBook(symbol, marketType)` — живая склеенная
  книга (`LiveOrderBook`: числовые уровни, продавцы по возрастанию, покупатели по убыванию,
  `updateId`, время кадра) или `null`, пока снимка нет; `fetchOrderBook(symbol, marketType,
  limit?)` — разовое чтение по REST как запасной путь. Внутри — `OrderBookTracker`
  (`src/services/orderBookTracker.ts`, экспортируется): кадр Binance (готовый срез глубины 20)
  замещает книгу целиком, поток Bybit (снимок + дельты, глубина 50) склеивается уровень за
  уровнем; разрыв нумерации дельт роняет книгу до свежего снимка и переподписывает топик с
  дебаунсом. Глубину по бирже отдаёт `resolveOrderBookStreamDepth(exchangeName)`. Подписка идёт
  через проксированный клиент, поэтому сторож стакана (если включён) обёртывает обработчик
  трекера как любой другой.
- **`sliceAskVolumeWithinBand({ askList, referencePrice, bandPercent, remainingQty })`**
  (`src/utils/orderBookSlice.ts`) — чистый срез: сколько можно купить разом, не заплатив выше
  `referencePrice × (1 + bandPercent/100)`. Полоса отсчитывается от ОПОРНОЙ цены, не от
  текущей лучшей: если лучшая уже на +0,3 %, полоса 0,5 % допускает только объём между +0,3 и
  +0,5 %, а лучшая за границей даёт `isBeyondBand`. Никакого доступа к бирже — пригодна любому
  боту, который режет рыночную заявку по глубине.
- **`sleep(ms)`** экспортируется из пакета (`src/utils/sleep.ts`) — одна пауза на библиотеку
  и её потребителей.
- **`KlineWatchdogStrategy`** (`src/services/klineWatchdogStrategy.ts`) — клайны как стратегия
  общего `StreamSubscriptionWatchdog`: возраст по проекции интервала с масштабируемым допуском,
  восстановление одной пакетной переподпиской на всю пачку плюс REST-дочитка и реплей в
  обработчик, форматирование сообщений по интервалам — всё, что раньше лежало в отдельном
  классе. У `StreamWatchdogStrategy` появились необязательные хуки: `computeGraceMs(key,
  default)`, `prepareRecoveryBatch(keyList)`, `formatOverdue(...)`, `formatScanResult(...)`,
  `describeStartup()`; `recover(key, context)` получает последнюю отметку свежести, результат
  может нести `freshnessTimestamp` и `replayedCount`, а события здоровья — `replayedCount` и
  `consecutiveFailCount`. `registerKey(key, freshnessTimestamp?)` принимает посев свежести.

### Changed

- **`KlineSubscriptionWatchdog` — тонкая обёртка** над `StreamSubscriptionWatchdog` +
  `KlineWatchdogStrategy` с ПРЕЖНИМ публичным интерфейсом (`wrapHandler`, `unregisterHandler`,
  `start`, `stop`, `getDiagnosticInfo`, хуки `onStreamStale/Recovered/RecoveryFailed` с
  клайновыми событиями). Ни `ExchangeConnector`, ни потребителям менять нечего; 21 тест
  прежнего класса проходит без правок логики (одно ожидание в тесте заменено с «три микротика»
  на «сбросить все микрозадачи» — цепочка стала на прослойку длиннее). Двух поколений одной
  машинерии больше нет: четыре побайтово одинаковых и четыре почти одинаковых метода жили в
  обоих классах.
- Три стратегии сердцебиения (`OrderbookWatchdogStrategy`, `PublicTradeWatchdogStrategy`,
  `MarkPriceWatchdogStrategy`) — один класс `HeartbeatResubscribeStrategy` с параметром
  «как переподписаться»; имена и конструкторы наружу прежние.

### Removed

- **`withReadRetry` и `WithReadRetryArgs`** — тело и тип были побайтово равны `withRetryOn429`
  / `WithRetryOn429Args`. Один примитив под двумя именами; читающие вызовы коннектора
  переведены на `withRetryOn429`.
- **`isPriceTickSnapperConfigured`** — не использовалась ни в библиотеке, ни в приложениях.
- Внутренние типы клайнового сторожа, дублировавшие общие: `KlineSubscriptionLastEntry`,
  `KlineSubscriptionRecoveryState`, `KlineSubscriptionOverdueEntry`, `KlineRecoveryAttemptResult`,
  `KlineRecoveryAttemptStatus` — вместо них `StreamLastEntry`, `StreamRecoveryState`,
  `StreamOverdueEntry`, `StreamRecoveryAttemptResult`, `StreamRecoveryStatus`.
- Пять приватных копий `sleep` и вторая копия `withTimeout` внутри библиотеки; двойные
  реэкспорты `selectClosedKlineList` (через `ChartGenerator`) и `TriggerByEnum` (явный список
  корня — остаётся через `./types`); второе объявление `TelegramMessageListenerArgs`.

### Migration (для потребителей)

Что было → что стало → что сделать в приложении. Список адресован тому, кто будет переводить
приложения на эту версию (в том числе LLM-исполнителю): каждая строка — самодостаточное задание.

| Было | Стало | Что сделать |
|---|---|---|
| `withReadRetry({ fn, contextLabel, maxRetries?, baseDelayMs? })` | `withRetryOn429(...)` с той же сигнатурой и тем же поведением | заменить имя импорта и вызова; `WithReadRetryArgs` → `WithRetryOn429Args` |
| `isPriceTickSnapperConfigured()` | удалена | убрать вызов; `formatPrice` сам печатает не длиннее 8 знаков, если сетка не установлена |
| своя копия `sleep`/`delay` в приложении | `import { sleep } from '@solncebro/trade-engine'` | удалить локальный файл, переключить импорты |
| своя копия `withTimeout(promise, ms, message)` в приложении | `import { withTimeout } from '@solncebro/trade-engine'` (была экспортирована и раньше) | удалить локальный файл, переключить импорты |
| `connector.getClient(marketType).subscribeOrderbook({ symbol, depth, handler })` + своя склейка снимков/дельт (так делает `coin-listing`) | `connector.subscribeOrderBook(symbol, marketType)` → `connector.getOrderBook(symbol, marketType)` (`LiveOrderBook`, уже склеенная, числовые уровни) → `connector.unsubscribeOrderBook(...)` | перевести на методы коннектора, удалить свою склейку и контроль `updateId`; кому нужен именно сырой поток кадров для записи в базу — оставаться на клиенте нельзя, добавить в трекер хук «на каждый кадр» (задача библиотеки, не приложения) |
| `KlineSubscriptionWatchdog` и его типы `KlineSubscriptionWatchdogArgs/Config/Diagnostic`, `KlineWatchdogHealthEvent` | без изменений | ничего |
| `KlineSubscriptionLastEntry`, `KlineSubscriptionRecoveryState`, `KlineSubscriptionOverdueEntry` (импорт типов) | `StreamLastEntry`, `StreamRecoveryState`, `StreamOverdueEntry` | заменить имена типов (форма одинаковая; у `StreamOverdueEntry` вместо `symbol`/`interval` — `key`, разбирается `parseKlineWatchdogKey(key)`) |
| своя стратегия `StreamWatchdogStrategy` | `recover(key, context)` — второй аргумент; `computeAgeMs(entry, nowMs, key)` — третий | реализации могут игнорировать новые аргументы; моки в тестах, проверяющие `toHaveBeenCalledWith(key)`, дополнить `expect.anything()` |

## [3.21.0] - 2026-08-25 — Одна копия слоя связи и канала в процессе потребителя

Помечено минорной версией, а не патчем: раньше точная версия зависимости не давала
транзитивной версии сдвинуться без переиздания этого пакета — теперь диапазон открыт, и
следующий выпуск слоя связи или канала подтянется к потребителю без апгрейда trade-engine.
Кода это не касается, но раньше договор был «версию транзитивной зависимости меняет только
релиз trade-engine», а теперь это может сделать любая установка пакетов.

### Changed

- **Зависимость от `@solncebro/exchange-engine` записана открытым диапазоном
  `>=0.22.0 <1.0.0` вместо точной версии `0.22.0`.** Точная версия гарантирует дубль в тот момент, когда у потребителя
  оказывается любая другая: установщику некуда деваться, кроме как вложить вторую копию слоя
  связи внутрь этого пакета. Именно так rubber пришёл к тому, что путь рыночных данных
  обслуживал слой связи 0.18.3 (прибитый оркестратором 3.14.0), пока путь ордеров работал на
  0.22.0 — один процесс, два слоя связи, две тиковые сетки цен и два реестра условных заявок,
  и половина исправлений не видна той половине, которая торгует. Диапазон намеренно открыт вверх до 1.0.0, а не заперт в ветке 0.22: у пакетов младше
  единицы «крышечка» не переходит через минорную версию, поэтому каждый минорный выпуск слоя
  связи требовал бы перевыпуска этого пакета ради одной цифры — и, пока он не вышел, у
  потребителя снова лежали бы две копии слоя связи.
- **Объявлен `@solncebro/websocket-engine` (`>=0.6.0 <1.0.0`).** Сам оркестратор канал не
  импортирует — он объявляет его как ПОСТАВЩИК: начиная с 0.22.1 слой связи требует канал
  одолженной зависимостью и своей копии больше не заводит. Благодаря этому ни одному торговому
  приложению не нужно ничего менять у себя: канал приходит вместе с оркестратором, и в процессе
  он ровно один.

## [3.20.0] - 2026-08-18 — Диапазон в выборке журнала и правильный порядок листа

### Added

- **`PersistentTradeJournal.selectRows` принимает `range` и `order`** (`JournalSelectRangeArgs` —
  экспортируется из пакета): полуоткрытый отрезок по одной колонке (`fromValue` включительно,
  `toValue` НЕ включительно) плюс сортировка результата. Раньше выборка умела только точное
  совпадение по `match` и `limit` — период (например, сутки) нельзя было запросить одним вызовом,
  а сортировку приходилось делать в приложении после выгрузки всех строк.
- **`TradeJournalSchema.sheetOrderColumn`** (опционально) — колонка, по которой полная перезапись
  листа (`fullSyncToSheet`) и периодическая пересинхронизация (`reconcileSheetsFromSupabase`)
  упорядочивают строки. Лист читает человек сверху вниз, и порядок обязан быть тем, что имеет для
  него смысл — для торгового журнала это момент входа в сделку, а не момент последнего
  прикосновения к строке (`reconcileTimeColumn`). Раньше периодическая пересинхронизация и полная
  перезапись всегда сортировали по `reconcileTimeColumn`, из-за чего сделка, закрытая раньше, но
  открытая позже другой, оказывалась выше неё в листе, а корректирующая перезапись каждый раз
  тасовала весь лист заново. Не задано — поведение не меняется, используется прежний
  `reconcileTimeColumn`.

## [3.19.0] - 2026-08-16 — Единая дверь без ручного перечня

### Fixed

- **Девять методов `ExchangeClient` нельзя было типизировать из этого пакета** — `fetchIncome`,
  `resubscribeOrderbook`, `resubscribePublicTrades`, `setOrderbookLiveSymbol`,
  `subscribeRawOrderbook`, `unsubscribeRawOrderbook` и результат `createBatchOrders`. Метод
  вызвать можно, а назвать тип его аргументов — нечем, при том что прямой импорт нижней
  библиотеки потребителям запрещён. Наружу не выходило 10 имён, ещё 4 терялись этажом ниже.

### Changed

- **Типы нижней библиотеки отдаются сквозняком**: вместо поимённого перечня из 62 имён —
  `export type * from '@solncebro/exchange-engine'` (действует на обоих входах пакета, `.` и
  `./exchange`). Столкновений имён нет — проверено компилятором. Ручной перечень свою работу не
  выполнял, а лишь догонял: дыру латали восемью выпусками за пять месяцев, включая патч 3.3.1 в
  тот же день, что и 3.3.0, и `TriggerByEnum`, реэкспортированный дважды — второй раз уже после
  боевого инцидента с реальными деньгами.
- Именно `export type *`, а не `export *`: значения так не проходят, поэтому класс `Exchange`
  остаётся доступен ТОЛЬКО как тип и принцип единой двери сохраняется.
- Добавлено значение `parseBybitOrderbookRawFrame` (пара к `RawOrderbookFrame`).

### Added

- **Сторож поверхности** (`tests/exchangeEngineReexport.test.ts`): каждое значение нижней
  библиотеки обязано выходить из обоих входов, а поимённый перечень типов запрещён проверкой.
  Следующая забытая мелочь падает на сборке, а не всплывает в бою через полгода.

## [3.18.0] — Подтверждение плеча и защита сторожа подписок от массового залпа

### Changed

- **`PositionManager.setLeverage` возвращает `SetLeverageResult`** — фактически подтверждённое
  биржей значение (или `null`, когда ответ подтверждения не нёс) вместо пустоты, поверх
  exchange-engine 0.21.0. Строка журнала теперь печатает подтверждённое значение и запрошенное
  раздельно: прежнее `response ok leverage=N` было эхом запроса, выглядело подтверждением и не
  позволяло заметить чужое плечо. Нужно приложениям, ставящим плечо заранее вслепую (rubber:
  предустановка за 15 секунд до закрытия клайна) — слепая установка без сверки означает позицию
  с чужим плечом при ликвидации. `SetLeverageResult` реэкспортируется с обоих входов пакета.
  Для вызывающих, игнорирующих результат, изменение прозрачно. (`src/core/positionManager.ts`,
  `src/index.ts`, `src/exchange.ts`)

### Fixed

- **Восстановление просроченных kline-подписок отправляет одну пакетную команду на круг, а не по
  команде на каждый ключ.** `klineSubscriptionWatchdog` вызывал `resubscribeKlines` внутри пула
  задач — по вызову на каждую пару «символ + таймфрейм», без всякого ограничения темпа. При
  массовой просрочке это давало десятки команд в секунду на одно соединение при лимите Binance
  10 в секунду, и биржа рвала соединение кодом 1008. Теперь пары собираются перед прогоном и
  уходят одним `resubscribeKlineList`, а очередь команд внутри `exchange-engine` держит темп.
  Разбор аварии 08.08.2026 — см. журнал изменений `exchange-engine`.
  (`src/services/klineSubscriptionWatchdog.ts`)

### Notes

- Требует `@solncebro/exchange-engine` с методом `resubscribeKlineList` (очередь исходящих
  команд, склейка починок, пересоздание соединения при массовой просрочке) и
  `@solncebro/websocket-engine` 0.5.0.
- Дробление kline-потоков Binance-фьючерсов по соединениям: правок кода в `trade-engine` не
  потребовалось — `ExchangeConnector` передаёт `ExchangeConfig` в биржевой клиент как есть,
  поэтому потребителю достаточно задать `publicStreamConnectionPacking.maxTopicsPerConnection`
  в конфиге коннектора (нужен `exchange-engine` с этой правкой, см. его журнал изменений).
  Пакет пересобран с новой версией зависимости.

## [3.17.0] — Единая дверь для показа цен

### Added

- **`formatPrice` / `snapPriceToTick` — обязательный процессор цен для всех приложений.**
  Ни одно ценовое число больше не показывается человеку сырым: `formatPrice(symbol, price)` сажает
  цену на тиковую сетку символа (`—` для отсутствующей), `snapPriceToTick` даёт то же числом для
  записи в базу и журнал. Источник сетки подключается САМ в `ExchangeConnector.initialize()` из уже
  загруженных фильтров символов, поэтому приложению достаточно инициализировать коннектор; без
  коннектора есть `configurePriceTickSnapper`. Символ без загруженных фильтров печатается не длиннее
  8 знаков после точки. Повод: тревога вида `trigger 2.961579786096256` — такое число человеком не
  читается и вдобавок не равно цене, реально стоящей на бирже (заявка всегда на тиковой сетке).
  Правило закреплено в `CLAUDE.md`, `.claude/rules/code-conventions.md`, `.claude/rules/services.md`
  и README, чтобы соблюдалось во всех проектах-потребителях.
  (`src/utils/priceFormat.ts`, `src/services/exchangeConnector.ts`, `tests/priceFormat.test.ts`)

## [3.16.0] - 2026-08-09 — Скольжение стопа задаётся одинаково на любой бирже

### Changed

- **BREAKING: `trailingDelta` заменён на `callbackRate` (проценты) и `activationPrice`.** Прежнее
  поле несло отступ в сотых долях процента — собственной единице спота Binance — и работало
  только на споте. Теперь отступ задаётся процентами и передаётся на любом рынке, а перевод в
  единицу конкретной биржи целиком прячет слой связи (`exchange-engine` 0.20.0). Цена
  вооружения кладётся на сетку цены символа здесь же. (`src/types/orders.ts`,
  `src/services/exchangeConnector.ts`)
- **Причина отказа отдельной заявки в пакетной постановке доходит до вызывающего.** Слой связи
  теперь отдаёт по записи на каждую входную заявку с признаком успеха и текстом отказа биржи;
  раньше исход приходилось выводить из номера заявки — отсюда и сверка со строкой «undefined»,
  так выглядел отказ Bybit, прикинувшийся успехом. Вместо общей фразы «не удалось поставить»
  наверх идёт то, что действительно ответила биржа. (`src/services/exchangeConnector.ts`)

## [3.15.0] - 2026-08-07 — Условные ордера Binance: обёртка перестала знать внутренности биржи

### Changed

- **Убрана протечка абстракции: перевод «по какой цене сверять срабатывание» переехал в `exchange-engine`.** Раньше `placeConditional` спрашивал имя биржи и сам превращал `triggerBy` в биржевое поле `workingType`; теперь наружу отдаётся только НАМЕРЕНИЕ, а какое поле и какое слово этому соответствует, решает биржевой слой. Оттуда же убрана ветка «на Binance в хеджевом режиме не слать `reduceOnly`»: где это запрещено, биржевой слой отбрасывает сам. Итоговый набор биржевых параметров не изменился ни для Binance, ни для Bybit — это закреплено тестами с обеих сторон. (`src/core/positionManager.ts`)
- **Поднят `@solncebro/exchange-engine` 0.18.3 → 0.19.0** — полный перевод условных ордеров Binance USDⓈ-M на Algo-сервис (постановка, чтение, отмена, списки, торговый канал связи, событие `ALGO_UPDATE`). С 09.12.2025 старый вход отбивал их кодом `-4120`, из-за чего биржевой стоп-лосс на Binance не выставлялся вовсе. Ни одной правки по существу в этой библиотеке не потребовалось — весь перевод спрятан в биржевом слое.

- **Постановка условной заявки больше не упоминает конкретные биржи ВООБЩЕ.** Убраны и вычисление стороны подхода к уровню (`triggerDirection`), и признак «закрыть при срабатывании» (`closeOnTrigger`) для Bybit — их выводит слой Bybit. Заодно удалён мёртвый код: сброс стороны позиции в одностороннем режиме, где она и так не выставлялась. Итоговые запросы к обеим биржам не изменились; для Bybit это закреплено эталонным тестом на все восемь сочетаний режима, направления и вида защиты.

### Notes
- Потребителям стало доступно поле `Order.closePosition` — у ордера «закрыть всю позицию» биржа отдаёт нулевой объём, и считать его непокрытым нельзя.

## [3.14.0] - 2026-08-04

### Added

- **Модуль определения тренда (`TrendCalculator` + `TrendMonitor`)** — определяет направление (рост/падение/боковик) и численную силу (0–100) тренда актива по закрытым свечам методом структуры рынка (вершины и впадины, метод Доу). `TrendCalculator` — статический расчёт: поиск вершин/впадин зигзагом с адаптивным от волатильности порогом (`computePivotList`); вердикт по последним точкам с досрочным сломом тренда по закрытию за уровнем последней противоположной точки (`assessTrend`); сила из трёх составляющих (согласованность шагов, крутизна, мелкость откатов). `TrendMonitor` — живой наблюдатель поверх источников свечей: держит вердикт по каждому интервалу отдельно и сводку по всем, шлёт событие `trendChanged` только при фактической смене направления по закрытой свече, чисто снимает подписки. `formatTrendSummaryMessage` — готовый текст сводки для Telegram. Модуль ничего не торгует, не отправляет сам и не ходит на биржу — только отвечает и оповещает. (`src/core/trendCalculator.ts`, `src/core/TrendMonitor.ts`, `src/telegram/trendMessageTemplates.ts`, `.claude/rules/trend.md`)

  Доработки по итогам ревью на реальных данных: (1) множитель порога по умолчанию `1.618` (был 2 — слишком грубо, «замораживал» структуру на сильных движениях); (2) потолок порога `maxReversalPercent` (20%) — одна вертикальная свеча с огромным истинным размахом больше не раздувает ATR настолько, что реальный откат после неё перестаёт считаться разворотом; (3) слом тренда проверяется по **всей** истории после впадины/вершины, а не только по последней свече; (4) новые поля `TrendAssessment.trendStartIndex`/`trendEndIndex` — границы текущей структурной ноги (самый недавний монотонный отрезок higher-high+higher-low, ломающая точка в него не входит; считается и при `flat`), чтобы нумеровать точки от реального начала тренда, а не от края данных; `isYoungAfterBreak` (тренд стартовал сразу после структурного слома — сила ×0.5); (5) соседние точки гарантированно на разных свечах; (6) потолок порога `maxReversalPercent` (20%) против раздувания ATR одной вертикальной свечой; (7) множитель порога по умолчанию `1.618`.

- **`KlineSubscriptionWatchdogConfig.graceScaledIntervalList`** — список таймфреймов, для которых запас просрочки масштабируется длиной свечи: порог = `openTimestamp + intervalMs + (intervalMs + graceMs)`, то есть тревога только после пропуска ДВУХ свечей подряд. Для таймфреймов вне списка формула прежняя (`openTimestamp + intervalMs + graceMs`); по умолчанию список пуст, поэтому поведение существующих потребителей не меняется. (`src/services/klineSubscriptionWatchdog.ts`, `klineSubscriptionWatchdog.types.ts`)

  Повод — постоянные ложные тревоги «Kline subscriptions overdue … 5m — Lag 184s» по единичным неликвидным символам в kliner. Сторож считает свежесть по времени ОТКРЫТИЯ последней полученной свечи, а по неликвидному символу внутри 5-минутки может не прийти ни одного обновления: самым свежим остаётся открытие предыдущей свечи, и при запасе (180с) меньше длины свечи (300с) тревога срабатывала гарантированно, стоило первым трём минутам новой свечи пройти без сделок. Каждая такая ложная тревога тянула за собой переподписку и REST-рефетч истории. Замер по бирже (сутки минутных свечей): паузы без сделок до 3–11 минут по разным символам, у части монет встречаются пятиминутки вовсе без сделок.

### Fixed

- **Зеркало журнала в Google-таблице: числа записываются числами, а не текстом.** Корень обоих дефектов (даты показывались голым числом вместо даты; в ячейке виднелся весь хвост двоичной арифметики) — зеркало формировало КАЖДУЮ ячейку строкой, а `valueInputOption: USER_ENTERED` разбирает такую строку по языку САМОЙ таблицы. У боевых таблиц rubber язык `ru_RU` (десятичный разделитель — запятая), поэтому «46233.04166666667» числом не признавалось и ячейка молча становилась текстовой: оформление «дата-время» к тексту неприменимо, а текст показывает ровно то, что в нём лежит. Проверено чтением ячейки боевой таблицы: `userEnteredValue.stringValue`. Теперь числовые значения уходят числами, остальное — текстом; сравнение «лист против базы» приводит обе стороны к тексту, поэтому строки не переписываются вхолостую. (`src/services/tradeJournal/sheetsSync.ts`)

- **Числа в таблице без мусорного хвоста двоичной арифметики.** Проценты уходят в лист делением на 100, и −2,83 давало −0,028300000000000002. Значения приводятся к 15 значащим цифрам — хвост исчезает, настоящие длинные числа (средневзвешенная цена входа вида 0,00619640833333333) сохраняются полностью, и значение переживает цикл «запись → чтение» без изменений. (`src/services/tradeJournal/sheetsSync.ts`)

- **Оформление даты переставляется после каждой дописки строк** и после полной перезаписи листа, а не только при подключении: строка, добавленная вставкой (`insertDataOption: INSERT_ROWS`), оформление колонки не наследует. Значение даты остаётся дробным — по документации Google целая часть числа это дни с 30.12.1899, дробная — время суток, поэтому округлять его до целого нельзя (потерялось бы время сделки). (`src/services/tradeJournal/sheetsSync.ts`)

### Changed

- **Upgraded `@solncebro/exchange-engine` from 0.18.0 to 0.18.3.** Тянет три исправления вверх по цепочке: (1) 0.18.1 — `cancelBatchOrders` на Binance Futures не работал ни разу с момента появления метода (биржа отвергала весь запрос из-за неверной сериализации `orderIdList`); (2) 0.18.2 — `fetchIncome` принимает `incomeType: 'funding'` для полного списка фандинг-платежей без потери записей на лимите страницы; (3) 0.18.3 — `normalizeBinancePosition` больше не бросает `NaN` в `leverage`, если Binance не прислал это поле. Обратная совместимость полная — новые поля опциональны, публичный контракт `cancelBatchOrders` не изменился.

## [3.13.0] - 2026-07-20

### Added

- **Реэкспорт `TriggerByEnum`** из exchange-engine — приложениям нужен явный выбор цены срабатывания условных заявок (`LastPrice`/`MarkPrice`/`IndexPrice`) без прямого импорта exchange-engine (он запрещён при использовании trade-engine). Повод — инцидент ESPORTSUSDT 19.07.2026: молчаливое умолчание `MarkPrice` в `placeConditional` сработало аварийный стоп rubber по всплеску цены маркировки (спот-индекс шёл на 10–14% выше фьючерса), которого последняя цена сделки не достигала; rubber теперь передаёт `LastPrice` явно. Само умолчание `MarkPrice` НЕ изменено — существующие приложения (volume-breaker) ведут себя как раньше, переход каждого — осознанным явным параметром. (`src/index.ts`)

- **`TradifiSymbolGate` — opt-in допуск TradFi** через новый булев аргумент конструктора `shouldAllowTradifi?: boolean` (по умолчанию `false`). По умолчанию поведение не меняется: токенизированные акции/ETF/сырьё остаются отфильтрованы. Только если приложение-потребитель явно передаёт `shouldAllowTradifi: true`, фильтр снимается — универс грузится с `excludeTradifi: false`, и TradFi-символы становятся разрешёнными (`isAllowed`/`classify`/`filterSymbolList`). (`src/services/tradifiSymbolGate.ts`, `tradifiSymbolGate.types.ts`)

### Changed

- **Надёжность прогона тестов/сборки** — все фоновые служебные таймеры библиотеки помечены `.unref()` (kline/stream watchdog, обновление тикеров, флаш журнала, alarm PnL, планировщик интервалов). Такой таймер больше не удерживает процесс Node от завершения в одиночку; в проде поведение не меняется (петлю событий держат живые сокеты/сервер), а Jest перестал ругаться на «worker process failed to exit gracefully». (`klineSubscriptionWatchdog.ts`, `streamSubscriptionWatchdog.ts`, `exchangeConnector.ts`, `tradeJournal/persistentTradeJournal.ts`, `GenericPnlMonitor.ts`, `utils/intervalScheduler.ts`)
- **Требование к среде выполнения — Node.js >= 22.0.0** (`engines.node` в `package.json`, было `>=18`). Приведено к версии `@solncebro/exchange-engine`.
- **Тесты `persistentTradeJournal` и `sheetsSync` перенесены** из `src/services/tradeJournal/` в `tests/` — в соответствие с конвенцией размещения тестов; относительные импорты обновлены. Поведение и покрытие не изменились.

### Removed

- **Удалён standalone-эмулятор `src/utils/websocketEmulator.utils.ts`** — мёртвый код: нигде не импортировался, не реэкспортировался из barrel и не был в скриптах. Рабочая копия эмулятора живёт в приложении-потребителе (`coin-listing`). Вместе с ним из зависимостей убраны `ws` и `@types/ws` (их единственным потребителем был этот файл).
- **Удалена зависимость `dotenv`** — осиротела после удаления эмулятора (был её единственным потребителем); в рабочем коде библиотеки не используется.

## [3.12.0] - 2026-07-15

### Added

- **`TradifiSymbolGate`** — переиспользуемый хранитель «универса без TradFi»: загружает список фьючерсов без токенизированных акций/сырья (`getFuturesSymbols({ excludeTradifi: true })`), отвечает `isAllowed(symbol)`, классифицирует незнакомый символ через `classify(symbol)` (одна общая перезагрузка кэша символов на всех одновременных новичков — кулдаун соединителя бережёт REST; отрицательный вердикт помнится час, чтобы акция, льющая клайны каждые полчаса, не долбила биржу перезагрузками), `loadUniverse()`/`reloadUniverse()` для стартовой загрузки и часовой синхронизации листингов. Потребители: market-data-feeder (универс фида) и rubber (собственный фильтр входящего фида — вторая линия защиты, чтобы не верить составу фида слепо). Появился после инцидента 15.07.2026: фидер на проде не был перезапущен после фикса 3.11.0, и rubber всю сессию торговал акциями (SNDK/SOXL/SNXX) — теперь приложение-приёмник отбрасывает их само. (`src/services/tradifiSymbolGate.ts`)

- **`splitOrderQty({ rebalanceTail })`** — новая опция канонического дробителя объёма: когда остаточный хвост меньше minQty, последний кусок ужимается так, чтобы хвост дорос до minQty, вместо молчаливого отбрасывания. Хвост округляется по шагу ВВЕРХ, ужатый кусок — ВНИЗ (сумма кусков никогда не превышает исходный объём — критично для reduce-only заявок); невыполнимо (ужатый кусок упал бы ниже minQty) — прежнее поведение с отбрасыванием, вызывающий видит недостачу по сумме кусков. Нужна защитным и закрывающим заявкам: отброшенный хвост стопа = вечно незакрываемая пыль позиции (инцидент BLASTUSDT 15.07.2026: биржевой потолок рыночной заявки молча урезал стоп 53.4М контрактов до 43М, остаток повис без защиты). (`src/utils/sizeOrder.ts`)

### Fixed

- **`splitOrderQty`: фантомный остаток из плавающей запятой больше не рождает пылевой кусок.** Разность вида `192.34 − 167` оставляет в машинной арифметике остаток ~4e-15; добор хвоста принимал его за настоящий недобор, округлял вверх до целого шага и ужимал предыдущий кусок — стоп SOXLUSDT вставал как `[167, 25.33, 0.01]` вместо `[167, 25.34]` (сумма верная, но лишняя пылинка 0.01 в стакане). Остаток меньше одного шага количества теперь считается нулём — он всё равно непредставим в заявке. (`src/utils/sizeOrder.ts`)

### Changed

- **`ExchangeConnector.createOrder`/`createBatchOrders` логируют запрос и успех** (символ, сторона, тип, объём, цена, триггер, reduceOnly, clientOrderId; при успехе — orderId). До этого постановка заявок не оставляла в логах приложений НИКАКИХ следов (логировались только ошибки) — при инциденте BLASTUSDT невозможно было доказать, какой объём реально ушёл на биржу. Теперь молчаливое урезание объёма биржей видно как расхождение «запрошено vs принято». (`src/services/exchangeConnector.ts`)

## [3.11.0] - 2026-07-15

### Changed

- **`getFuturesSymbols({ excludeTradifi })` фильтрует по нормализованному `TradeSymbol.isTradifi`** (exchange-engine ≥ 0.18.0) вместо Binance-специфичного `contractType === 'TRADIFI_PERPETUAL'`. Закрывает дыру: Bybit листит токенизированные акции/ETF (96 шт. на 15.07.2026, первые с 21.04.2026, включая IBMUSDT) и сырьё (нефть BZ/CL, золото, серебро) с обычным `contractType: 'LinearPerpetual'` — прежний фильтр их пропускал в фид и детекцию стратегий (замечен триггер по IBMUSDT в rubber). Маркер Bybit — поле `symbolType: 'stock'`/`'commodity'`, которое exchange-engine 0.18.0 нормализует в `isTradifi`; `symbolType: 'innovation'` — обычная крипта, не отсеивается. Примечание записи 3.6.0 «Безопасно для Bybit — там такого contractType нет» было неверно уже на момент написания (22.06.2026): акции на Bybit торговались с 21.04.2026, просто помечены другим полем. (`src/services/exchangeConnector.ts`)

## [3.10.0] - 2026-07-13

### Added

- **`PersistentTradeJournal`** (`src/services/tradeJournal/`) — переиспользуемый буферизованный журнал сделок: владеет клиентами Supabase и Google Sheets, копит сводки сделок и события в памяти и сливает их пачками (по умолчанию каждые 3с), возвращая несохранённое в очередь при сбое БД — ничего не теряется. Зеркалит сводки в Google-таблицу (живой слив с антидребезгом и/или периодическая пересинхронизация из Supabase, плюс полная пересинхронизация `fullSyncToSheet`), восстанавливает сводки в память после рестарта (`rehydrateSummaries`), помечает брошенные (`markOrphaned`), немедленно досливает терминальную запись (`flushSummaryNow`), хранит операционное состояние бумажных позиций (`savePaperState`/`loadPaperStateList`/`removePaperState`) и даёт обобщённый доступ к произвольной доп. таблице (`insertRow`/`updateRows`/`selectRows`). Проект-потребитель описывает только структуру своих таблиц (`TradeJournalSchema`) и вызывает `putSummary`/`patchSummary`/`enqueueEvent` — транспорт, очередь и антидребезг скрыты в библиотеке. Новые зависимости: `@supabase/supabase-js`, `@googleapis/sheets`. (`src/services/tradeJournal/persistentTradeJournal.ts`, `sheetsSync.ts`)

## [3.9.0] - 2026-07-03

### Added

- **`ExchangeConnector.refreshFuturesTradeSymbols()`** — публичное обновление кэша фьючерсных инструментов из биржи. `getFuturesSymbols()` читает кэш, который иначе заполняется один раз в `initialize()`, поэтому периодическая сверка листингов/делистингов (например, часовая сверка market-data-feeder) обязана сначала вызывать этот метод — без него сверка сравнивает кэшированный список сам с собой и никогда не видит изменений. Делит single-flight-перезагрузку и кулдаун (60с) с on-demand-перезагрузкой спецификации символа (`ensureFuturesTradeSymbolLoaded`); неудачная перезагрузка логируется и глотается — вызывающий сохраняет прежний кэш (устаревший лучше пустого). (`src/services/exchangeConnector.ts`)

## [3.6.0] - 2026-06-22

### Added

- **`ExchangeConnector.getFuturesSymbols({ excludeTradifi })`** — необязательный фильтр, исключающий Binance `TRADIFI_PERPETUAL` (токенизированные акции) из списка фьючерсных символов; остаются только обычные крипто-перпы (`PERPETUAL`). Бэк-совместимо: без аргумента поведение прежнее. Безопасно для Bybit — там такого `contractType` нет. (`src/services/exchangeConnector.ts`)

## [3.5.0] - 2026-05-17

### Added

**Reliability-инфраструктура**:
- **`RateLimitedRequestQueue`** (`src/core/RateLimitedRequestQueue.ts`) — sliding-window очередь для write-операций с заданным RPS. Args: `{ rateLimit, intervalMs?, loggerLabel? }`. Логирует первый throttle.
- **`withRetryOn429`** и **`withReadRetry`** (`src/core/withRetryOn429.ts`) — функциональные retry-обёртки на 429/5xx с exponential backoff и поддержкой `Retry-After`. Args: `{ fn, contextLabel, maxRetries?, baseDelayMs? }`.
- **`KlineSubscriptionWatchdog`** (`src/services/klineSubscriptionWatchdog.ts`) — мониторинг и автоматическое восстановление потерянных kline-подписок. Periodic scan → resubscribe → REST refetch + replay user handler. API диагностики `getDiagnosticInfo()`.

**ExchangeConnector**:
- 5-й и 6-й аргументы конструктора: `klineWatchdogConfig?: KlineSubscriptionWatchdogConfig` (опциональный мониторинг) и `rateLimitConfig?: RateLimitConfig | null` (override rate limit).
- При `initialize()` динамически опрашивает `getOrderRateLimit()` и создаёт `RateLimitedRequestQueue` для write-операций (используется через `PositionManager`).
- `loadTradeSymbols` и `fetchTickers` теперь обёрнуты в `withReadRetry`.
- Геттеры `spot` и `futures` возвращают Proxy с watchdog-обёрткой `subscribeKlines`/`unsubscribeKlines` (если watchdog включён).

**PositionManager** (расширения 3.5.0):
- **`cancelAllOrders(args: CancelAllOrdersArgs)`** — высокоуровневая обёртка над `client.cancelAllOrders(symbol)` с queue+retry.
- **`cancelBatchOrders(args)`** теперь возвращает `Promise<CancelBatchOrdersResult>` (per-order результаты `{ orderId, isSuccess, errorCode, errorText }`).
- **`modifyOrder(args: PositionManagerModifyOrderArgs)`** — высокоуровневая модификация одного ордера (price/amount/triggerPrice).
- **`modifyBatchOrders(args: PositionManagerModifyBatchOrdersArgs)`** — массовая модификация ордеров (Binance Futures REST chunk=5, Bybit linear=20 / spot=10; Bybit через WS если подключён). На Binance Spot бросает `Not supported for spot market`.
- Все write-операции (open/close/cancel/modify/setLeverage/setMarginMode) теперь идут через `withRetryOn429` и write-очередь.
- Constructor принимает опциональный `queue?: RateLimitedRequestQueue`. Если не передан, очередь берётся у `ExchangeConnector` (`getWriteQueue()`) **на каждый вызов** — гарантирует актуальный RPS из `initialize()` (раньше очередь фиксировалась при первом обращении к `positionManager` и могла навсегда остаться на fallback).

**FirebaseServiceBase**:
- `updateData(data)` теперь корректно обрабатывает вложенные объекты через внутреннюю утилиту `flattenForFirestoreUpdate()` — превращает `{ a: { b: 1 } }` в `{ "a.b": 1 }` (dot-notation, как требует Firestore `documentReference.update()`).

**Type re-exports** (из `@solncebro/exchange-engine` 0.14.0):
- `CancelBatchOrdersResult`, `CancelOrderItemResult`
- `OrderRateLimit`, `OrderRateLimitSource`
- `ModifyBatchOrderArgs`, `ModifyBatchOrdersResult`, `ModifyOrderItemResult`
- `MarkPriceHandler`, `PriceLimitRisk`, `LeverageFilter`, `TradingFunding`
- `BalanceUpdateEvent`, `BalanceUpdateItem`, `BalanceUpdateHandler` (commit `d93c52a` — Binance Spot user-data через WebSocket API; событие `outboundAccountPosition → onBalanceUpdate`)

**Export из entry** (`src/index.ts`) — новые типы PositionManager: `PositionManagerModifyOrderArgs`, `PositionManagerModifyBatchOrdersArgs`, `PositionManagerModifyBatchOrderItem`, `CancelAllOrdersArgs`. Также: `RateLimitedRequestQueue` + `RateLimitedRequestQueueArgs`, `KlineSubscriptionWatchdog` + `KlineSubscriptionWatchdog*` типы, `withRetryOn429`, `withReadRetry` + `WithRetryOn429Args`, `WithReadRetryArgs`, `RateLimitConfig`.

### Changed

- **Upgraded `@solncebro/exchange-engine` from 0.13.0 to 0.14.0** (commit `d93c52a` — Binance Spot user-data перестроен на WebSocket API; установлено локально через `"file:../exchange-engine"`; не из npm registry — версия копится для будущей публикации).
- `ExchangeClient.cancelBatchOrders` теперь возвращает `Promise<CancelBatchOrdersResult>` (`CancelOrderItemResult[]`) вместо `Promise<void>` (BREAKING в exchange-engine 0.14.0; миграция не требуется для consumers, игнорирующих возврат).
- **Принцип единой точки входа**: класс `Exchange` (factory) и утилита `formatWebSocketConnectionsReport` из `@solncebro/exchange-engine` НЕ реэкспортируются — внешние приложения работают только через `@solncebro/trade-engine`.

### Fixed (релиз-ревью 3.5.0)

- **`KlineSubscriptionWatchdog.stop()`** очищает все внутренние коллекции (`subscribedHandlerByKey`, `subscribedIntervalByKey`, `lastKlineByKey`, `recoveryStateByKey`, `suppressedKeySet`) — ранее `subscribedHandlerByKey`/`subscribedIntervalByKey`/`lastKlineByKey` оставались, и после `stop()`+`start()` старые подписки сразу считались overdue и реплеились в устаревшие хендлеры.
- **`PositionManager`** больше не фиксирует write-очередь при первом обращении: берёт её у `ExchangeConnector.getWriteQueue()` на каждый вызов, поэтому write-операции, выполненные до завершения `initialize()`, после него используют актуальный RPS (раньше могли навсегда остаться на fallback).
- **`withRetryOn429`** учитывает заголовок `Retry-After` не только на `429`, но и на `5xx` (биржевые maintenance-окна отдают `Retry-After` на `503`) — раньше на `5xx` всегда применялся exponential backoff.
- **`ExchangeConnector`** пропускает тик `updateTickers`, если предыдущий ещё не завершился (защита от наложения параллельных обновлений при медленном `withReadRetry`).
- **`RateLimitedRequestQueue`** логирует throttling по скользящему окну (60s) вместо одного раза за весь процесс — восстановлена наблюдаемость повторных эпизодов троттлинга.

### Notes on exchange-engine 0.14.0 (commit `d93c52a`)

- `ExchangeClient.getOrderRateLimit()` → `Promise<OrderRateLimit>` — per-UID write RPS (Binance: парсится из `/exchangeInfo` rateLimits; Bybit: hardcoded 20 RPS из документации V5; fallback 15 RPS).
- Bybit V5 publicTrade/orderbook подписки (`subscribeOrderbook`, `subscribePublicTrades`) — Binance бросает `Not supported`.
- Типы `OrderBookUpdate`, `OrderBookHandler`, `PublicTradeHandler`, `SubscribeOrderbookArgs`, `SubscribePublicTradesArgs`.
- `ExchangeClient.awaitWebSocketConnectionsReady()` — дождаться готовности WS после subscribe (Binance Futures multi-connection).
- `ExchangeClient.modifyBatchOrders(orderList)` → `Promise<ModifyBatchOrdersResult>` — REST для всех бирж + WS для Bybit. Binance Futures chunk=5, Bybit linear=20 / spot=10. На Binance Spot — `Not supported`. Типы `ModifyBatchOrderArgs`, `ModifyOrderItemResult`, `ModifyBatchOrdersResult`.
- BREAKING: тип возврата `cancelBatchOrders` (см. Changed выше).
- Commit `d93c52a` поверх релиза 0.14.0: Binance Spot user-data перестроен на WebSocket API (listenKey REST удалён биржей 2026-02-20); новый класс `BinanceSpotUserDataStream`, типы `BalanceUpdateEvent`/`BalanceUpdateItem`/`BalanceUpdateHandler`, опциональный `UserDataStreamHandlerArgs.onBalanceUpdate`.

См. полный changelog: `/Users/sol/dev/solncebro/exchange-engine/CHANGELOG.md`.

## [3.4.0] - 2026-04-30

### Added
- **`PositionManager`** (`src/core/positionManager.ts`) — высокоуровневый API поверх `ExchangeConnector`: открытие/закрытие позиций (limit и market), `placeStopLoss` / `placeTakeProfit`, `cancelOrder` / `cancelBatchOrders`, `spotMarketBuyByQuote`, `setLeverage`, `setMarginMode`. Скрывает от приложений детали вроде `positionSide`, `reduceOnly`, `workingType`, `triggerBy`, `orderFilter`, `marketUnit` и различия Binance/Bybit; вход — бизнес-аргументы (`symbol`, `marketType`, `direction`, `amount`, `price` / `triggerPrice`). На spot при `direction='short'` — синхронный `Error`
- **`ExchangeConnector.positionManager`** — геттер с lazy-init экземпляра `PositionManager`
- Экспорт из entry (`src/index.ts`): `PositionManager` и типы аргументов `Direction`, `StopOrderType`, `OpenPositionLimitArgs`, `OpenPositionMarketArgs`, `ClosePositionLimitArgs`, `ClosePositionMarketArgs`, `PlaceStopLossArgs`, `PlaceTakeProfitArgs`, `CancelOrderArgs`, `CancelBatchOrdersArgs`, `SpotMarketBuyByQuoteArgs`, `SetLeverageArgs`, `SetMarginModeArgs`
- **`OrderParams`**: опциональные `triggerBy`, `workingType`, `reduceOnly` (top-level), `closeOnTrigger`, `closePosition`, `orderFilter`, `marketUnit`, `trailingDelta`, `quoteOrderQty`, `clientOrderId`
- Реэкспорт из `@solncebro/exchange-engine` через `src/types/index.ts`: `MarketUnitEnum`, `OrderFilterEnum`, `TriggerByEnum`

### Changed
- Upgraded `@solncebro/exchange-engine` from 0.12.1 to **0.13.0** (в т.ч. `OrderTypeEnum.StopLimit` / `TakeProfitLimit`, расширение `CreateOrderWebSocketArgs`, отчёт по WebSocket-соединениям, `fetchPositionMode` для Bybit и др. — см. changelog `exchange-engine`)
- **`ExchangeConnector.buildCreateOrderArgs()`**: раздельная сборка для spot и futures; на spot не уходят futures-only поля; на futures пробрасываются новые поля; `reduceOnly` учитывается и из top-level `OrderParams.reduceOnly`, и из `params.reduceOnly`; в Hedge при отсутствии `positionSide` выполняется вывод по `(side, reduceOnly)` с записью предупреждения в лог (для явного контракта рекомендуется `PositionManager`)

### Fixed
- **`OrderCalculator.calculateCloseOrder()`** переносит `positionSide` из исходного `orderParams` в параметры close-ордера (корректная работа в Hedge)
- Top-level **`OrderParams.reduceOnly`** больше не игнорируется при сборке аргументов ордера

## [3.3.1] - 2026-04-24

### Added
- `ExchangeConnector`: четвёртый опциональный аргумент конструктора `futuresPositionMode` (по умолчанию `PositionModeEnum.OneWay`) и публичное поле `readonly futuresPositionMode` — режим для логики `positionSide` при создании futures-ордеров

### Changed
- Upgraded `@solncebro/exchange-engine` from 0.12.0 to 0.12.1
- `ExchangeConnector.buildCreateOrderArgs()`: в режиме **Hedge** при отсутствии явного `orderParams.positionSide` автоматически выставляется `Long` / `Short` по стороне ордера; в режиме **OneWay** (по умолчанию) `positionSide` автоматически не подставляется

### Fixed
- Явный реэкспорт типа `MarkPriceUpdate` из публичного entry (`src/types/index.ts`)

## [3.3.0] - 2026-04-24

### Added
- `ExchangeConnector.startWatchingMarkPrices()` — подписка на real-time обновления mark price через WebSocket
- `ExchangeConnector.stopWatchingMarkPrices()` — отписка и очистка кэша mark price
- `ExchangeConnector.getMarkPrice(symbol)` — получение последнего mark price из кэша (`MarkPriceUpdate | undefined`)
- `OrderCalculator.calculatePriceLimitBounds(args)` — расчёт ценовых лимитов (min/max) для символа с учётом exchange-specific правил (Bybit `bybitRiskParameters`, Binance `multiplierUp/Down`)
- Новые типы: `PriceLimitBounds`, `PriceLimitBoundsArgs` (реэкспортируются из `src/types/priceLimit.ts`)
- `EntityWithErrorText.errorCode?: number | string` — числовой или строковый код ошибки биржи (заполняется из `ExchangeError.code` при ошибке создания ордера)
- `OrderResult.attemptCount?: number` — количество попыток создания ордера
- Новый реэкспорт из `@solncebro/exchange-engine`: `MarkPriceUpdate`

### Changed
- Upgraded `@solncebro/exchange-engine` from 0.11.0 to 0.12.0
- `ExchangeConnector.disconnect()` теперь вызывает `stopWatchingMarkPrices()` при отключении

### Notes on exchange-engine 0.12.0
- `ExchangeClient` interface: новые методы подписки на mark price — `subscribeMarkPrices(handler)`, `unsubscribeMarkPrices(handler)`
- `MarkPriceUpdate` — нормализованное событие обновления mark price (symbol, markPrice, indexPrice?, timestamp)

## [3.2.0] - 2026-04-17

### Added
- New type re-exports from `@solncebro/exchange-engine`: `OrderUpdateEvent`, `PositionUpdateEvent`, `OrderUpdateHandler`, `PositionUpdateHandler`, `UserDataStreamHandlerArgs`

### Changed
- Upgraded `@solncebro/exchange-engine` from 0.10.0 to 0.11.0

### Notes on exchange-engine 0.11.0
- `ExchangeClient` interface: новые методы User Data Stream — `connectUserDataStream(handler)`, `disconnectUserDataStream()`, `isUserDataStreamConnected()`
- `OrderUpdateEvent` — нормализованное событие обновления ордера (symbol, orderId, side, status, price, avgPrice, amount, filledAmount, timestamp)
- `PositionUpdateEvent` — нормализованное событие обновления позиции (symbol, side, size, entryPrice, markPrice, unrealisedPnl, leverage, liquidationPrice, positionSide, timestamp)

## [3.1.5] - 2026-04-14

### Changed
- Upgraded `@solncebro/exchange-engine` from 0.9.1 to 0.10.0

### Notes on exchange-engine 0.10.0
- `BybitLinear.setMarginMode()` is now a no-op — Bybit manages margin mode at account level, not per-symbol
- `BybitPublicStream`: improved multi-connection support with automatic topic chunking (max 200 topics per connection) and batched subscribe messages (max 10 topics per SUBSCRIBE request)
- `BybitBaseClient.getOrder()`: now checks realtime (open orders) first, then falls back to order history
- `BybitBaseClient.submitOrder()`: now checks `isConnected()` before sending via WebSocket
- `BybitLinear.setLeverage()`: improved error handling for error code 110043 (leverage not modified)
- `normalizeBybitKlines()`: fixed kline sorting order (now ascending chronological)

## [3.1.4] - 2026-04-13

### Changed
- Upgraded `@solncebro/exchange-engine` from 0.7.1 to 0.9.1

### Notes on exchange-engine 0.8.0–0.9.1
- `ExchangeClient.resubscribeKlines(symbol, interval)` — new method for explicit WebSocket stream reconnection
- `TradeSymbol.contractType: string` — new field identifying contract type (PERPETUAL, TRADIFI_PERPETUAL, etc.)
- `BaseExchangeClient.createNotifyHandler()` no longer calls `process.exit(1)` after CRITICAL messages — consumers must implement their own shutdown logic if needed
- `BaseHttpClient` non-GET HTTP errors now throw readable `Error` messages instead of raw `AxiosError`

## [3.1.3] - 2026-04-08

### Added
- `OrderParams`: new optional `positionSide?: PositionSideEnum` field — allows explicit control of position side when creating futures orders

### Changed
- `ExchangeConnector.buildCreateOrderArgs()`: now respects explicit `positionSide` in `orderParams`, falling back to automatic resolution (`Long` for Buy, `Short` for Sell) only on non-Binance exchanges and when not explicitly set

## [3.1.2] - 2026-04-01

### Added
- `ExchangeConnector` constructor: new optional `onNotify` parameter — when provided, passes the callback to `exchange-engine` for handling critical exchange notifications
- New type re-exports from `@solncebro/exchange-engine`: `ExchangeArgs`, `ExchangeLogger`

### Changed
- Upgraded `@solncebro/exchange-engine` from 0.6.3 to 0.7.1

## [3.0.2] - 2026-03-31

### Added
- `OrderCalculator.calculateLimitOrderWithPriceAdjustment()`: new optional `exchangeClient` parameter — when provided, applies `amountToPrecision` and `priceToPrecision` to the resulting `amount` and `price`

### Changed
- Upgraded `@solncebro/exchange-engine` from 0.6.2 to 0.6.3

## [3.0.1] - 2026-03-26

### Fixed
- `createLogger()` now normalizes `BETTERSTACK_ENDPOINT` before passing it to `@logtail/pino`:
  - trims leading/trailing spaces
  - keeps endpoint unchanged when it already starts with `http://` or `https://`
  - prepends `https://` when only host is provided

## [3.0.0] - 2026-03-24

### Breaking Changes
- **ExchangeConnector**: removed wrapper methods — consumers now use `connector.spot.*` / `connector.futures.*` directly:
  - Removed: `fetchPosition()`, `setLeverage()`, `setMarginMode()`, `isTradeWebSocketConnected()`, `connectTradeWebSocket()`, `getWebSocketConnectionInfoList()`, `fetchBalance()`, `fetchOrderHistory()`, `getMinOrderQty()`, `getMinNotional()`, `fetchPositionMode()`
  - These methods no longer swallow errors internally — callers handle exceptions via try/catch
- **ExchangeConnector.resolveSymbolWithPrefix()**: now requires `marketType` parameter — `resolveSymbolWithPrefix(symbol, marketType)`
- **OrderCalculator.calculateLimitOrderWithPriceAdjustment()**: changed from positional parameters to a single `CalculateLimitOrderWithPriceAdjustmentArgs` object
- Removed re-exports: `normalizeBinanceKlineWebSocketMessage`, `normalizeBybitKlineWebSocketMessage`
- Removed raw type re-exports: `BinanceContinuousKlineMessageRaw`, `BinanceWebSocketKlineRaw`, `BybitKlineMessageRaw`, `BybitPublicTradeDataRaw`, `BybitTradeMessageRaw`, `BybitWebSocketKlineRaw`, `BybitWebSocketMessageRaw`

### Added
- `ExchangeConnector.spot` / `ExchangeConnector.futures` getters for direct `ExchangeClient` access
- New type re-exports from `@solncebro/exchange-engine`: `AccountBalances`, `ClosedPnl`, `CreateOrderWebSocketArgs`, `FeeRate`, `FetchAllKlinesOptions`, `Income`, `MarkPrice`, `ModifyOrderArgs`, `OpenInterest`, `OrderBook`, `OrderBookLevel`, `PublicTrade`, `TradeSymbol`, `TradeSymbolBySymbol`, `TradeSymbolFilter`, `WebSocketConnectionInfo`

### Changed
- Upgraded `@solncebro/exchange-engine` from 0.4.0 to 0.6.0
- `OrderCalculator.setupLeverageAndMarginModeEnum()` now calls `connector.futures.setLeverage()` / `connector.futures.setMarginMode()` directly
- Documentation and project rules synced with v3 API: direct `connector.spot` / `connector.futures` usage and updated error-handling contract
- `yarn build` now runs `yarn lint` before tests and `tsc`; `prepublishOnly` delegates to `yarn build` (lint is not duplicated)

### Fixed
- Integration test runner now strips proxy environment variables to avoid `403` when the execution environment injects a local proxy.
- `ExchangeConnector.createOrder()` fixes for Binance demo flows:
  - For `OrderTypeEnum.Market`, `price` is not forwarded to the exchange order-creation params.
  - For Binance futures, `positionSide` is not sent to avoid conflicts with one-way position settings.

## [2.2.0] - 2026-03-14

### Changed
- `ExchangeConnector.buildCreateOrderArgs()`: applies `amountToPrecision` and `priceToPrecision` to `amount` and `price` before sending to exchange client
- `OrderCalculator.createOrderAttributesForMarketType()`: removed `parseFloat()` wrapper around `amountToPrecision` (now returns `number`)
- Removed redundant `parseFloat()` from `stopPrice` in `buildCreateOrderArgs`
- Upgraded `@solncebro/exchange-engine` from 0.3.3 to 0.4.0

## [2.1.1] - 2026-03-14

### Changed
- `createLogger`: added pino error serializer via `pino.stdSerializers.wrapErrorSerializer` that preserves `code` and `exchange` fields on serialized errors
- Upgraded `@solncebro/exchange-engine` from 0.3.2 to 0.3.3

## [2.1.0] - 2026-03-13

### Changed
- `ExchangeConnector`: 5 методов получили опциональный `marketType?` для универсальной работы со spot и futures:
  - `fetchPosition(symbol, marketType?)`
  - `setLeverage(symbol, leverage, marketType?)`
  - `setMarginMode(symbol, marginMode, marketType?)`
  - `isTradeWebSocketConnected(marketType?)`
  - `connectTradeWebSocket(marketType?)`
- `OrderCalculator.setupLeverageAndMarginModeEnum()`: явный `MarketType.Futures` для самодокументируемости
- Upgraded `@solncebro/exchange-engine` from 0.3.1 to 0.3.2

## [2.0.0] - 2026-03-12

### Breaking Changes
- All re-exported enums renamed with `Enum` suffix to match `@solncebro/exchange-engine` 0.3.0:
  - `ExchangeName` -> `ExchangeNameEnum`
  - `OrderSide` -> `OrderSideEnum`
  - `OrderType` -> `OrderTypeEnum`
  - `MarginMode` -> `MarginModeEnum`
  - `TradeSymbolType` -> `TradeSymbolTypeEnum`
  - `TimeInForce` -> `TimeInForceEnum`
- Ticker property changes (from `exchange-engine` 0.3.0):
  - `ticker.close` -> `ticker.lastPrice`
  - `ticker.percentage` -> `ticker.priceChangePercent`
- `ExchangeConnector.createOrder()` now uses typed `CreateOrderWebSocketArgs` instead of `params: Record<string, unknown>`:
  - `hedgeMode: true` replaced with `positionSide: PositionSideEnum.Long/Short`
  - `timeInForce` uses `TimeInForceEnum` values
  - `triggerPrice` in params replaced with `stopPrice` field
  - `reduceOnly` is now a direct field

### Changed
- Upgraded `@solncebro/exchange-engine` from 0.2.0 to 0.3.0
- Added `sideEffects: false` to package.json for tree-shaking
- Added `declarationMap` for better IDE navigation
- Added lint check to `prepublishOnly` pipeline
- Updated `.npmignore` with comprehensive exclusions
- README.md fully rewritten with actual API examples

### Fixed
- Unused imports removed from integration tests
- ESLint config: jest config files excluded from linting

## [1.2.0] - 2026-03-10

### Added
- Signal emulator test infrastructure (`SignalEmulatorServer`, `connectClient`, `waitForMessage`)
- AI structure file for codebase documentation

### Changed
- Migrated from CCXT to `@solncebro/exchange-engine` 0.2.0
- All exchange operations now use `exchange-engine` unified API

## [1.1.0] - 2026-03-06

### Added
- Integration test suite: Binance, Bybit, E2E signal, spot-fallback, limit-orders, multiple-symbols, error-handling
- Test helpers: `describeIfCredentials()`, `waitForTickers()`, `calculateTestAmount()`
- Demo trading support via `ExchangeConfig.demo`
- Jest integration config with 180s timeout

### Changed
- Removed testnet support in favor of demo trading

## [1.0.0] - 2026-03-03

### Added
- `ExchangeConnector` with futures/spot support, ticker caching, symbol prefix resolution
- `OrderCalculator` with static methods: `resolveSymbolsForExchanges`, `createOrderAttributesForSymbol`, `enrichWithSpotFallback`, `calculateCloseOrder`, `calculateLimitOrderWithPriceAdjustment`, `setupLeverageAndMarginMode`
- `OrderExecutor` base class with TP/SL and emergency exit
- `TelegramNotifier` (Telegraf bot) and `TelegramMessageListener` (MTProto)
- `TelegramCommandHandler<T>` with typed boolean/numeric settings
- `FirebaseService<T>` with Firestore CRUD and real-time subscriptions
- `ConfigManager` for environment variable validation
- Utility functions: `isOrderSuccessful`, `isSpot`, `normalizeSymbol`, `formatTimestamp`, `createLogger`
- Error-as-value pattern for all trading operations

[3.4.0]: https://github.com/solncebro/trade-engine/releases/tag/v3.4.0
[3.3.1]: https://github.com/solncebro/trade-engine/releases/tag/v3.3.1
[3.3.0]: https://github.com/solncebro/trade-engine/releases/tag/v3.3.0
[3.2.0]: https://github.com/solncebro/trade-engine/releases/tag/v3.2.0
[3.1.5]: https://github.com/solncebro/trade-engine/releases/tag/v3.1.5
[3.1.4]: https://github.com/solncebro/trade-engine/releases/tag/v3.1.4
[3.1.3]: https://github.com/solncebro/trade-engine/releases/tag/v3.1.3
[3.1.2]: https://github.com/solncebro/trade-engine/releases/tag/v3.1.2
[3.0.2]: https://github.com/solncebro/trade-engine/releases/tag/v3.0.2
[3.0.1]: https://github.com/solncebro/trade-engine/releases/tag/v3.0.1
[3.0.0]: https://github.com/solncebro/trade-engine/releases/tag/v3.0.0
[2.2.0]: https://github.com/solncebro/trade-engine/releases/tag/v2.2.0
[2.1.1]: https://github.com/solncebro/trade-engine/releases/tag/v2.1.1
[2.1.0]: https://github.com/solncebro/trade-engine/releases/tag/v2.1.0
[2.0.0]: https://github.com/solncebro/trade-engine/releases/tag/v2.0.0
[1.2.0]: https://github.com/solncebro/trade-engine/releases/tag/v1.2.0
[1.1.0]: https://github.com/solncebro/trade-engine/releases/tag/v1.1.0
[1.0.0]: https://github.com/solncebro/trade-engine/releases/tag/v1.0.0
