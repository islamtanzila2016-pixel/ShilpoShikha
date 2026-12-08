import assert from 'node:assert/strict';
import test from 'node:test';
import { createGeminiFetch, GeminiRetryError } from '../geminiFetch';

test('retries temporary overloads with a bounded attempt count', async () => {
  let calls = 0;
  const delays: number[] = [];
  const fetchWithRetry = createGeminiFetch(
    async () => {
      calls += 1;
      return calls < 3
        ? new Response('busy', { status: 503 })
        : new Response('ok', { status: 200 });
    },
    async (milliseconds) => {
      delays.push(milliseconds);
    },
  );

  const response = await fetchWithRetry('https://gemini.test');

  assert.equal(response.status, 200);
  assert.equal(calls, 3);
  assert.equal(delays.length, 2);
  assert.ok(delays.every((delay) => delay > 0 && delay <= 8_000));
});

test('honors Retry-After before retrying a rate-limited request', async () => {
  let calls = 0;
  const delays: number[] = [];
  const fetchWithRetry = createGeminiFetch(
    async () => {
      calls += 1;
      return calls === 1
        ? new Response('busy', { status: 429, headers: { 'Retry-After': '2' } })
        : new Response('ok', { status: 200 });
    },
    async (milliseconds) => {
      delays.push(milliseconds);
    },
  );

  const response = await fetchWithRetry('https://gemini.test');

  assert.equal(response.status, 200);
  assert.equal(calls, 2);
  assert.deepEqual(delays, [2_000]);
});

test('does not retry quota exhaustion without a Retry-After header', async () => {
  let calls = 0;
  const fetchWithRetry = createGeminiFetch(async () => {
    calls += 1;
    return new Response(
      JSON.stringify({
        error: {
          message: 'You exceeded your current quota. Check your billing plan.',
        },
      }),
      { status: 429, headers: { 'Content-Type': 'application/json' } },
    );
  });

  await assert.rejects(fetchWithRetry('https://gemini.test'), (error: unknown) => {
    assert.ok(error instanceof GeminiRetryError);
    assert.equal(error.status, 429);
    assert.equal(error.quotaExhausted, true);
    return true;
  });
  assert.equal(calls, 1);
});

test('does not retry earlier than a Retry-After beyond the bounded wait window', async () => {
  let calls = 0;
  const fetchWithRetry = createGeminiFetch(
    async () => {
      calls += 1;
      return new Response('busy', { status: 503, headers: { 'Retry-After': '60' } });
    },
    async () => {
      assert.fail('long Retry-After must not be shortened');
    },
  );

  await assert.rejects(fetchWithRetry('https://gemini.test'), (error: unknown) => {
    assert.ok(error instanceof GeminiRetryError);
    assert.equal(error.status, 503);
    assert.equal(error.retryAfterMs, 60_000);
    return true;
  });
  assert.equal(calls, 1);
});

test('does not retry non-overload server errors', async () => {
  let calls = 0;
  const fetchWithRetry = createGeminiFetch(async () => {
    calls += 1;
    return new Response('failed', { status: 500 });
  });

  const response = await fetchWithRetry('https://gemini.test');

  assert.equal(response.status, 500);
  assert.equal(calls, 1);
});

test('returns the last transient provider error after the retry limit', async () => {
  let calls = 0;
  const fetchWithRetry = createGeminiFetch(
    async () => {
      calls += 1;
      return new Response(
        JSON.stringify({ error: { status: 'UNAVAILABLE', message: 'Temporary overload.' } }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      );
    },
    async () => {},
  );

  await assert.rejects(fetchWithRetry('https://gemini.test'), (error: unknown) => {
    assert.ok(error instanceof GeminiRetryError);
    assert.equal(error.status, 503);
    assert.equal(error.providerCode, 'UNAVAILABLE');
    assert.equal(error.providerMessage, 'Temporary overload.');
    return true;
  });
  assert.equal(calls, 3);
});
