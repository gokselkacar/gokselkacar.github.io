// Worker: fetches a picture, unpacks it here and sends the bare pixels, so the page never waits for it.
onmessage = async ({ data: { id, url } }) => {
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(url);
    const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), w = im.width, h = im.height;
    const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true, alpha: false }); c.drawImage(im, 0, 0); im.close();
    const b = c.getImageData(0, 0, w, h).data.buffer; postMessage({ id, w, h, b }, [b]);
  } catch (e) { postMessage({ id, error: String(e) }); }
};
