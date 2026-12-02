import { redactSecretFields, redactSecretText } from '../src/core/logRedaction';

describe('redactSecretText', () => {
  it('masks a listenKey in a message', () => {
    expect(redactSecretText('connected with listenKey: ABC123')).toBe(
      'connected with listenKey: <masked>',
    );
  });

  it('masks a signature in a query string and keeps other parameters', () => {
    expect(
      redactSecretText(
        'GET https://x/fapi/v1/order?symbol=BTCUSDT&signature=abcdef&timestamp=1',
      ),
    ).toBe('GET https://x/fapi/v1/order?symbol=BTCUSDT&signature=<masked>&timestamp=1');
  });

  it('masks a quoted JSON value', () => {
    expect(redactSecretText('{"apiKey":"K1"}')).toBe('{"apiKey":"<masked>"}');
  });

  it('masks names case-insensitively', () => {
    expect(redactSecretText('X-MBX-APIKEY: FAKE_KEY')).toBe('X-MBX-APIKEY: <masked>');
  });

  it('does not change ordinary words that only start with a secret name', () => {
    expect(redactSecretText('token expired')).toBe('token expired');
    expect(redactSecretText('tokenCount: 5')).toBe('tokenCount: 5');
    expect(redactSecretText('signatures checked')).toBe('signatures checked');
  });
});

describe('redactSecretFields', () => {
  it('masks nested secret fields and keeps the rest', () => {
    const input = {
      request: { params: { apiKey: 'FAKE', signature: 'FAKE2', symbol: 'BTCUSDT' } },
    };

    expect(redactSecretFields(input)).toEqual({
      request: { params: { apiKey: '<masked>', signature: '<masked>', symbol: 'BTCUSDT' } },
    });
    expect(input.request.params.apiKey).toBe('FAKE');
  });

  it('masks secret fields inside arrays of objects', () => {
    const input = [{ token: 'FAKE', id: 1 }, { id: 2 }];
    const output = redactSecretFields(input);

    expect(output).toEqual([{ token: '<masked>', id: 1 }, { id: 2 }]);
    expect(output[1]).toBe(input[1]);
  });

  it('masks an uppercase header name', () => {
    expect(redactSecretFields({ 'X-MBX-APIKEY': 'FAKE' })).toEqual({
      'X-MBX-APIKEY': '<masked>',
    });
  });

  it('masks a secret field whatever the value type', () => {
    expect(redactSecretFields({ secret: { nested: 1 }, password: 5 })).toEqual({
      secret: '<masked>',
      password: '<masked>',
    });
  });

  it('does not throw on a cycle', () => {
    const input: Record<string, unknown> = { symbol: 'BTCUSDT', apiKey: 'FAKE' };

    input.self = input;

    const output = redactSecretFields(input);

    expect(output.apiKey).toBe('<masked>');
    expect(output.symbol).toBe('BTCUSDT');
    expect(output.self).toBe('[Circular]');
  });

  it('returns the original reference when nothing is masked', () => {
    const input = { symbol: 'BTCUSDT', list: [{ price: 1 }], nested: { quantity: 2 } };

    expect(redactSecretFields(input)).toBe(input);
  });

  it('leaves an Error instance untouched', () => {
    const error = new Error('boom');

    expect(redactSecretFields(error)).toBe(error);
    expect(redactSecretFields({ error }).error).toBe(error);
  });
});
