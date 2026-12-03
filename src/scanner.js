/**
 * Live barcode scanning from the device camera.
 *
 * Two paths, because browser support is split:
 *   1. BarcodeDetector, native in Chrome on Android and some desktop Chrome.
 *      Fast, no library, no download.
 *   2. ZXing, used everywhere else. iOS Safari has no BarcodeDetector at the
 *      time of writing, so iPhones take this path.
 *
 * getUserMedia needs a secure context. localhost counts as secure, a LAN IP
 * does not, which is why testing on a phone needs HTTPS. See the README.
 */

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"];

export function cameraSupported() {
  return !!navigator.mediaDevices?.getUserMedia;
}

export async function nativeDetectorAvailable() {
  if (!("BarcodeDetector" in window)) return false;
  try {
    const supported = await window.BarcodeDetector.getSupportedFormats();
    return FORMATS.some((f) => supported.includes(f));
  } catch {
    return false;
  }
}

/**
 * Start scanning into a <video> element.
 * @returns {Promise<{stop: () => void}>} call stop() to release the camera
 */
export async function startScanner(videoEl, onResult, onError) {
  if (!cameraSupported()) {
    throw new Error("This browser cannot open the camera. On a phone the page must be served over HTTPS.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
    audio: false
  });

  videoEl.srcObject = stream;
  videoEl.setAttribute("playsinline", "");
  await videoEl.play();

  const stopStream = () => {
    stream.getTracks().forEach((t) => t.stop());
    videoEl.srcObject = null;
  };

  if (await nativeDetectorAvailable()) {
    return runNative(videoEl, onResult, onError, stopStream);
  }
  return runZxing(videoEl, onResult, onError, stopStream);
}

function runNative(videoEl, onResult, onError, stopStream) {
  const detector = new window.BarcodeDetector({ formats: FORMATS });
  let running = true;

  const tick = async () => {
    if (!running) return;
    try {
      const codes = await detector.detect(videoEl);
      if (codes.length) {
        onResult(codes[0].rawValue, "BarcodeDetector");
      }
    } catch (error) {
      onError?.(error);
    }
    if (running) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  return { stop: () => { running = false; stopStream(); } };
}

async function runZxing(videoEl, onResult, onError, stopStream) {
  // Loaded on demand so Chrome on Android never downloads it.
  const { BrowserMultiFormatReader } = await import("@zxing/browser");
  const reader = new BrowserMultiFormatReader();
  let running = true;

  const controls = await reader.decodeFromVideoElement(videoEl, (result, error) => {
    if (!running) return;
    if (result) onResult(result.getText(), "ZXing");
    // ZXing reports a NotFoundException on every frame without a barcode.
    else if (error && error.name !== "NotFoundException") onError?.(error);
  });

  return {
    stop: () => {
      running = false;
      try { controls.stop(); } catch { /* already stopped */ }
      stopStream();
    }
  };
}

/** Decode a barcode out of a still photo, for browsers where live scan fails. */
export async function decodeFromFile(file) {
  const { BrowserMultiFormatReader } = await import("@zxing/browser");
  const reader = new BrowserMultiFormatReader();
  const url = URL.createObjectURL(file);
  try {
    const result = await reader.decodeFromImageUrl(url);
    return result.getText();
  } finally {
    URL.revokeObjectURL(url);
  }
}
