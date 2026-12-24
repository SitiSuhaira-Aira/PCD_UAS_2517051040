// Pembatasan nilai piksel agar selalu berada di rentang 0 - 255
function clamp255(value) {
  if (value < 0) return 0;
  if (value > 255) return 255;
  return Math.round(value);
}

// Membuat salinan ImageData baru tanpa mengubah referensi asli
function cloneImageData(imageData) {
  return new ImageData(
    new Uint8ClampedArray(imageData.data),
    imageData.width,
    imageData.height
  );
}

// Konversi RGB ke array intensitas Grayscale (1 nilai per piksel) menggunakan rumus Luminance
function toGrayscaleArray(imageData) {
  const { data, width, height } = imageData;
  const gray = new Uint8Array(width * height);

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // Rumus Luminance: 0.299R + 0.587G + 0.114B
    gray[p] = clamp255(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return gray;
}

// Mengubah array grayscale (1 kanal) kembali menjadi ImageData RGBA
function grayArrayToImageData(grayArray, width, height) {
  const output = new ImageData(width, height);
  const data = output.data;

  for (let p = 0, i = 0; p < grayArray.length; p++, i += 4) {
    const val = clamp255(grayArray[p]);
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
    data[i + 3] = 255;
  }
  return output;
}

// Menghitung frekuensi kemunculan intensitas 0 - 255
function computeHistogram(grayArray) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < grayArray.length; i++) {
    hist[grayArray[i]]++;
  }
  return hist;
}

// Menggambar perbandingan Histogram Sebelum (ungu muda) dan Sesudah (ungu gelap)
function drawHistogramComparison(canvas, beforeGray, afterGray) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#faf8fd";
  ctx.fillRect(0, 0, w, h);

  const histBefore = computeHistogram(beforeGray);
  const histAfter = computeHistogram(afterGray);

  let maxFreq = 1;
  for (let i = 0; i < 256; i++) {
    if (histBefore[i] > maxFreq) maxFreq = histBefore[i];
    if (histAfter[i] > maxFreq) maxFreq = histAfter[i];
  }

  const barWidth = w / 256;

  // Histogram Sebelum
  ctx.fillStyle = "rgba(165, 142, 219, 0.55)";
  for (let i = 0; i < 256; i++) {
    const barHeight = (histBefore[i] / maxFreq) * (h - 16);
    ctx.fillRect(i * barWidth, h - barHeight, Math.ceil(barWidth), barHeight);
  }

  // Garis kurva Histogram Sesudah
  ctx.strokeStyle = "#4c3582";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 256; i++) {
    const barHeight = (histAfter[i] / maxFreq) * (h - 16);
    const x = i * barWidth;
    const y = h - barHeight;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}