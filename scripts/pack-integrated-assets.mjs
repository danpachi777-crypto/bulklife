import fs from "node:fs";
import crypto from "node:crypto";

// Reuse byte-identical glTF buffer views, including repeated morph deltas.
// Accessors, vertex normals, rigging and authored material data are preserved.
for (const name of [
  "club-gym",
  ...["standard", "tall", "broad"].map((f) => "athlete-v8-" + f),
]) {
  const path = "public/assets/" + name + ".glb",
    file = fs.readFileSync(path),
    length = file.readUInt32LE(12);
  const doc = JSON.parse(file.toString("utf8", 20, 20 + length)),
    bin = file.subarray(28 + length);
  // Keep bone weights and every growth target unchanged. A sub-millimetre rest
  // contour follows the authored normals at the jaw, deltoid insertion and knee.
  if (name.startsWith("athlete-") && !doc.asset.extras?.integratedContour) {
    const node = doc.nodes.find((n) => n.name === "BL_V2_AthleteBody");
    if (!node) throw Error("Missing authored body");
    for (const p of doc.meshes[node.mesh].primitives) {
      const pos = doc.accessors[p.attributes.POSITION],
        normal = doc.accessors[p.attributes.NORMAL];
      if (pos.componentType !== 5126 || normal.componentType !== 5126)
        throw Error("Unexpected body format");
      const vp = doc.bufferViews[pos.bufferView],
        vn = doc.bufferViews[normal.bufferView];
      const bell = (v, center, width) =>
        Math.exp(-Math.pow((v - center) / width, 2));
      for (let i = 0; i < pos.count; i++) {
        const o =
            (vp.byteOffset || 0) +
            (pos.byteOffset || 0) +
            i * (vp.byteStride || 12),
          n =
            (vn.byteOffset || 0) +
            (normal.byteOffset || 0) +
            i * (vn.byteStride || 12);
        const x = Math.abs(bin.readFloatLE(o)),
          y = bin.readFloatLE(o + 4) / pos.max[1],
          z = bin.readFloatLE(o + 8);
        const shift =
          0.00085 * bell(x, 0.223, 0.053) * bell(y, 0.797, 0.036) +
          0.00065 * bell(x, 0.335, 0.049) * bell(y, 0.704, 0.033) +
          0.00065 *
            bell(x, 0.118, 0.032) *
            bell(y, 0.275, 0.02) *
            bell(z, 0.085, 0.06) +
          0.00055 *
            bell(x, 0.06, 0.02) *
            bell(y, 0.909, 0.014) *
            bell(z, 0.06, 0.045);
        if (shift < 0.00001) continue;
        for (let j = 0; j < 3; j++) {
          const value =
            bin.readFloatLE(o + 4 * j) + shift * bin.readFloatLE(n + 4 * j);
          bin.writeFloatLE(value, o + 4 * j);
          pos.min[j] = Math.min(pos.min[j], value);
          pos.max[j] = Math.max(pos.max[j], value);
        }
      }
    }
    doc.asset.extras = { ...doc.asset.extras, integratedContour: 1 };
  }
  const seen = new Map(),
    chunks = [];
  let offset = 0;
  for (const view of doc.bufferViews) {
    if (view.buffer !== 0 || view.extensions)
      throw Error("Unsupported buffer view");
    const start = view.byteOffset || 0,
      part = bin.subarray(start, start + view.byteLength);
    if (part.length !== view.byteLength) throw Error("Incomplete buffer view");
    const key = crypto.createHash("sha256").update(part).digest("hex");
    if (!seen.has(key)) {
      seen.set(key, offset);
      chunks.push(part);
      offset += part.length;
      const pad = (4 - (offset % 4)) % 4;
      if (pad) {
        chunks.push(Buffer.alloc(pad));
        offset += pad;
      }
    }
    view.byteOffset = seen.get(key);
  }
  // Place local gym lights on warm brass and cool brushed steel.
  if (name === "club-gym")
    for (const m of doc.materials ?? []) {
      const p = m.pbrMetallicRoughness;
      if (!p) continue;
      if (m.name.includes("Gunmetal")) p.roughnessFactor = 0.37;
      if (m.name.includes("Machined")) p.roughnessFactor = 0.26;
    }
  if (name.startsWith("athlete-"))
    for (const m of doc.materials) {
      if (m.name === "BL_V3_Skin" && m.normalTexture)
        m.normalTexture.scale = 0.255;
      if (m.name === "V8_LicensedFeatheredHair")
        m.pbrMetallicRoughness.roughnessFactor = 0.72;
      if (m.name === "BL_V6_SlateKnit")
        m.pbrMetallicRoughness.roughnessFactor = 0.85;
    }
  doc.buffers[0].byteLength = offset;
  const json = Buffer.from(JSON.stringify(doc)),
    js = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const head = Buffer.alloc(20);
  head.write("glTF");
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + js.length + offset, 8);
  head.writeUInt32LE(js.length, 12);
  head.write("JSON", 16);
  const bh = Buffer.alloc(8);
  bh.writeUInt32LE(offset);
  bh.write("BIN", 4);
  const out = Buffer.concat([head, js, bh, ...chunks]);
  fs.writeFileSync(path, out);
  if (name.startsWith("athlete-")) {
    const meta = path.replace("athlete-", "portrait-").replace(".glb", ".json"),
      m = JSON.parse(fs.readFileSync(meta));
    m.sha256 = crypto.createHash("sha256").update(out).digest("hex");
    m.glbBytes = out.length;
    fs.writeFileSync(meta, JSON.stringify(m, null, 2) + "\n");
  }
  console.log(name, file.length, out.length);
}
