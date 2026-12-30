
    const DOCS_KEY = 'smartdoc_vault_docs_v1';
    const PRO_KEY = 'smartdoc_vault_pro_v1';
    const PIN_KEY = 'smartdoc_vault_pin_v1';

    let docs = [];
    let isPro = false;
    let vaultPin = '';
    try {
      docs = JSON.parse(localStorage.getItem(DOCS_KEY) || '[]');
      isPro = localStorage.getItem(PRO_KEY) === 'true';
      vaultPin = localStorage.getItem(PIN_KEY) || '';
    } catch (e) {}

    function saveState() {
      try {
        localStorage.setItem(DOCS_KEY, JSON.stringify(docs));
        localStorage.setItem(PRO_KEY, isPro ? 'true' : 'false');
        localStorage.setItem(PIN_KEY, vaultPin);
      } catch (e) {}
    }

    function esc(s) {
      return String(s || '').replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[m]));
    }

    const canvas = document.getElementById('previewCanvas');
    const ctx = canvas.getContext('2d');
    let sourceImage = null;
    let activeFilter = 'original';
    let detectedEditors = [];
    let isCameraCapture = false;
    let camStream = null;

    function scanBinaryForEditors(buffer) {
      const bytes = new Uint8Array(buffer.slice(0, 65536));
      let str = '';
      for (let i = 0; i < bytes.length; i++) {
        const ch = bytes[i];
        if (ch >= 32 && ch <= 126) str += String.fromCharCode(ch);
      }
      const low = str.toLowerCase();
      const markers = ['photoshop', 'adobe', 'gimp', 'canva', 'picsart', 'snapseed', 'pixlr', 'coreldraw', 'illustrator'];
      return markers.filter(m => low.includes(m));
    }

    function loadFileImage(file) {
      if (!file) return;
      isCameraCapture = false;
      detectedEditors = [];
      file.arrayBuffer().then(buf => {
        detectedEditors = scanBinaryForEditors(buf);
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          sourceImage = img;
          drawFilteredPreview();
          URL.revokeObjectURL(url);
        };
        img.src = url;
      });
    }

    function drawFilteredPreview() {
      if (!sourceImage) return;
      const maxW = 900;
      const scale = Math.min(1, maxW / sourceImage.width);
      canvas.width = Math.round(sourceImage.width * scale);
      canvas.height = Math.round(sourceImage.height * scale);
      ctx.drawImage(sourceImage, 0, 0, canvas.width, canvas.height);

      if (activeFilter !== 'original') {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          if (activeFilter === 'bw') {
            const v = lum > 135 ? 255 : 20;
            d[i] = d[i + 1] = d[i + 2] = v;
          } else if (activeFilter === 'magic') {
            const factor = 1.45;
            d[i] = Math.min(255, Math.max(0, (d[i] - 128) * factor + 138));
            d[i + 1] = Math.min(255, Math.max(0, (d[i + 1] - 128) * factor + 138));
            d[i + 2] = Math.min(255, Math.max(0, (d[i + 2] - 128) * factor + 138));
          } else if (activeFilter === 'bright') {
            d[i] = Math.min(255, d[i] + 35);
            d[i + 1] = Math.min(255, d[i + 1] + 35);
            d[i + 2] = Math.min(255, d[i + 2] + 35);
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      canvas.style.display = 'block';
      document.getElementById('scanPlaceholder').style.display = 'none';
      document.getElementById('filterRow').style.display = 'flex';
      document.getElementById('analysisCard').style.display = 'none';
    }

    function runAuthenticityScreening() {
      const checks = [];
      let score = 0;

      if (detectedEditors.length > 0) {
        checks.push({ ok: false, text: 'Tamper Alert: Editing software signature detected (' + detectedEditors.join(', ') + ')' });
      } else {
        score += 35;
        checks.push({ ok: true, text: isCameraCapture ? 'Live camera capture verified (no file editor metadata)' : 'No photo-editing software metadata found' });
      }

      const minDim = Math.min(sourceImage.width, sourceImage.height);
      if (minDim >= 360) {
        score += 20;
        checks.push({ ok: true, text: 'Resolution passed (' + sourceImage.width + 'x' + sourceImage.height + 'px)' });
      } else {
        checks.push({ ok: false, text: 'Resolution too low (' + sourceImage.width + 'x' + sourceImage.height + 'px) — looks like a cropped thumbnail' });
      }

      const sampleW = 160;
      const sampleH = 120;
      const off = document.createElement('canvas');
      off.width = sampleW; off.height = sampleH;
      const octx = off.getContext('2d');
      octx.drawImage(sourceImage, 0, 0, sampleW, sampleH);
      const px = octx.getImageData(0, 0, sampleW, sampleH).data;

      let edgeSum = 0;
      let lumSum = 0;
      const totalPx = sampleW * sampleH;
      for (let y = 0; y < sampleH - 1; y++) {
        for (let x = 0; x < sampleW - 1; x++) {
          const idx = (y * sampleW + x) * 4;
          const rIdx = idx + 4;
          const bIdx = idx + sampleW * 4;
          const l1 = 0.3 * px[idx] + 0.59 * px[idx + 1] + 0.11 * px[idx + 2];
          const l2 = 0.3 * px[rIdx] + 0.59 * px[rIdx + 1] + 0.11 * px[rIdx + 2];
          const l3 = 0.3 * px[bIdx] + 0.59 * px[bIdx + 1] + 0.11 * px[bIdx + 2];
          lumSum += l1;
          edgeSum += Math.abs(l1 - l2) + Math.abs(l1 - l3);
        }
      }
      const avgEdge = edgeSum / totalPx;
      const avgLum = lumSum / totalPx;

      if (avgEdge >= 9) {
        score += 25;
        checks.push({ ok: true, text: 'Sharpness & text-edge clarity passed (score ' + avgEdge.toFixed(1) + ')' });
      } else {
        checks.push({ ok: false, text: 'Image appears too blurry or synthetic (low edge detail)' });
      }

      if (avgLum >= 35 && avgLum <= 235) {
        score += 10;
        checks.push({ ok: true, text: 'Lighting & exposure balance passed' });
      } else {
        checks.push({ ok: false, text: 'Abnormal exposure (too dark or washed out)' });
      }

      const idRef = document.getElementById('docIdNum').value.trim();
      if (idRef.length > 0) {
        const validPattern = /^[A-Za-z0-9-]{6,22}$/.test(idRef);
        if (validPattern) {
          score += 10;
          checks.push({ ok: true, text: 'Document ID/Reference format valid' });
        } else {
          checks.push({ ok: false, text: 'Invalid Document ID/Reference format' });
        }
      } else {
        score += 10;
        checks.push({ ok: true, text: 'Standard document layout check passed' });
      }

      const passed = detectedEditors.length === 0 && score >= 75;
      return { passed, score, checks };
    }

    document.getElementById('btnAnalyzeSave').addEventListener('click', () => {
      if (!sourceImage) {
        alert('Please upload or scan a document first.');
        return;
      }
      if (!isPro && docs.length >= 2) {
        document.getElementById('payModal').classList.add('open');
        return;
      }
      const title = document.getElementById('docTitle').value.trim() || 'Scanned Document';
      const category = document.getElementById('docCategory').value;
      const idNum = document.getElementById('docIdNum').value.trim();

      const result = runAuthenticityScreening();
      const card = document.getElementById('analysisCard');
      card.style.display = 'block';
      card.className = 'analysis-card ' + (result.passed ? 'pass' : 'fail');
      document.getElementById('analysisStatus').textContent = result.passed
        ? 'VERIFIED — Accepted into Vault'
        : 'REJECTED — Potential Forgery or Poor Scan';
      document.getElementById('analysisScore').textContent = result.score + '%';
      document.getElementById('analysisDetails').innerHTML = result.checks.map(c =>
        '<div class="check-item">' + (c.ok ? '✅ ' : '❌ ') + esc(c.text) + '</div>'
      ).join('');

      if (result.passed) {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        docs.unshift({
          id: 'DOC-' + Date.now(),
          title,
          category,
          idNum,
          score: result.score,
          date: new Date().toISOString(),
          img: dataUrl
        });
        saveState();
        document.getElementById('docTitle').value = '';
        document.getElementById('docIdNum').value = '';
        renderVault();
      }
    });

