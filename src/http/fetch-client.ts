import { HttpClient, HttpRequestOptions, HttpResponse } from "./types";

export class FetchHttpClient implements HttpClient {
  async request<T = unknown>(
    options: HttpRequestOptions
  ): Promise<HttpResponse<T>> {
    const controller = new AbortController();
    const timeout = options.timeout ?? 30_000;
    const timer = setTimeout(() => controller.abort(), timeout);

    try {
      const body =
        options.body === undefined
          ? undefined
          : typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body);

      const response = await fetch(options.url, {
        method: options.method,
        headers: options.headers,
        body,
        signal: controller.signal,
      });

      const responseHeaders: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      const data = (await response.json()) as T;

      return { status: response.status, headers: responseHeaders, data };
    } finally {
      clearTimeout(timer);
    }
  }
}
