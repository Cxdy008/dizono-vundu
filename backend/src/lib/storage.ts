import { ServiceUnavailableError } from "@/errors";
import { AwsClient } from "aws4fetch";
import { env } from "@/env";

/**
 * Minimal S3 client for Neon Object Storage, built on fetch so it runs the same
 * in Bun and in Workers. Neon requires path-style URLs: <endpoint>/<bucket>/<key>.
 */
let client: AwsClient | undefined;

const s3 = () => {
  const { AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION } = env;
  if (!AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY || !AWS_ENDPOINT_URL_S3 || !AWS_REGION) {
    throw new ServiceUnavailableError("Object storage is not configured (AWS_* variables are missing)");
  }
  return (client ??= new AwsClient({
    accessKeyId: AWS_ACCESS_KEY_ID,
    secretAccessKey: AWS_SECRET_ACCESS_KEY,
    region: AWS_REGION,
    service: "s3",
  }));
};

const objectUrl = (key: string) =>
  `${env.AWS_ENDPOINT_URL_S3!.replace(/\/$/, "")}/${env.STORAGE_BUCKET}/${key.split("/").map(encodeURIComponent).join("/")}`;

export const storage = {
  async put(key: string, body: ArrayBuffer, contentType: string) {
    const signer = s3();
    const response = await signer.fetch(objectUrl(key), {
      method: "PUT",
      body,
      headers: { "content-type": contentType },
    });
    if (!response.ok) throw new Error(`Object storage PUT failed with ${response.status}`);
  },

  /** The object's response (body streamed, not buffered), or null when it does not exist. */
  async get(key: string) {
    const signer = s3();
    const response = await signer.fetch(objectUrl(key), { method: "GET" });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Object storage GET failed with ${response.status}`);
    return response;
  },
};
