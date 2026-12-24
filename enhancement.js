// 1. Contrast Stretching langsung pada kanal RGB (mempertahankan warna citra)
function applyContrastStretchingRGB(imageData) {
  const result = cloneImageData(imageData);
  const data = result.data;

  let minVal = 255;
  let maxVal = 0;

  // Cari nilai intensitas/kanal terendah dan tertinggi pada RGB (abaikan alpha di i+3)
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const localMin = Math.min(r, g, b);
    const localMax = Math.max(r, g, b);

    if (localMin < minVal) minVal = localMin;
    if (localMax > maxVal) maxVal = localMax;
  }

  const range = maxVal - minVal;
  if (range === 0) {
    return { imageData: result, minVal, maxVal };
  }

  for (let i = 0; i < data.length; i += 4) {
    data[i] = clamp255(((data[i] - minVal) / range) * 255);         // R
    data[i + 1] = clamp255(((data[i + 1] - minVal) / range) * 255); // G
    data[i + 2] = clamp255(((data[i + 2] - minVal) / range) * 255); // B
  }

  return { imageData: result, minVal, maxVal };
}

// 2. Gamma Correction langsung pada kanal RGB dengan LUT 0-255
function applyGammaCorrectionRGB(imageData, gamma) {
  const result = cloneImageData(imageData);
  const data = result.data;

  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    lut[i] = clamp255(255 * Math.pow(i / 255, gamma));
  }

  for (let i = 0; i < data.length; i += 4) {
    data[i] = lut[data[i]];         // R
    data[i + 1] = lut[data[i + 1]]; // G
    data[i + 2] = lut[data[i + 2]]; // B
  }

  return result;
}

// 3. Otsu Thresholding pada array intensitas grayscale (0-255)
function applyOtsuThresholding(grayArray) {
  const hist = computeHistogram(grayArray);
  const totalPixels = grayArray.length;

  let sumAll = 0;
  for (let t = 0; t < 256; t++) {
    sumAll += t * hist[t];
  }

  let sumBackground = 0;
  let weightBackground = 0;
  let maxVariance = -1;
  let bestThreshold = 128;

  for (let t = 0; t < 256; t++) {
    weightBackground += hist[t];
    if (weightBackground === 0) continue;

    const weightForeground = totalPixels - weightBackground;
    if (weightForeground === 0) break;

    sumBackground += t * hist[t];

    const meanBackground = sumBackground / weightBackground;
    const meanForeground = (sumAll - sumBackground) / weightForeground;

    const betweenVariance =
      weightBackground *
      weightForeground *
      Math.pow(meanBackground - meanForeground, 2);

    if (betweenVariance > maxVariance) {
      maxVariance = betweenVariance;
      bestThreshold = t;
    }
  }

  const binary = new Uint8Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    binary[i] = grayArray[i] >= bestThreshold ? 255 : 0;
  }

  return { binary, threshold: bestThreshold };
}