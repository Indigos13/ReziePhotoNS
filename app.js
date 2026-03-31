const TARGET_SIZE = 1200;

const form = document.getElementById("resize-form");
const photoInput = document.getElementById("photo-input");
const namePrefixInput = document.getElementById("name-prefix");
const statusEl = document.getElementById("status");
const resultsEl = document.getElementById("results");
const zipButton = document.getElementById("download-zip");

const canvas = document.createElement("canvas");
const ctx = canvas.getContext("2d");

const createdUrls = [];
const processedFiles = [];

function setStatus(message) {
  statusEl.textContent = message;
}

function setZipButtonEnabled(enabled) {
  zipButton.disabled = !enabled;
}

function clearResults() {
  createdUrls.forEach((url) => URL.revokeObjectURL(url));
  createdUrls.length = 0;
  processedFiles.length = 0;
  resultsEl.innerHTML = "";
  setZipButtonEnabled(false);
}

function getOrientation(width, height) {
  if (height > width) return "portrait";
  if (width > height) return "landscape";
  return "square";
}

function getTargetSize(width, height) {
  const orientation = getOrientation(width, height);

  if (orientation === "portrait") {
    const targetHeight = TARGET_SIZE;
    const targetWidth = Math.round((width / height) * targetHeight);
    return { orientation, targetWidth, targetHeight };
  }

  const targetWidth = TARGET_SIZE;
  const targetHeight = Math.round((height / width) * targetWidth);
  return { orientation, targetWidth, targetHeight };
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal membaca file: ${file.name}`));
    img.src = URL.createObjectURL(file);
  });
}

function canvasToBlob(type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Gagal membuat blob hasil resize."));
        return;
      }
      resolve(blob);
    }, type, quality);
  });
}

function normalizeOutputType(fileType) {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  return allowed.includes(fileType) ? fileType : "image/jpeg";
}

function normalizeBaseName(rawValue) {
  const trimmed = rawValue.trim();
  if (!trimmed) return "";

  const withDash = trimmed.replace(/\s+/g, "-");
  const safe = withDash.replace(/[^A-Za-z0-9_-]/g, "");
  return safe;
}

function generateUniqueFourDigitCode(usedCodes) {
  if (usedCodes.size >= 10000) {
    throw new Error("Maksimal 10000 nama unik per proses.");
  }

  let code = "";
  do {
    code = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  } while (usedCodes.has(code));

  usedCodes.add(code);
  return code;
}

function getExtensionFromType(type) {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return "jpg";
}

function getOutputFilename(originalName, outputType, customBaseName, usedCodes) {
  const dotIndex = originalName.lastIndexOf(".");
  const ext = getExtensionFromType(outputType);

  if (customBaseName) {
    const uniqueCode = generateUniqueFourDigitCode(usedCodes);
    return `${customBaseName}-${uniqueCode}.${ext}`;
  }

  if (dotIndex === -1) return `${originalName}_resized.${ext}`;
  const base = originalName.slice(0, dotIndex);
  return `${base}_resized.${ext}`;
}

function addResultCard(data) {
  const card = document.createElement("article");
  card.className = "result-card";

  const preview = document.createElement("img");
  preview.src = data.url;
  preview.alt = `Preview hasil ${data.name}`;

  const title = document.createElement("h3");
  title.textContent = data.downloadName;

  const info = document.createElement("p");
  info.textContent = `Asal: ${data.name} | ${data.orientation} | ${data.fromWidth}x${data.fromHeight} -> ${data.toWidth}x${data.toHeight}`;

  const download = document.createElement("a");
  download.href = data.url;
  download.download = data.downloadName;
  download.textContent = "Download";

  card.append(preview, title, info, download);
  resultsEl.appendChild(card);
}

function makeUniqueFilename(fileName, usedNames) {
  if (!usedNames.has(fileName)) {
    usedNames.add(fileName);
    return fileName;
  }

  const dotIndex = fileName.lastIndexOf(".");
  const base = dotIndex === -1 ? fileName : fileName.slice(0, dotIndex);
  const ext = dotIndex === -1 ? "" : fileName.slice(dotIndex);

  let attempt = 2;
  let candidate = `${base} (${attempt})${ext}`;

  while (usedNames.has(candidate)) {
    attempt += 1;
    candidate = `${base} (${attempt})${ext}`;
  }

  usedNames.add(candidate);
  return candidate;
}

function getZipFilename() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const mi = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  return `resized-photos-${yyyy}${mm}${dd}-${hh}${mi}${ss}.zip`;
}

function downloadBlob(blob, fileName) {
  const tempUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = tempUrl;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(tempUrl), 0);
}

async function downloadAllAsZip() {
  if (processedFiles.length === 0) {
    setStatus("Belum ada hasil resize untuk diunduh sebagai ZIP.");
    return;
  }

  if (typeof JSZip === "undefined") {
    setStatus("Library ZIP belum termuat. Coba refresh halaman.");
    return;
  }

  const originalButtonText = zipButton.textContent;
  zipButton.disabled = true;
  zipButton.textContent = "Menyiapkan ZIP...";
  setStatus(`Membuat ZIP dari ${processedFiles.length} foto...`);

  try {
    const zip = new JSZip();
    const usedNames = new Set();

    processedFiles.forEach((file) => {
      const uniqueName = makeUniqueFilename(file.fileName, usedNames);
      zip.file(uniqueName, file.blob);
    });

    const zipBlob = await zip.generateAsync({ type: "blob" });
    downloadBlob(zipBlob, getZipFilename());
    setStatus(`ZIP selesai dibuat untuk ${processedFiles.length} foto.`);
  } catch (error) {
    setStatus(`Gagal membuat ZIP: ${error.message}`);
  } finally {
    zipButton.textContent = originalButtonText;
    setZipButtonEnabled(processedFiles.length > 0);
  }
}

async function resizeOne(file, customBaseName, usedCodes) {
  const img = await loadImageFromFile(file);
  const fromWidth = img.naturalWidth;
  const fromHeight = img.naturalHeight;
  const { orientation, targetWidth, targetHeight } = getTargetSize(fromWidth, fromHeight);

  canvas.width = targetWidth;
  canvas.height = targetHeight;
  ctx.clearRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const outputType = normalizeOutputType(file.type);
  const blob = await canvasToBlob(outputType, 0.92);
  const url = URL.createObjectURL(blob);
  createdUrls.push(url);

  URL.revokeObjectURL(img.src);

  return {
    name: file.name,
    downloadName: getOutputFilename(file.name, outputType, customBaseName, usedCodes),
    blob,
    orientation,
    fromWidth,
    fromHeight,
    toWidth: targetWidth,
    toHeight: targetHeight,
    url
  };
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const files = Array.from(photoInput.files || []);
  const rawBaseName = namePrefixInput.value;
  const customBaseName = normalizeBaseName(rawBaseName);

  clearResults();

  if (files.length === 0) {
    setStatus("Pilih minimal 1 foto dulu.");
    return;
  }

  if (rawBaseName.trim() && !customBaseName) {
    setStatus("Nama dasar tidak valid. Gunakan huruf, angka, spasi, dash, atau underscore.");
    return;
  }

  if (customBaseName && files.length > 10000) {
    setStatus("Jika pakai rename 4 digit unik, maksimal 10000 foto per proses.");
    return;
  }

  const usedCodes = new Set();
  const renameNote = customBaseName ? ` dengan nama dasar "${customBaseName}"` : "";
  setStatus(`Memproses ${files.length} foto${renameNote}...`);

  let success = 0;

  for (const file of files) {
    try {
      const result = await resizeOne(file, customBaseName, usedCodes);
      processedFiles.push({
        fileName: result.downloadName,
        blob: result.blob
      });
      addResultCard(result);
      success += 1;
    } catch (error) {
      const failed = document.createElement("p");
      failed.className = "error";
      failed.textContent = `${file.name}: ${error.message}`;
      resultsEl.appendChild(failed);
    }
  }

  setZipButtonEnabled(success > 0);
  setStatus(`Selesai. Berhasil: ${success}/${files.length} foto.`);
});

zipButton.addEventListener("click", () => {
  void downloadAllAsZip();
});
