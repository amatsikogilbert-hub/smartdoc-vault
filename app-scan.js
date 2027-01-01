    const DOCS_KEY = 'smartdoc_vault_docs_v1';
    const PRO_KEY = 'smartdoc_vault_pro_v1';
    const PIN_KEY = 'smartdoc_vault_pin_v1';

    let docs = [];
    let isPro = false;
    let vaultPin = '';
    try {
      const savedDocs = JSON.parse(localStorage.getItem(DOCS_KEY) || '[]');
      docs = Array.isArray(savedDocs) ? savedDocs.filter(d => d && typeof d === 'object') : [];
      isPro = localStorage.getItem(PRO_KEY) === 'true';
      vaultPin = localStorage.getItem(PIN_KEY) || '';
    } catch (e) {
      docs = [];
    }

    function saveState() {
      try {
        localStorage.setItem(DOCS_KEY, JSON.stringify(docs));
        localStorage.setItem(PRO_KEY, isPro ? 'true' : 'false');
        localStorage.setItem(PIN_KEY, vaultPin);
        return true;
      } catch (e) {
        const feedback = document.getElementById('appFeedback');
        if (feedback) feedback.textContent = 'Browser storage is full or unavailable. Export or remove a saved copy, then try again.';
        return false;
      }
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

    function setFeedback(message) {
      const feedback = document.getElementById('appFeedback');
      if (feedback) feedback.textContent = message || '';
    }

    function loadFileImage(file) {
      if (!file) return;
      if (!file.type || !file.type.startsWith('image/')) {
        setFeedback('Choose an image file to preview.');
        return;
      }
      isCameraCapture = false;
      detectedEditors = [];
      setFeedback('');
      file.arrayBuffer().then(buf => {
        detectedEditors = scanBinaryForEditors(buf);
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          sourceImage = img;
          drawFilteredPreview();
          document.getElementById('previewHint').textContent = file.name || 'Image ready';
          URL.revokeObjectURL(url);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          setFeedback('This image could not be opened. Try a JPG, PNG or WebP file.');
        };
        img.src = url;
      }).catch(() => setFeedback('The image could not be read. Please try another file.'));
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

    function runImageQualityReview() {
      const checks = [];
      let score = 0;
      if (isCameraCapture) {
        score += 35;
        checks.push({ ok: true, text: 'Captured from camera input (this does not verify the document)' });
      } else if (detectedEditors.length > 0) {
        checks.push({ ok: false, text: 'Common editing-software marker found in file bytes (' + detectedEditors.join(', ') + '); this marker alone is not proof of alteration' });
      } else {
        score += 35;
        checks.push({ ok: true, text: 'No common editing-software marker found in the first 64 KB (not proof of an original)' });
      }

      const minDim = Math.min(sourceImage.width, sourceImage.height);
      if (minDim >= 360) {
        score += 20;
        checks.push({ ok: true, text: 'Image dimensions are adequate (' + sourceImage.width + ' × ' + sourceImage.height + ' px)' });
      } else {
        checks.push({ ok: false, text: 'Image is small (' + sourceImage.width + ' × ' + sourceImage.height + ' px); try a larger capture' });
      }

      const sampleW = 160, sampleH = 120;
      const off = document.createElement('canvas');
      off.width = sampleW; off.height = sampleH;
      const octx = off.getContext('2d');
      octx.drawImage(sourceImage, 0, 0, sampleW, sampleH);
      const px = octx.getImageData(0, 0, sampleW, sampleH).data;
      let edgeSum = 0, lumSum = 0;
      const totalPx = sampleW * sampleH;
      for (let y = 0; y < sampleH - 1; y++) {
        for (let x = 0; x < sampleW - 1; x++) {
          const idx = (y * sampleW + x) * 4;
          const rIdx = idx + 4, bIdx = idx + sampleW * 4;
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
        checks.push({ ok: true, text: 'Image has visible edge detail (estimate ' + avgEdge.toFixed(1) + ')' });
      } else {
        checks.push({ ok: false, text: 'Image may be blurry or have low contrast; try a sharper capture' });
      }
      if (avgLum >= 35 && avgLum <= 235) {
        score += 10;
        checks.push({ ok: true, text: 'Image exposure is within a readable range' });
      } else {
        checks.push({ ok: false, text: 'Image may be too dark or washed out' });
      }

      const idRef = document.getElementById('docIdNum').value.trim();
      if (idRef.length > 0) {
        const validPattern = /^[A-Za-z0-9-]{6,22}$/.test(idRef);
        if (validPattern) {
          score += 10;
          checks.push({ ok: true, text: 'Reference number matches a basic 6–22 character format' });
        } else {
          checks.push({ ok: false, text: 'Reference format needs 6–22 letters, numbers or hyphens' });
        }
      } else {
        score += 10;
        checks.push({ ok: true, text: 'Optional reference format check skipped' });
      }
      const passed = detectedEditors.length === 0 && score >= 75;
      return { passed, score, checks };
    }

    document.getElementById('btnAnalyzeSave').addEventListener('click', () => {
      if (!sourceImage) {
        setFeedback('Choose or capture an image before reviewing it.');
        return;
      }
      if (!isPro && docs.length >= 2) {
        document.getElementById('payModal').classList.add('open');
        document.getElementById('payModal').setAttribute('aria-hidden', 'false');
        return;
      }
      const title = document.getElementById('docTitle').value.trim() || 'Scanned Document';
      const category = document.getElementById('docCategory').value;
      const idNum = document.getElementById('docIdNum').value.trim();
      const result = runImageQualityReview();
      const card = document.getElementById('analysisCard');
      card.style.display = 'block';
      card.className = 'analysis-card ' + (result.passed ? 'pass' : 'fail');
      document.getElementById('analysisStatus').textContent = result.passed ? 'Image looks ready to save' : 'Image needs another look';
      document.getElementById('analysisScore').textContent = result.score + '% image readiness';
      document.getElementById('analysisMeter').style.width = result.score + '%';
      document.getElementById('analysisDetails').innerHTML = result.checks.map(c => '<div class="check-item">' + (c.ok ? '✓ ' : '• ') + esc(c.text) + '</div>').join('');
      if (result.passed) {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        const record = { id: 'DOC-' + Date.now(), title, category, idNum, score: result.score, scoreType: 'image-readiness-v1', date: new Date().toISOString(), img: dataUrl };
        docs.unshift(record);
        if (!saveState()) {
          docs.shift();
          return;
        }
        document.getElementById('docTitle').value = '';
        document.getElementById('docIdNum').value = '';
        setFeedback('Image copy saved in this browser. This is not an authenticity check.');
        renderVault();
      } else {
        setFeedback('No copy was saved. Try a clearer image or revise the reference number.');
      }
    });
