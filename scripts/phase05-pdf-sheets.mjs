import sharp from "sharp";
import { readdir } from "node:fs/promises";
const root = "artifacts/phase05-pdf",
  files = await readdir(root);
for (const kind of ["invoice", "quote", "draft", "receipt"]) {
  const pages = files
    .filter((f) => new RegExp("^final-" + kind + "-\\d+\\.png$").test(f))
    .sort(
      (a, b) =>
        Number(a.match(/-(\d+)\.png$/)[1]) - Number(b.match(/-(\d+)\.png$/)[1]),
    );
  const columns = Math.min(3, pages.length),
    rows = Math.ceil(pages.length / columns),
    overlays = [];
  for (let i = 0; i < pages.length; i++) {
    const left = (i % columns) * 430 + 15,
      top = Math.floor(i / columns) * 600 + 28;
    overlays.push({
      input: await sharp(root + "/" + pages[i])
        .resize(400, 566, { fit: "inside" })
        .toBuffer(),
      left,
      top,
    });
    overlays.push({
      input: Buffer.from(
        '<svg width="410" height="20"><text x="4" y="15" font-family="sans-serif" font-size="13">' +
          kind +
          " · page " +
          (i + 1) +
          " / " +
          pages.length +
          "</text></svg>",
      ),
      left,
      top: top - 22,
    });
  }
  await sharp({
    create: {
      width: columns * 430,
      height: rows * 600,
      channels: 3,
      background: "#d8dfe1",
    },
  })
    .composite(overlays)
    .png()
    .toFile(root + "/sheet-" + kind + ".png");
  console.log(kind + ": " + pages.length + " pages");
}
