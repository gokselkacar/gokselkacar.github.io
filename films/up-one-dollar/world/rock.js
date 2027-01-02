// Opens the picture of the rock away from the page, with all its smaller copies, so nothing waits on screen.
onmessage = async e => {
  try {
    const b = await (await fetch(e.data)).blob(), m = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => createImageBitmap(b));
    let w = m.width, h = m.height; const c = new OffscreenCanvas(w, h).getContext('2d'); c.drawImage(m, 0, 0); m.close(); let d = new Uint8Array(c.getImageData(0, 0, w, h).data.buffer); const L = [{ w, h, d }];
    while (w > 1 || h > 1) { const W = Math.max(w >> 1, 1), H = Math.max(h >> 1, 1), q = new Uint8Array(W * H * 4), sx = w > 1 ? 4 : 0, sy = h > 1 ? w * 4 : 0;
      for (let y = 0, o = 0; y < H; y++) for (let x = 0, i = y * (h > 1 ? 2 : 1) * w * 4; x < W; x++, i += w > 1 ? 8 : 4) for (let k = 0; k < 4; k++, o++) q[o] = d[i + k] + d[i + k + sx] + d[i + k + sy] + d[i + k + sx + sy] + 2 >> 2;
      L.push({ w: w = W, h: h = H, d: d = q }); }
    postMessage(L, L.map(l => l.d.buffer));
  } catch (x) { postMessage(String(x && x.message || x)); }
};
