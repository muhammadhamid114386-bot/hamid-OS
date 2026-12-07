import { createHash } from "node:crypto";
import sharp from "sharp";
export const BUSINESS_FILE_LIMIT = 3 * 1024 * 1024;
export async function validateBusinessFile(
  bytes: Buffer,
  type: string,
  name: string,
) {
  if (!bytes.length || bytes.length > BUSINESS_FILE_LIMIT)
    throw Error("Choose a file under 3 MB.");
  if (type === "application/pdf") {
    if (
      bytes.subarray(0, 5).toString() !== "%PDF-" ||
      !bytes.subarray(-2048).includes(Buffer.from("%%EOF")) ||
      /\/(JavaScript|JS\b|Launch|EmbeddedFile|OpenAction)\b/.test(
        bytes.toString("latin1"),
      )
    )
      throw Error("Choose a regular PDF without scripts or embedded files.");
  } else if (type === "image/png" || type === "image/jpeg") {
    const png = bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if ((type === "image/png" && !png) || (type === "image/jpeg" && !jpeg))
      throw Error("Image type does not match its content.");
    const meta = await sharp(bytes, {
      limitInputPixels: 20000000,
      failOn: "error",
    }).metadata();
    if (!meta.width || !meta.height || (meta.pages && meta.pages > 1))
      throw Error("Choose a regular PNG or JPEG.");
  } else if (type === "text/plain") {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (bytes.includes(0)) throw Error("Choose a UTF-8 text file.");
  } else throw Error("Supported files: PDF, PNG, JPEG and UTF-8 text.");
  const extension =
    type === "application/pdf"
      ? ".pdf"
      : type === "image/png"
        ? ".png"
        : type === "image/jpeg"
          ? ".jpg"
          : ".txt";
  const safe =
    (name
      .replace(/\.[^.]*$/, "")
      .replace(/[^A-Za-z0-9 _.-]/g, "_")
      .replace(/\.+/g, ".")
      .replace(/^\.+/, "")
      .trim()
      .slice(0, 150) || "document") + extension;
  return {
    name: safe,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    extension,
  };
}
