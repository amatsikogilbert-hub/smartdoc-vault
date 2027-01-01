    function showModal(id) {
      const modal = document.getElementById(id);
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      const first = modal.querySelector('input,button');
      if (first) first.focus();
    }

    function hideModal(id) {
      const modal = document.getElementById(id);
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
    }

    function renderVault() {
      const badge = document.getElementById('proBadge');
      badge.textContent = isPro ? 'PRO DEMO ACTIVE' : 'FREE TIER (' + docs.length + '/2 Docs)';
      badge.className = 'badge' + (isPro ? ' pro' : '');
      document.getElementById('btnOpenPay').style.display = isPro ? 'none' : 'inline-flex';
      document.getElementById('vaultCountBadge').textContent = docs.length;

      const q = document.getElementById('searchDocs').value.trim().toLowerCase();
      const cat = document.getElementById('filterCatDocs').value;
      const filtered = docs.filter(d =>
        (!q || String(d.title || '').toLowerCase().includes(q) || String(d.idNum || '').toLowerCase().includes(q)) &&
        (!cat || d.category === cat)
      );
      const grid = document.getElementById('vaultGrid');
      if (filtered.length === 0) {
        const isEmpty = docs.length === 0;
        grid.innerHTML = `<div class="empty-state"><span class="empty-art" aria-hidden="true">${isEmpty ? '▤' : '⌕'}</span><strong>${isEmpty ? 'Your vault is ready' : 'No matches found'}</strong><p>${isEmpty ? 'Choose a document image to start a local copy. The original stays with you.' : 'Try another search or category filter.'}</p></div>`;
        return;
      }
      grid.innerHTML = filtered.map(d => {
        const image = typeof d.img === 'string' && d.img.startsWith('data:image/') ? d.img : '';
        return `<article class="doc-card">
          ${image ? `<img class="doc-thumb" src="${esc(image)}" alt="Preview of ${esc(d.title)}" loading="lazy" />` : '<div class="doc-thumb" role="img" aria-label="Preview image unavailable"></div>'}
          <div class="doc-body">
            <span class="quality-pill">${d.scoreType === 'image-readiness-v1' ? '✓ ' + (Number(d.score) || 0) + '% image readiness' : 'Legacy screening score · not authenticity'}</span>
            <div class="doc-title">${esc(d.title)}</div>
            <div class="doc-meta">${esc(d.category)}${d.idNum ? ' · ' + esc(d.idNum) : ''}</div>
            <div class="doc-meta">Saved ${Number.isNaN(Date.parse(d.date)) ? 'date unavailable' : new Date(d.date).toLocaleDateString()}</div>
            <div class="doc-actions"><button class="btn btn-ghost btn-sm" type="button" data-action="print" data-id="${esc(d.id)}">Print summary</button><button class="btn btn-danger btn-sm" type="button" data-action="delete" data-id="${esc(d.id)}">Delete</button></div>
          </div>
        </article>`;
      }).join('');
    }

    window.printDoc = function(id) {
      if (!isPro) { showModal('payModal'); return; }
      const d = docs.find(x => x.id === id);
      if (!d) return;
      document.getElementById('printArea').innerHTML = `<h2>${esc(d.title)}</h2><p>Category: ${esc(d.category)} · ${d.scoreType === 'image-readiness-v1' ? 'Image readiness: ' + (Number(d.score) || 0) + '%' : 'Legacy screening score (not an authenticity result)'} · Date saved: ${esc(new Date(d.date).toLocaleString())}</p><p>Image checks do not confirm document authenticity.</p>${typeof d.img === 'string' && d.img.startsWith('data:image/') ? `<img src="${esc(d.img)}" alt="Saved document copy" />` : ''}`;
      window.print();
    };

    window.deleteDoc = function(id) {
      const target = docs.find(d => d.id === id);
      if (!target || !confirm('Permanently remove this saved copy from this browser?')) return;
      const previousDocs = docs;
      docs = docs.filter(d => d.id !== id);
      if (!saveState()) { docs = previousDocs; return; }
      renderVault();
      const feedback = document.getElementById('appFeedback');
      if (feedback) feedback.textContent = 'Saved copy removed from this browser.';
    };

    document.getElementById('btnUploadTrigger').addEventListener('click', e => {
      e.stopPropagation();
      document.getElementById('fileInput').click();
    });
    document.getElementById('dropZone').addEventListener('click', e => {
      if (!e.target.closest('button')) document.getElementById('fileInput').click();
    });
    document.getElementById('dropZone').addEventListener('keydown', e => {
      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        document.getElementById('fileInput').click();
      }
    });
    document.getElementById('dropZone').addEventListener('dragover', e => {
      e.preventDefault();
      e.currentTarget.classList.add('is-dragging');
    });
    document.getElementById('dropZone').addEventListener('dragleave', e => e.currentTarget.classList.remove('is-dragging'));
    document.getElementById('dropZone').addEventListener('drop', e => {
      e.preventDefault();
      e.currentTarget.classList.remove('is-dragging');
      if (e.dataTransfer.files[0]) loadFileImage(e.dataTransfer.files[0]);
    });
    document.getElementById('fileInput').addEventListener('change', e => {
      if (e.target.files[0]) loadFileImage(e.target.files[0]);
      e.target.value = '';
    });

    document.querySelectorAll('.chip').forEach(ch => {
      ch.addEventListener('click', () => {
        document.querySelectorAll('.chip').forEach(c => {
          c.classList.remove('active');
          c.setAttribute('aria-pressed', 'false');
        });
        ch.classList.add('active');
        ch.setAttribute('aria-pressed', 'true');
        activeFilter = ch.dataset.filter;
        drawFilteredPreview();
      });
    });
