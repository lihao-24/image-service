import { request as httpRequest } from "node:http";
import { createRemoteImageGrant } from "@/lib/images/qiniu";
import type { EditImageRequest, GenerateImageRequest, ImagesProviderAdapter, ProviderConfig, ProviderImageResult } from "./index";

// Stream-local SSH transport. A missing tunnel never silently replays the paid request.
async function post(socketPath: string, path: string, headers: Record<string, string>, body: Buffer) {
  return new Promise<unknown>((resolve, reject) => {
    const req = httpRequest({ socketPath, path, method: "POST", agent: false,
      headers: { ...headers, "content-length": String(body.length) }, signal: AbortSignal.timeout(600_000) }, async (res) => {
      try {
        if (res.statusCode !== 200) {
          res.resume();
          throw new Error(res.statusCode === 429 ? "provider_rate_limited" :
            [401, 403].includes(res.statusCode ?? 0) ? "provider_auth_failed" : "provider_request_failed");
        }
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of res) {
          size += chunk.length;
          if (size > 46 * 1024 * 1024) throw new Error("provider_response_invalid");
          chunks.push(chunk);
        }
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (error) { reject(error); }
    });
    req.on("error", () => reject(new Error("provider_request_failed")));
    req.end(body);
  });
}

export function createHaoImgRelayAdapter(socketPath: string): ImagesProviderAdapter {
  async function run(provider: ProviderConfig, input: GenerateImageRequest | EditImageRequest): Promise<ProviderImageResult> {
    const grant = createRemoteImageGrant();
    const fields = { model: input.model, prompt: input.prompt, response_format: "b64_json" };
    const edit = "image" in input;
    let body: Buffer;
    let contentType = "application/json";
    if (edit) {
      const form = new FormData();
      for (const [name, value] of Object.entries(fields)) form.set(name, value);
      form.set("image", input.image, input.imageFilename ?? "reference-image");
      const encoded = new Response(form);
      body = Buffer.from(await encoded.arrayBuffer());
      contentType = encoded.headers.get("content-type")!;
    } else {
      body = Buffer.from(JSON.stringify(fields));
    }
    const result = await post(socketPath, `/v1/images/${edit ? "edits" : "generations"}`, {
      authorization: `Bearer ${provider.apiKey}`, "content-type": contentType,
      "x-focal-key": grant.key, "x-focal-grant": grant.token
    }, body);
    if (typeof result === "object" && result !== null && "format" in result &&
      typeof result.format === "string" && ["png", "jpeg", "gif", "webp"].includes(result.format) && "delivery" in result) {
      if (result.delivery === "qiniu" && "key" in result && result.key === grant.key && grant.token) {
        return { delivery: "remote-qiniu", cloudImage: grant.sign(result.format), outputFormat: result.format, raw: null };
      }
      if (result.delivery === "inline" && "b64_json" in result && typeof result.b64_json === "string" && result.b64_json) {
        return { delivery: "remote-inline", b64Json: result.b64_json, outputFormat: result.format, raw: null };
      }
    }
    throw new Error("provider_response_invalid");
  }
  return { generateImage: run, editImage: run };
}
