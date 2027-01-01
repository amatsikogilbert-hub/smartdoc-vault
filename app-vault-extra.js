    document.getElementById('btnOpenCam').addEventListener('click', async e => {
      e.stopPropagation();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('Camera access is not available here. Please choose an image instead.');
        return;
      }
      try {
        camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        document.getElementById('videoEl').srcObject = camStream;
        showModal('cameraModal');
      } catch (err) {
        alert('Camera permission was denied or the camera is unavailable. You can still choose an image.');
      }
    });

    function closeCamera() {
      if (camStream) camStream.getTracks().forEach(t => t.stop());
      camStream = null;
      document.getElementById('videoEl').srcObject = null;
      hideModal('cameraModal');
      document.getElementById('btnOpenCam').focus();
    }
    document.getElementById('btnCloseCam').addEventListener('click', closeCamera);
    document.getElementById('btnCancelCam').addEventListener('click', closeCamera);
    document.getElementById('cameraModal').addEventListener('click', e => { if (e.target === e.currentTarget) closeCamera(); });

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
        document.getElementById('previewHint').textContent = 'Camera image';
        closeCamera();
      };
      img.src = snap.toDataURL('image/jpeg', 0.92);
    });

    document.getElementById('btnOpenPay').addEventListener('click', () => showModal('payModal'));
    document.getElementById('btnClosePay').addEventListener('click', () => { hideModal('payModal'); document.getElementById('btnOpenPay').focus(); });
    document.getElementById('btnClosePayIcon').addEventListener('click', () => { hideModal('payModal'); document.getElementById('btnOpenPay').focus(); });
    document.getElementById('payModal').addEventListener('click', e => { if (e.target === e.currentTarget) hideModal('payModal'); });
    document.getElementById('btnSimulatePay').addEventListener('click', () => {
      isPro = true;
      if (!saveState()) { isPro = false; return; }
      hideModal('payModal');
      renderVault();
      alert('Demo upgrade enabled. No payment was processed.');
    });
    document.getElementById('btnApplyKey').addEventListener('click', () => {
      const key = document.getElementById('licenseInput').value.trim().toUpperCase();
      if (key === 'SMART10') {
        isPro = true;
        if (!saveState()) { isPro = false; return; }
        hideModal('payModal');
        renderVault();
        alert('Demo key accepted. No paid licence was issued.');
      } else {
        alert('That demo key was not recognized.');
      }
    });

    document.getElementById('btnPinSetup').addEventListener('click', () => {
      if (!isPro) { showModal('payModal'); return; }
      const p = prompt('Demo only: this PIN is stored in plain browser storage and does not protect files. Enter a PIN, or leave blank to remove it:', vaultPin);
      if (p !== null) {
        const previousPin = vaultPin;
        vaultPin = p.trim();
        if (!saveState()) { vaultPin = previousPin; return; }
        alert(vaultPin ? 'Demo page PIN saved; it does not encrypt or protect files.' : 'Demo page PIN removed.');
      }
    });

    document.getElementById('btnBackup').addEventListener('click', () => {
      try {
        const blob = new Blob([JSON.stringify({ docs, isPro }, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'smartdoc_vault_backup.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        const feedback = document.getElementById('appFeedback');
        if (feedback) feedback.textContent = 'Backup exported. The JSON file includes saved document images and is not encrypted.';
      } catch (e) {
        alert('The backup could not be created in this browser.');
      }
    });

    document.getElementById('vaultGrid').addEventListener('click', e => {
      const button = e.target.closest('button[data-action]');
      if (!button) return;
      const id = button.dataset.id;
      if (button.dataset.action === 'delete') window.deleteDoc(id);
      if (button.dataset.action === 'print') window.printDoc(id);
    });
    document.getElementById('searchDocs').addEventListener('input', renderVault);
    document.getElementById('filterCatDocs').addEventListener('change', renderVault);

    if (vaultPin) {
      showModal('pinModal');
      document.getElementById('btnUnlockPin').addEventListener('click', () => {
        if (document.getElementById('pinInput').value === vaultPin) {
          hideModal('pinModal');
          document.getElementById('btnPinSetup').focus();
        } else {
          document.getElementById('pinInput').value = '';
          document.getElementById('pinInput').setAttribute('aria-invalid', 'true');
          alert('Incorrect demo PIN. This PIN is not a security boundary.');
          document.getElementById('pinInput').focus();
        }
      });
      document.getElementById('pinInput').addEventListener('input', e => e.target.removeAttribute('aria-invalid'));
      document.getElementById('pinInput').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('btnUnlockPin').click(); });
    }

    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (document.getElementById('cameraModal').classList.contains('open')) closeCamera();
      else if (document.getElementById('payModal').classList.contains('open')) hideModal('payModal');
    });
    renderVault();
