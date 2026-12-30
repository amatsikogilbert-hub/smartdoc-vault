    function renderVault() {
      const badge = document.getElementById('proBadge');
      badge.textContent = isPro ? 'PRO LIFETIME UNLOCKED' : 'FREE TIER (' + docs.length + '/2 Docs)';
      badge.className = 'badge' + (isPro ? ' pro' : '');
      document.getElementById('btnOpenPay').style.display = isPro ? 'none' : 'inline-flex';
      document.getElementById('vaultCountBadge').textContent = docs.length;

      const q = document.getElementById('searchDocs').value.trim().toLowerCase();
      const cat = document.getElementById('filterCatDocs').value;
      const filtered = docs.filter(d =>
        (!q || d.title.toLowerCase().includes(q) || (d.idNum || '').toLowerCase().includes(q)) &&
        (!cat || d.category === cat)
      );

      const grid = document.getElementById('vaultGrid');
      if (filtered.length === 0) {
        grid.innerHTML = '<p style="color:var(--muted); font-size:0.86rem; grid-column:1/-1;">No verified documents stored yet.</p>';
        return;
      }
      grid.innerHTML = filtered.map(d => `
        <div class='doc-card'>
          <img class='doc-thumb' src='${d.img}' alt='${esc(d.title)}' />
          <div class='doc-body'>
            <span class='verified-pill'>✓ ${d.score}% Authentic</span>
            <div class='doc-title'>${esc(d.title)}</div>
            <div class='doc-meta'>${esc(d.category)} ${d.idNum ? '• ' + esc(d.idNum) : ''}</div>
            <div class='doc-meta'>${new Date(d.date).toLocaleDateString()}</div>
            <div class='doc-actions'>
              <button class='btn btn-ghost btn-sm' onclick='printDoc("${d.id}")'>🖨️ PDF</button>
              <button class='btn btn-danger btn-sm' onclick='deleteDoc("${d.id}")'>Delete</button>
            </div>
          </div>
        </div>
      `).join('');
    }

    window.printDoc = function(id) {
      if (!isPro) {
        document.getElementById('payModal').classList.add('open');
        return;
      }
      const d = docs.find(x => x.id === id);
      if (!d) return;
      document.getElementById('printArea').innerHTML = `
        <h2>${esc(d.title)}</h2>
        <p>Category: ${esc(d.category)} | Screening Score: ${d.score}% | Date: ${new Date(d.date).toLocaleString()}</p>
        <img src='${d.img}' />
      `;
      window.print();
    };

    window.deleteDoc = function(id) {
      if (confirm('Remove this document from your vault?')) {
        docs = docs.filter(d => d.id !== id);
        saveState();
        renderVault();
      }
    };

    document.getElementById('btnUploadTrigger').addEventListener('click', e => {
      e.stopPropagation();
      document.getElementById('fileInput').click();
    });
    document.getElementById('dropZone').addEventListener('click', () => {
      document.getElementById('fileInput').click();
    });
    document.getElementById('dropZone').addEventListener('dragover', e => e.preventDefault());
    document.getElementById('dropZone').addEventListener('drop', e => {
      e.preventDefault();
      if (e.dataTransfer.files[0]) loadFileImage(e.dataTransfer.files[0]);
    });
    document.getElementById('fileInput').addEventListener('change', e => {
      if (e.target.files[0]) loadFileImage(e.target.files[0]);
    });

    document.querySelectorAll('.chip').forEach(ch => {
      ch.addEventListener('click', () => {
        document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        ch.classList.add('active');
        activeFilter = ch.dataset.filter;
        drawFilteredPreview();
      });
    });

    document.getElementById('btnOpenCam').addEventListener('click', async e => {
      e.stopPropagation();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('Camera API not supported on this browser; please use Choose File.');
        return;
      }
      try {
        camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        document.getElementById('videoEl').srcObject = camStream;
        document.getElementById('cameraModal').classList.add('open');
      } catch (err) {
        alert('Camera permission denied or unavailable.');
      }
    });

    function closeCamera() {
      if (camStream) camStream.getTracks().forEach(t => t.stop());
      camStream = null;
      document.getElementById('cameraModal').classList.remove('open');
    }
    document.getElementById('btnCloseCam').addEventListener('click', closeCamera);

    document.getElementById('btnSnapCam').addEventListener('click', () => {
      const video = document.getElementById('videoEl');
      const snap = document.createElement('canvas');
      snap.width = video.videoWidth || 800;
      snap.height = video.videoHeight || 600;
      snap.getContext('2d').drawImage(video, 0, 0, snap.width, snap.height);
      const img = new Image();
      img.onload = () => {
        sourceImage = img;
        isCameraCapture = true;
        detectedEditors = [];
        drawFilteredPreview();
        closeCamera();
      };
      img.src = snap.toDataURL('image/jpeg', 0.92);
    });

    document.getElementById('btnOpenPay').addEventListener('click', () => {
      document.getElementById('payModal').classList.add('open');
    });
    document.getElementById('btnClosePay').addEventListener('click', () => {
      document.getElementById('payModal').classList.remove('open');
    });
    document.getElementById('btnSimulatePay').addEventListener('click', () => {
      isPro = true;
      saveState();
      document.getElementById('payModal').classList.remove('open');
      renderVault();
      alert('Payment of $10.00 confirmed! SmartDoc Vault Pro is now unlocked for life.');
    });
    document.getElementById('btnApplyKey').addEventListener('click', () => {
      const key = document.getElementById('licenseInput').value.trim().toUpperCase();
      if (key === 'SMART10') {
        isPro = true;
        saveState();
        document.getElementById('payModal').classList.remove('open');
        renderVault();
        alert('License key accepted! Pro unlocked.');
      } else {
        alert('Invalid license key.');
      }
    });

    document.getElementById('btnPinSetup').addEventListener('click', () => {
      if (!isPro) { document.getElementById('payModal').classList.add('open'); return; }
      const p = prompt('Set a 4-digit Vault PIN (leave blank to remove PIN):', vaultPin);
      if (p !== null) {
        vaultPin = p.trim();
        saveState();
        alert(vaultPin ? 'Vault PIN saved!' : 'Vault PIN removed.');
      }
    });

    document.getElementById('btnBackup').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ docs, isPro }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'smartdoc_vault_backup.json';
      a.click();
    });

    document.getElementById('searchDocs').addEventListener('input', renderVault);
    document.getElementById('filterCatDocs').addEventListener('change', renderVault);

    if (vaultPin) {
      document.getElementById('pinModal').classList.add('open');
      document.getElementById('btnUnlockPin').addEventListener('click', () => {
        if (document.getElementById('pinInput').value === vaultPin) {
          document.getElementById('pinModal').classList.remove('open');
        } else {
          alert('Incorrect PIN');
        }
      });
    }

    renderVault();
  