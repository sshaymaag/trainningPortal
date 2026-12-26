function normalizeSearch(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function copyText(text, triggerBtn) {
  const value = String(text || '').trim();
  if (!value) return;

  const done = () => {
    if (!triggerBtn) return;
    const origHtml = triggerBtn.dataset.origHtml || triggerBtn.innerHTML;
    triggerBtn.dataset.origHtml = origHtml;
    triggerBtn.innerHTML = '<i class="fas fa-check text-success"></i>';
    setTimeout(() => {
      triggerBtn.innerHTML = origHtml;
    }, 1500);
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(value).then(done).catch(() => fallbackCopy(value, done));
  } else {
    fallbackCopy(value, done);
  }
}

function fallbackCopy(value, cb) {
  const ta = document.createElement('textarea');
  ta.value = value;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } catch (e) { }
  document.body.removeChild(ta);
  cb();
}

document.addEventListener('DOMContentLoaded', () => {
  // 1. Live course search autocomplete in header
  const searchInput = document.querySelector('#globalSearchInput');
  const resultsBox = document.querySelector('#searchAutocomplete');
  let searchTimer = null;

  if (searchInput && resultsBox) {
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim();
      clearTimeout(searchTimer);
      if (q.length < 1) {
        resultsBox.classList.add('d-none');
        resultsBox.innerHTML = '';
        return;
      }

      searchTimer = setTimeout(() => {
        fetch(`/api/cours?q=${encodeURIComponent(q)}`)
          .then((res) => (res.ok ? res.json() : []))
          .then((items) => {
            if (!Array.isArray(items) || items.length === 0) {
              resultsBox.innerHTML = `<a href="/search?q=${encodeURIComponent(q)}" class="lp-search-item text-muted">Rechercher « ${escapeHtml(q)} » dans tout le site →</a>`;
              resultsBox.classList.remove('d-none');
              return;
            }
            const html = items
              .slice(0, 6)
              .map((c) => {
                const badge =
                  Number(c.payant) === 0
                    ? '<span class="lp-badge lp-badge-free">Gratuit</span>'
                    : `<span class="lp-badge lp-badge-paid">${escapeHtml(String(c.montant))} €</span>`;
                return `<a href="/coursDetails/${c.id}" class="lp-search-item">
                  <span class="font-weight-semibold text-truncate mr-2">${escapeHtml(c.titre)}</span>
                  ${badge}
                </a>`;
              })
              .join('');
            resultsBox.innerHTML =
              html +
              `<a href="/search?q=${encodeURIComponent(q)}" class="lp-search-item bg-light text-primary font-weight-bold justify-content-center">Voir tous les résultats</a>`;
            resultsBox.classList.remove('d-none');
          })
          .catch(() => {
            resultsBox.classList.add('d-none');
          });
      }, 180);
    });

    document.addEventListener('click', (e) => {
      if (!searchInput.contains(e.target) && !resultsBox.contains(e.target)) {
        resultsBox.classList.add('d-none');
      }
    });
  }

  // 2. Searchable Navigation Dropdowns (Formations & Cours)
  document.querySelectorAll('.lp-searchable-nav-dropdown').forEach((dropdownLi) => {
    const input = dropdownLi.querySelector('.lp-dropdown-search');
    const clearBtn = dropdownLi.querySelector('.lp-dropdown-search-clear');
    const items = dropdownLi.querySelectorAll('.lp-dropdown-filter-item');
    const emptyState = dropdownLi.querySelector('.lp-dropdown-empty');
    if (!input) return;

    const filterItems = () => {
      const term = normalizeSearch(input.value);
      let visibleCount = 0;

      if (clearBtn) {
        clearBtn.classList.toggle('d-none', term.length === 0);
      }

      items.forEach((item) => {
        const hay = normalizeSearch(`${item.textContent} ${item.dataset.search || ''}`);
        const matches = !term || hay.includes(term);
        item.classList.toggle('d-none', !matches);
        item.classList.toggle('d-flex', matches);
        if (matches) visibleCount += 1;
      });

      if (emptyState) {
        emptyState.classList.toggle('d-none', visibleCount > 0 || items.length === 0);
      }
    };

    input.addEventListener('input', filterItems);

    // Prevent Bootstrap from closing the dropdown when interacting with search input
    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        input.value = '';
        filterItems();
        return;
      }
      e.stopPropagation();
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        input.value = '';
        filterItems();
        input.focus();
      });
    }

    // Focus search input automatically when dropdown opens on desktop
    if (window.jQuery) {
      window.jQuery(dropdownLi).on('shown.bs.dropdown', () => {
        if (window.innerWidth >= 992) {
          input.focus();
        }
      });
      window.jQuery(dropdownLi).on('hidden.bs.dropdown', () => {
        input.value = '';
        filterItems();
      });
    }
  });

  // 3. Reusable Searchable <select data-searchable-select> component
  document.querySelectorAll('select[data-searchable-select]').forEach((select) => {
    initSearchableSelect(select);
  });

  // 4. Copy buttons
  document.querySelectorAll('[data-copy-text]').forEach((btn) => {
    btn.addEventListener('click', () => {
      copyText(btn.dataset.copyText, btn);
    });
  });

  // 5. Multi-image upload preview for events and formations forms
  const initialInp = document.querySelector('#inpImage');
  const initialPreview = document.querySelector('#sp');
  const inpList = document.querySelector('#inplist');

  function bindImageInput(inputEl, wrapperEl) {
    if (!inputEl || !wrapperEl || !inpList) return;
    inputEl.addEventListener('change', (event) => {
      const file = event.target.files[0];
      if (!file || !file.type.startsWith('image/')) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        wrapperEl.classList.add('has-preview');
        const oldImg = wrapperEl.querySelector('img');
        if (oldImg) oldImg.remove();
        const oldBtn = wrapperEl.querySelector('input[type="button"]');
        if (oldBtn) oldBtn.remove();

        const btn = document.createElement('input');
        btn.type = 'button';
        btn.value = '×';
        btn.title = 'Retirer cette image';
        btn.addEventListener('click', () => wrapperEl.remove());

        const img = new Image();
        img.src = e.target.result;
        img.alt = file.name;

        wrapperEl.appendChild(btn);
        wrapperEl.appendChild(img);
      };
      reader.readAsDataURL(file);

      const hasEmptySlot = Array.from(inpList.querySelectorAll('input[type="file"]')).some(
        (el) => !el.files || el.files.length === 0
      );
      if (!hasEmptySlot) {
        addImageSlot();
      }
    });
  }

  function addImageSlot() {
    if (!inpList) return;
    const div = document.createElement('div');
    div.id = 'sp';
    div.className = 'btn';

    const inp = document.createElement('input');
    inp.type = 'file';
    inp.name = 'myImage';
    inp.accept = '.jpeg,.jpg,.png,.gif,.webp';

    div.appendChild(inp);
    inpList.appendChild(div);
    bindImageInput(inp, div);
  }

  if (initialInp && initialPreview && inpList) {
    bindImageInput(initialInp, initialPreview);
  }

  // 6. AJAX delete buttons for existing event/formation images
  document.querySelectorAll('.delete-image').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      const imageId = button.dataset.id;
      fetch(`/deleteImage/${imageId}`, { method: 'GET' })
        .then((res) => {
          if (res.ok) button.parentElement.remove();
        })
        .catch((err) => console.error(err));
    });
  });

  document.querySelectorAll('.delete-image2').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      const imageId = button.dataset.id;
      fetch(`/deleteImage2/${imageId}`, { method: 'GET' })
        .then((res) => {
          if (res.ok) button.parentElement.remove();
        })
        .catch((err) => console.error(err));
    });
  });

  // 7. NovaSkill AI Assistant floating chat widget
  initAiAssistant();
});

function initAiAssistant() {
  const root = document.querySelector('#nsAiAssistant');
  const toggleBtn = document.querySelector('#nsAiToggle');
  const closeBtn = document.querySelector('#nsAiClose');
  const clearBtn = document.querySelector('#nsAiClear');
  const panel = document.querySelector('#nsAiPanel');
  const messagesEl = document.querySelector('#nsAiMessages');
  const form = document.querySelector('#nsAiForm');
  const input = document.querySelector('#nsAiInput');

  if (!root || !toggleBtn || !panel || !messagesEl || !form || !input) return;

  const STORAGE_KEY = 'novaskill_chat_history_v1';
  let history = [];

  // Load the saved conversation
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) {
      history = saved.filter((m) => m && typeof m.content === 'string').slice(-30);
    }
  } catch (e) {
    history = [];
  }

  function saveHistory() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-30)));
    } catch (e) { }
  }

  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function appendMessage(role, content) {
    const div = document.createElement('div');
    div.className = `ns-ai-msg ${role === 'user' ? 'ns-ai-msg-user' : 'ns-ai-msg-bot'}`;
    div.setAttribute('dir', 'auto');
    div.textContent = content;
    messagesEl.appendChild(div);
    scrollToBottom();
  }

  function renderHistory() {
    messagesEl.innerHTML = '';
    history.forEach((m) => appendMessage(m.role, m.content));
  }

  function setOpen(open) {
    root.classList.toggle('is-open', open);
    panel.classList.toggle('d-none', !open);
    toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      scrollToBottom();
      setTimeout(() => input.focus(), 60);
    }
  }

  toggleBtn.addEventListener('click', () => {
    setOpen(panel.classList.contains('d-none'));
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', () => setOpen(false));
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      history = [];
      saveHistory();
      renderHistory();
      input.focus();
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sendBtn = document.querySelector('#nsAiSend');
    const text = input.value.trim();
    if (!text || sendBtn.disabled) return; // wait for the current answer
    input.value = '';

    const historyPayload = history.slice(-12);
    history.push({ role: 'user', content: text });
    saveHistory();
    appendMessage('user', text);

    // Show the loader
    appendMessage('bot', '');
    const loader = messagesEl.lastElementChild;
    loader.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Réflexion...';
    sendBtn.disabled = true;

    let reply;
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history: historyPayload })
      });
      const data = await res.json().catch(() => ({}));
      if (data && typeof data.reply === 'string' && data.reply.trim()) {
        reply = data.reply;
      } else if (!res.ok) {
        throw new Error('Server error');
      } else {
        reply = 'Une erreur est survenue. Réessayez.';
      }
    } catch (err) {
      reply = 'Une erreur est survenue. Réessayez.';
    }

    // Remove the loader and show the answer
    loader.remove();
    sendBtn.disabled = false;
    history.push({ role: 'bot', content: reply });
    saveHistory();
    appendMessage('bot', reply);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.classList.contains('d-none')) {
      setOpen(false);
    }
  });

  renderHistory();
}

function initSearchableSelect(select) {
  if (select.dataset.ssReady === '1') return;
  select.dataset.ssReady = '1';

  const placeholder = select.dataset.searchPlaceholder || 'Rechercher...';
  const wrap = document.createElement('div');
  wrap.className = 'lp-ss';

  // Insert wrapper around hidden native select (keeps form submission + required validation)
  select.parentNode.insertBefore(wrap, select);
  wrap.appendChild(select);
  select.classList.add('lp-ss-native');
  select.setAttribute('tabindex', '-1');

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'lp-ss-trigger form-control lp-form-control';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');

  const triggerContent = document.createElement('span');
  triggerContent.className = 'lp-ss-value text-truncate';
  const caret = document.createElement('i');
  caret.className = 'fas fa-chevron-down lp-ss-caret';
  trigger.appendChild(triggerContent);
  trigger.appendChild(caret);

  const panel = document.createElement('div');
  panel.className = 'lp-ss-panel shadow-lg d-none';

  const searchBox = document.createElement('div');
  searchBox.className = 'lp-dropdown-search-wrap';
  searchBox.innerHTML = `<i class="fas fa-search lp-dropdown-search-icon"></i>`;

  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.className = 'form-control form-control-sm lp-dropdown-search';
  searchInput.placeholder = placeholder;
  searchInput.autocomplete = 'off';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'lp-dropdown-search-clear d-none';
  clearBtn.innerHTML = '&times;';

  searchBox.appendChild(searchInput);
  searchBox.appendChild(clearBtn);

  const list = document.createElement('div');
  list.className = 'lp-ss-list';
  list.setAttribute('role', 'listbox');

  const emptyEl = document.createElement('div');
  emptyEl.className = 'lp-dropdown-empty d-none';
  emptyEl.innerHTML = '<i class="fas fa-search mr-1"></i>Aucun résultat';

  panel.appendChild(searchBox);
  panel.appendChild(list);
  panel.appendChild(emptyEl);

  wrap.appendChild(trigger);
  wrap.appendChild(panel);

  let activeIndex = -1;

  function updateTrigger() {
    const opt = select.options[select.selectedIndex];
    if (!opt) {
      triggerContent.innerHTML = '<span class="text-muted">Sélectionner...</span>';
      return;
    }
    const label = opt.dataset.label || opt.textContent.trim();
    const badge = opt.dataset.badge || '';
    triggerContent.innerHTML = badge
      ? `<span class="font-weight-semibold">${escapeHtml(label)}</span> <span class="lp-ss-inline-badge">${escapeHtml(badge)}</span>`
      : `<span class="font-weight-semibold">${escapeHtml(label)}</span>`;
  }

  function buildOptions(term = '') {
    const norm = normalizeSearch(term);
    list.innerHTML = '';
    activeIndex = -1;
    let count = 0;

    Array.from(select.options).forEach((opt, idx) => {
      const label = opt.dataset.label || opt.textContent.trim();
      const subtext = opt.dataset.subtext || '';
      const badge = opt.dataset.badge || '';
      const hay = normalizeSearch(`${label} ${subtext} ${badge} ${opt.value}`);
      if (norm && !hay.includes(norm)) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lp-ss-option' + (idx === select.selectedIndex ? ' is-selected' : '');
      btn.setAttribute('role', 'option');
      btn.dataset.index = String(idx);
      btn.innerHTML = `
        <div class="lp-ss-opt-main">
          <div class="lp-ss-opt-label text-truncate">${escapeHtml(label)}</div>
          ${subtext ? `<div class="lp-ss-opt-sub text-truncate">${escapeHtml(subtext)}</div>` : ''}
        </div>
        ${badge ? `<span class="lp-ss-opt-badge">${escapeHtml(badge)}</span>` : ''}
      `;
      btn.addEventListener('click', () => {
        select.selectedIndex = idx;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        updateTrigger();
        closePanel();
      });
      list.appendChild(btn);
      count += 1;
    });

    emptyEl.classList.toggle('d-none', count > 0);
    if (clearBtn) clearBtn.classList.toggle('d-none', !norm);
  }

  function openPanel() {
    // Close any other open searchable selects
    document.querySelectorAll('.lp-ss.is-open').forEach((other) => {
      if (other !== wrap) {
        other.classList.remove('is-open');
        const p = other.querySelector('.lp-ss-panel');
        if (p) p.classList.add('d-none');
        const t = other.querySelector('.lp-ss-trigger');
        if (t) t.setAttribute('aria-expanded', 'false');
      }
    });

    wrap.classList.add('is-open');
    panel.classList.remove('d-none');
    trigger.setAttribute('aria-expanded', 'true');
    searchInput.value = '';
    buildOptions('');
    setTimeout(() => searchInput.focus(), 10);
  }

  function closePanel() {
    wrap.classList.remove('is-open');
    panel.classList.add('d-none');
    trigger.setAttribute('aria-expanded', 'false');
  }

  trigger.addEventListener('click', () => {
    if (wrap.classList.contains('is-open')) {
      closePanel();
    } else {
      openPanel();
    }
  });

  searchInput.addEventListener('input', () => buildOptions(searchInput.value));

  searchInput.addEventListener('keydown', (e) => {
    const opts = Array.from(list.querySelectorAll('.lp-ss-option'));
    if (e.key === 'Escape') {
      closePanel();
      trigger.focus();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!opts.length) return;
      activeIndex = (activeIndex + 1) % opts.length;
      opts.forEach((o, i) => o.classList.toggle('is-active', i === activeIndex));
      opts[activeIndex].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!opts.length) return;
      activeIndex = (activeIndex - 1 + opts.length) % opts.length;
      opts.forEach((o, i) => o.classList.toggle('is-active', i === activeIndex));
      opts[activeIndex].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && opts[activeIndex]) {
        opts[activeIndex].click();
      } else if (opts.length === 1) {
        opts[0].click();
      }
    }
  });

  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    buildOptions('');
    searchInput.focus();
  });

  select.addEventListener('change', updateTrigger);

  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) {
      closePanel();
    }
  });

  updateTrigger();
}

// Homepage formation slider pagination helper
function showFormationPage(groupSelector, pageIdx, btnEl) {
  const pages = document.querySelectorAll(`${groupSelector} .lp-formation-page`);
  pages.forEach((p, idx) => {
    p.classList.toggle('d-none', idx !== pageIdx);
  });
  if (btnEl && btnEl.parentElement) {
    btnEl.parentElement.querySelectorAll('.lp-page-btn').forEach((b) => b.classList.remove('active'));
    btnEl.classList.add('active');
  }
}
