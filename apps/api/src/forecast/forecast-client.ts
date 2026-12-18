import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

export type ForecastSnapshot = {
  project: string;
  start: string;
  end: string;
  capital: number;
  cutoff: string;
  days: Array<{
    date: string;
    labor: number;
    material: number;
    other: number;
  }>;
  descriptions: string[];
};

export type PythonForecastResponse = {
  project: string;
  cutoff: string;
  forecast: number;
  limit: number;
  alert: boolean;
  version: string;
};

@Injectable()
export class ForecastClient {
  private readonly logger = new Logger(ForecastClient.name);
  private readonly timeoutMs = 15_000;

  async forecast(snapshot: ForecastSnapshot): Promise<PythonForecastResponse> {
    const baseUrl =
      process.env.AI_SERVICE_URL ?? 'http://127.0.0.1:8010';
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      this.timeoutMs,
    );

    try {
      const response = await fetch(`${baseUrl}/v1/forecast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot),
        signal: controller.signal,
      });

      if (!response.ok) {
        const message = `Forecast service returned HTTP ${response.status}`;
        this.logger.warn(message);
        if (response.status >= 500) {
          throw new ServiceUnavailableException(
            'Layanan prakiraan sedang tidak tersedia.',
          );
        }
        throw new BadGatewayException(
          'Data prakiraan tidak dapat diproses oleh layanan AI.',
        );
      }

      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new BadGatewayException(
          'Layanan prakiraan mengembalikan respons yang tidak valid.',
        );
      }

      return this.validateResponse(body, snapshot);
    } catch (error) {
      if (
        error instanceof BadGatewayException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      if (controller.signal.aborted) {
        this.logger.warn('Forecast service request timed out');
        throw new ServiceUnavailableException(
          'Layanan prakiraan tidak merespons tepat waktu.',
        );
      }
      this.logger.warn('Forecast service request failed');
      throw new ServiceUnavailableException(
        'Layanan prakiraan sedang tidak tersedia.',
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private validateResponse(
    body: unknown,
    snapshot: ForecastSnapshot,
  ): PythonForecastResponse {
    if (!body || typeof body !== 'object') {
      throw new BadGatewayException(
        'Layanan prakiraan mengembalikan respons yang tidak valid.',
      );
    }

    const result = body as Partial<PythonForecastResponse>;
    const valid =
      result.project === snapshot.project &&
      result.cutoff === snapshot.cutoff &&
      typeof result.forecast === 'number' &&
      Number.isFinite(result.forecast) &&
      result.forecast >= 0 &&
      typeof result.limit === 'number' &&
      Number.isFinite(result.limit) &&
      result.limit > 0 &&
      typeof result.alert === 'boolean' &&
      result.alert === result.forecast! > result.limit! &&
      typeof result.version === 'string' &&
      result.version.length > 0;

    if (!valid) {
      throw new BadGatewayException(
        'Layanan prakiraan mengembalikan respons yang tidak valid.',
      );
    }

    return result as PythonForecastResponse;
  }
}
