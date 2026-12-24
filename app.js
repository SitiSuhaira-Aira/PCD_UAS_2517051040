const imageInput = document.getElementById("imageInput");
const enableStretch = document.getElementById("enableStretch");
const gammaSlider = document.getElementById("gammaSlider");
const gammaValue = document.getElementById("gammaValue");
const filterSelect = document.getElementById("filterSelect");
const outputMode = document.getElementById("outputMode");
const processBtn = document.getElementById("processBtn");
const resetBtn = document.getElementById("resetBtn");

const originalCanvas = document.getElementById("originalCanvas");
const outputCanvas = document.getElementById("outputCanvas");
const histogramCanvas = document.getElementById("histogramCanvas");

const imgDimension = document.getElementById("imgDimension");
const minMaxInfo = document.getElementById("minMaxInfo");
const otsuValue = document.getElementById("otsuValue");
const kernelName = document.getElementById("kernelName");
const kernelMatrix = document.getElementById("kernelMatrix");

const origCtx = originalCanvas.getContext("2d");
const outCtx = outputCanvas.getContext("2d");

let originalImageData = null;

gammaSlider.addEventListener("input", () => {
  gammaValue.textContent = parseFloat(gammaSlider.value).toFixed(2);
  if (originalImageData) runPipeline();
});

enableStretch.addEventListener("change", () => {
  if (originalImageData) runPipeline();
});

filterSelect.addEventListener("change", () => {
  if (originalImageData) runPipeline();
});

outputMode.addEventListener("change", () => {
  if (originalImageData) runPipeline();
});

processBtn.addEventListener("click", () => {
  if (originalImageData) runPipeline();
});

imageInput.addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const maxWidth = 640;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const width = Math.round(img.width * scale);
      const height = Math.round(img.height * scale);

      originalCanvas.width = width;
      originalCanvas.height = height;
      outputCanvas.width = width;
      outputCanvas.height = height;

      origCtx.drawImage(img, 0, 0, width, height);
      originalImageData = origCtx.getImageData(0, 0, width, height);
      outCtx.putImageData(cloneImageData(originalImageData), 0, 0);

      imgDimension.textContent = `${width} x ${height} piksel`;
      runPipeline();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
});

resetBtn.addEventListener("click", () => {
  if (!originalImageData) return;

  enableStretch.checked = false;
  gammaSlider.value = "1.00";
  gammaValue.textContent = "1.00";
  filterSelect.value = "none";
  outputMode.value = "enhanced";

  outCtx.putImageData(cloneImageData(originalImageData), 0, 0);
  const baseGray = toGrayscaleArray(originalImageData);
  drawHistogramComparison(histogramCanvas, baseGray, baseGray);
  minMaxInfo.textContent = "Reset (Citra Awal)";
  otsuValue.textContent = "-";
  kernelName.textContent = "Reset (Citra Awal)";
  kernelMatrix.textContent = "Citra dikembalikan ke kondisi awal sebelum pemrosesan.";
});

function runPipeline() {
  if (!originalImageData) return;

  const width = originalImageData.width;
  const height = originalImageData.height;

  // Histogram dasar dari citra asli
  const baseGray = toGrayscaleArray(originalImageData);

  // Tahap 1: Perbaikan Kontras & Gamma langsung pada kanal RGB
  let enhancedRGB = cloneImageData(originalImageData);

  if (enableStretch.checked) {
    const stretched = applyContrastStretchingRGB(enhancedRGB);
    enhancedRGB = stretched.imageData;
    minMaxInfo.textContent = `Min-Max Asli: ${stretched.minVal} s.d. ${stretched.maxVal} (direntangkan ke 0–255)`;
  } else {
    minMaxInfo.textContent = "Contrast Stretching tidak aktif";
  }

  const gamma = parseFloat(gammaSlider.value);
  if (gamma !== 1.0) {
    enhancedRGB = applyGammaCorrectionRGB(enhancedRGB, gamma);
  }

  // Konversi ke intensitas grayscale untuk histogram, filter spasial, deteksi tepi & Otsu
  let currentGray = toGrayscaleArray(enhancedRGB);

  // Tahap 2: Penyaringan Spasial (3x3)
  const filterType = filterSelect.value;
  if (filterType === "median") {
    currentGray = applyMedianFilter3x3(currentGray, width, height);
  } else if (filterType === "gaussian") {
    currentGray = applyGaussianFilter3x3(currentGray, width, height);
  }

  // Perbarui grafik histogram (sebelum vs sesudah perbaikan)
  drawHistogramComparison(histogramCanvas, baseGray, currentGray);

  // Tahap 3: Mode Output Akhir
  const mode = outputMode.value;
  let finalImageData;

  if (mode === "sobel") {
    const edges = applySobelEdgeDetection(currentGray, width, height);
    finalImageData = grayArrayToImageData(edges, width, height);
    otsuValue.textContent = "-";
  } else if (mode === "otsu") {
    const otsu = applyOtsuThresholding(currentGray);
    finalImageData = grayArrayToImageData(otsu.binary, width, height);
    otsuValue.textContent = `${otsu.threshold} (Otomatis)`;
  } else if (mode === "sobel_overlay") {
    const edges = applySobelEdgeDetection(currentGray, width, height);
    finalImageData = createSobelOverlayImageData(enhancedRGB, edges);
    otsuValue.textContent = "-";
  } else {
    finalImageData =
      filterType === "none"
        ? enhancedRGB
        : grayArrayToImageData(currentGray, width, height);
    otsuValue.textContent = "-";
  }

  outCtx.putImageData(finalImageData, 0, 0);
  updateTechnicalInfo(filterType, mode);
}

function updateTechnicalInfo(filterType, mode) {
  const filterLabels = {
    none: "Tanpa Filter",
    median: "Median 3x3",
    gaussian: "Gaussian 3x3"
  };

  const modeLabels = {
    enhanced: "Hasil Perbaikan",
    sobel: "Tepi Sobel",
    otsu: "Otsu Thresholding",
    sobel_overlay: "Overlay Sobel"
  };

  kernelName.textContent = `${filterLabels[filterType]} | ${modeLabels[mode]}`;

  if (mode === "sobel" || mode === "sobel_overlay") {
    kernelMatrix.textContent =
      "Operator Sobel 3x3:\nGx = [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]]\nGy = [[-1,-2,-1], [ 0, 0, 0], [ 1, 2, 1]]";
  } else if (filterType === "gaussian") {
    kernelMatrix.textContent =
      "Kernel Gaussian 3x3 (1/16):\n[[1, 2, 1],\n [2, 4, 2],\n [1, 2, 1]]";
  } else if (filterType === "median") {
    kernelMatrix.textContent =
      "Filter Nonlinear Median 3x3:\nMengurutkan 9 piksel tetangga & mengambil indeks ke-4";
  } else {
    kernelMatrix.textContent =
      "Point Processing (RGB):\nContrast Stretching + Gamma Correction (LUT 0-255)";
  }
}