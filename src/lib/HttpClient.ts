import http from "http";
import https from "https";

function getClient(url: URL) {
  return url.protocol === 'http:' ? http : https;
}

function requestText(url: string, redirectCount: number = 0): Promise<string> {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const client = getClient(parsedUrl);

    const request = client.get(parsedUrl, (response) => {
      const statusCode = response.statusCode || 0;
      const location = response.headers.location;

      if (statusCode >= 300 && statusCode < 400 && location) {
        response.resume();

        if (redirectCount >= 5) {
          reject(new Error(`Too many redirects while requesting ${url}`));
          return;
        }

        resolve(requestText(new URL(location, parsedUrl).toString(), redirectCount + 1));
        return;
      }

      if (statusCode < 200 || statusCode >= 300) {
        response.resume();
        reject(new Error(`Request to ${url} failed with status ${statusCode}`));
        return;
      }

      const chunks: Buffer[] = [];
      response.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
      response.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });

    request.on('error', reject);
  });
}

export async function getJson<T>(url: string): Promise<T> {
  return JSON.parse(await requestText(url)) as T;
}
