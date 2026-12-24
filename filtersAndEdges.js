// Helper mengambil piksel dengan penanganan batas tepi (clamp koordinat)
function getPixelClamped(grayArray, width, height, x, y) {
  const cx = Math.max(0, Math.min(width - 1, x));
  const cy = Math.max(0, Math.min(height - 1, y));
  return grayArray[cy * width + cx];
}

// 1. Median Filter 3x3 (Nonlinear)
function applyMedianFilter3x3(grayArray, width, height) {
  const output = new Uint8Array(width * height);
  const windowVals = new Array(9);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let idx = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          windowVals[idx++] = getPixelClamped(grayArray, width, height, x + kx, y + ky);
        }
      }
      windowVals.sort((a, b) => a - b);
      output[y * width + x] = windowVals[4]; // Nilai tengah dari 9 elemen
    }
  }
  return output;
}

// 2. Gaussian Filter 3x3 (Linear, kernel [[1,2,1],[2,4,2],[1,2,1]] / 16)
function applyGaussianFilter3x3(grayArray, width, height) {
  const output = new Uint8Array(width * height);
  const kernel = [
    [1, 2, 1],
    [2, 4, 2],
    [1, 2, 1]
  ];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const pixel = getPixelClamped(grayArray, width, height, x + kx, y + ky);
          sum += pixel * kernel[ky + 1][kx + 1];
        }
      }
      output[y * width + x] = clamp255(sum / 16);
    }
  }
  return output;
}

// 3. Deteksi Tepi Sobel (Gx dan Gy)
function applySobelEdgeDetection(grayArray, width, height) {
  const output = new Uint8Array(width * height);
  const gxKernel = [
    [-1, 0, 1],
    [-2, 0, 2],
    [-1, 0, 1]
  ];
  const gyKernel = [
    [-1, -2, -1],
    [0, 0, 0],
    [1, 2, 1]
  ];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let gx = 0;
      let gy = 0;

      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const val = getPixelClamped(grayArray, width, height, x + kx, y + ky);
          gx += val * gxKernel[ky + 1][kx + 1];
          gy += val * gyKernel[ky + 1][kx + 1];
        }
      }

      const magnitude = Math.sqrt(gx * gx + gy * gy);
      output[y * width + x] = clamp255(magnitude);
    }
  }
  return output;
}

// 4. Overlay garis tepi Sobel berwarna hijau terang di atas citra asli
function createSobelOverlayImageData(originalImageData, sobelEdges) {
  const result = cloneImageData(originalImageData);
  const data = result.data;

  for (let p = 0, i = 0; p < sobelEdges.length; p++, i += 4) {
    if (sobelEdges[p] > 90) {
      data[i] = 40;
      data[i + 1] = 240;
      data[i + 2] = 110;
    }
  }
  return result;
}