import "server-only";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { absoluteUrl } from "./urls";

export async function storeLogo(businessId: string, bytes: Buffer, contentType: string): Promise<string> {
  const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
  const name = `${businessId}/${randomUUID()}.${ext}`;
  if (process.env.STORAGE_BACKEND === "s3") {
    const client = new S3Client({
      region: process.env.S3_REGION ?? "auto",
      endpoint: process.env.S3_ENDPOINT,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
      },
    });
    await client.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET ?? "", Key: name, Body: bytes, ContentType: contentType }));
    const base = (process.env.S3_PUBLIC_BASE_URL ?? "").replace(/\/$/, "");
    return `${base}/${name}`;
  }
  // local dev adapter: served from /uploads/* (middleware excludes static files)
  const dir = join(process.cwd(), "public", "uploads", businessId);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name.split("/")[1]), bytes);
  return absoluteUrl(`/uploads/${name}`);
}
