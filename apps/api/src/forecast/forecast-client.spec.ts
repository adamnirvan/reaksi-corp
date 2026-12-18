import { afterEach, describe, expect, it, vi } from 'vitest';
import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { ForecastClient, type ForecastSnapshot } from './forecast-client.js';

const snapshot: ForecastSnapshot = {
  project: 'project-1',
  start: '2026-01-01',
  end: '2026-01-31',
  capital: 100_000,
  cutoff: '2026-01-03',
  days: [
    { date: '2026-01-01', labor: 100, material: 200, other: 0 },
    { date: '2026-01-02', labor: 100, material: 200, other: 0 },
    { date: '2026-01-03', labor: 100, material: 200, other: 0 },
  ],
  descriptions: [],
};

const response = {
  project: 'project-1',
  cutoff: '2026-01-03',
  forecast: 900,
  limit: 1_000,
  alert: false,
  version: 'ridge-v1',
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('ForecastClient', () => {
  it('posts the snapshot and validates the model response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(response), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('AI_SERVICE_URL', 'http://ai.test');

    await expect(new ForecastClient().forecast(snapshot)).resolves.toEqual(response);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://ai.test/v1/forecast',
      expect.objectContaining({ method: 'POST', body: JSON.stringify(snapshot) }),
    );
  });

  it('maps upstream failures and invalid contracts to safe API errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 503 })));
    await expect(new ForecastClient().forecast(snapshot)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ ...response, alert: true }), { status: 200 }),
      ),
    );
    await expect(new ForecastClient().forecast(snapshot)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });

  it('maps network errors to service unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('connection refused')));
    await expect(new ForecastClient().forecast(snapshot)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('aborts a model request at the configured timeout', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
      ),
    );
    const result = expect(new ForecastClient().forecast(snapshot)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await vi.advanceTimersByTimeAsync(15_000);
    await result;
  });
});
