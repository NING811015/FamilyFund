/**
 * 家庭共同基金 - 前端 Canvas 圖片序列壓縮模組
 * 規範：長邊 <= 1200px、單張 <= 300KB、最多 5 張；逐張序列化處理避免手機記憶體閃退。
 */
window.ImageCompressor = (function () {
  const MAX_EDGE = 1200;
  const MAX_BYTES = 300 * 1024;
  const MAX_COUNT = 5;

  function loadImageFromFile(file) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('無法讀取圖片：' + file.name));
      };
      img.src = url;
    });
  }

  function dataUrlByteLength(dataUrl) {
    const idx = dataUrl.indexOf(',');
    const b64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
    const padding = b64.endsWith('==') ? 2 : (b64.endsWith('=') ? 1 : 0);
    return Math.floor((b64.length * 3) / 4) - padding;
  }

  async function compressOneFile(file) {
    const img = await loadImageFromFile(file);
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    const maxSide = Math.max(width, height);
    if (maxSide > MAX_EDGE) {
      const ratio = MAX_EDGE / maxSide;
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    let scaleFactor = 1.0;
    let dataUrl = '';
    let sizeBytes = 0;

    for (let round = 0; round < 3; round++) {
      const w = Math.max(1, Math.round(width * scaleFactor));
      const h = Math.max(1, Math.round(height * scaleFactor));
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const qualities = [0.85, 0.72, 0.6, 0.48, 0.36];
      for (let q = 0; q < qualities.length; q++) {
        dataUrl = canvas.toDataURL('image/jpeg', qualities[q]);
        sizeBytes = dataUrlByteLength(dataUrl);
        if (sizeBytes <= MAX_BYTES) {
          break;
        }
      }
      if (sizeBytes <= MAX_BYTES) {
        break;
      }
      scaleFactor *= 0.8;
    }

    canvas.width = 0;
    canvas.height = 0;

    return {
      name: file.name,
      mimeType: 'image/jpeg',
      dataUrl: dataUrl,
      sizeBytes: sizeBytes,
    };
  }

  async function compressFiles(fileList, existingCount) {
    const files = Array.prototype.slice.call(fileList || []);
    const remaining = MAX_COUNT - (existingCount || 0);
    if (remaining <= 0) {
      throw new Error('單次最多只能上傳 ' + MAX_COUNT + ' 張單據照片');
    }
    const selected = files.slice(0, remaining);
    const results = [];
    // 嚴格逐張序列壓縮，避免行動裝置記憶體峰值過高
    for (let i = 0; i < selected.length; i++) {
      const compressed = await compressOneFile(selected[i]);
      results.push(compressed);
    }
    return {
      compressed: results,
      truncated: files.length > remaining,
    };
  }

  return {
    MAX_COUNT: MAX_COUNT,
    MAX_BYTES: MAX_BYTES,
    compressFiles: compressFiles,
  };
})();
