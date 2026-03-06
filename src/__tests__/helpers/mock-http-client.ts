import type {
  HttpClient,
  HttpRequestOptions,
  HttpResponse,
} from "../../http/types";

export interface MockRoute {
  match: (options: HttpRequestOptions) => boolean;
  respond: (
    options: HttpRequestOptions
  ) => Promise<HttpResponse> | HttpResponse;
}

export class MockHttpClient implements HttpClient {
  public requests: HttpRequestOptions[] = [];
  private routes: MockRoute[] = [];

  addRoute(route: MockRoute): this {
    this.routes.push(route);
    return this;
  }

  onPost(urlFragment: string, response: Partial<HttpResponse>): this {
    return this.addRoute({
      match: (o) => o.method === "POST" && o.url.includes(urlFragment),
      respond: () => ({
        status: 200,
        headers: {},
        data: undefined,
        ...response,
      }),
    });
  }

  reset(): void {
    this.routes = [];
    this.requests = [];
  }

  async request<T>(options: HttpRequestOptions): Promise<HttpResponse<T>> {
    this.requests.push(options);

    for (const route of this.routes) {
      if (route.match(options)) {
        const res = await route.respond(options);
        return res as HttpResponse<T>;
      }
    }

    throw new Error(
      `MockHttpClient: no handler for ${options.method} ${options.url}`
    );
  }

  lastRequestTo(fragment: string): HttpRequestOptions | undefined {
    return [...this.requests].reverse().find((r) => r.url.includes(fragment));
  }
}
