(() => {
  const locale = document.documentElement.lang;
  const siteUrl = document.body.dataset.guideUrl;
  const { legacyGuide, legacyAnchors } = document.body.dataset;
  if (legacyGuide && legacyAnchors) {
    const movedAnchors = new Set(legacyAnchors.split(' '));
    const followMovedAnchor = () => {
      if (movedAnchors.has(location.hash.slice(1))) location.replace(legacyGuide + location.search + location.hash);
    };
    followMovedAnchor();
    window.addEventListener('hashchange', followMovedAnchor);
  }
  const text = locale === 'es' ? {
    progress: (count, total) => `${count} de ${total} pasos completados`,
    shortReport: 'Describe la corrección con al menos ocho caracteres.',
    reportFields: ['Guía', 'Sección', 'Plataforma', 'Versión del juego', 'Sin especificar'],
    longReport: 'El informe es largo. Cópialo en un correo para conservar todos los detalles.',
    readyReport: 'El borrador está listo para enviar desde tu aplicación de correo. Si no se abre, copia el informe.',
    copiedReport: 'Informe copiado. Pégalo en un correo cuando quieras enviarlo.',
    selectReport: 'Copia el texto seleccionado y pégalo en un correo.',
    installed: 'La guía ya está abierta como aplicación instalada. Puedes copiar su enlace para usarla en otro dispositivo.',
    installFailed: 'Tu navegador no abrió el aviso de instalación. Usa los pasos indicados para guardar la guía.',
    copiedLink: 'Enlace de la guía copiado.',
    selectLink: 'Copia el enlace seleccionado.',
  } : {
    progress: (count, total) => `${count} of ${total} steps checked`,
    shortReport: 'Please describe the correction in at least eight characters.',
    reportFields: ['Guide', 'Section', 'Platform', 'Game version', 'Not specified'],
    longReport: 'This report is long. Copy it into an email to keep every detail.',
    readyReport: 'Your draft is ready to send in your mail app. If the app does not open, copy the report.',
    copiedReport: 'Report copied. Paste it into an email when you are ready.',
    selectReport: 'Select and copy the report text, then paste it into an email.',
    installed: 'The guide is already open as an installed app. You can copy its link to use on another device.',
    installFailed: 'Your browser did not open the install prompt. Use the steps above to keep the guide.',
    copiedLink: 'Site link copied.',
    selectLink: 'Copy the selected site link.',
  };
  const query = (selector) => document.querySelector(selector);
  const display = (element, message) => {
    element.textContent = message;
    element.hidden = false;
  };
  const track = (name, props) => {
    if (location.hostname === 'killdemocracy.com') window.plausible?.(name, { props });
  };

  const frame = query('.player-frame iframe');
  if (frame) {
    const embed = new URL(frame.src);
    document.querySelectorAll('[data-jump]').forEach(link => link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !navigator.onLine) return;
      event.preventDefault();
      const start = link.dataset.jump;
      embed.searchParams.set('start', start);
      embed.searchParams.set('autoplay', '1');
      frame.src = embed.href;
      query('[data-jump][aria-current]')?.removeAttribute('aria-current');
      link.setAttribute('aria-current', 'true');
      const external = query('#video .watch-header a');
      external.href = link.href;
      if (frame.getBoundingClientRect().top < 76 || frame.getBoundingClientRect().bottom > innerHeight) {
        frame.scrollIntoView({ block: 'center' });
      }
      track('Playthrough Chapter', { start, language: locale });
    }));
  }

  // Keep each comparison usable as a set of links when scripting is unavailable.
  for (const group of document.querySelectorAll('[data-picker]')) {
    const links = [...group.querySelectorAll('nav a[aria-controls]')];
    const panels = links.map(link => document.getElementById(link.getAttribute('aria-controls')));
    if (!links.length || panels.some(panel => !panel)) continue;
    const select = current => links.forEach((link,i) => {
      if (i === current) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
      panels[i].hidden = i !== current;
    });
    const fromHash = () => links.findIndex(link => link.hash === location.hash);
    select(Math.max(0, fromHash()));
    for (const [i,link] of links.entries()) {
      link.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        select(i);
        if (location.hash !== link.hash) history.replaceState(history.state, '', link.hash);
      });
    }
    window.addEventListener('hashchange', () => {
      const index = fromHash();
      if (index >= 0) {
        select(index);
        group.scrollIntoView({ block: 'start' });
      }
    });
    if (fromHash() >= 0) window.addEventListener('load', () => {
      if (fromHash() >= 0) group.scrollIntoView({ block: 'start', behavior: 'instant' });
    }, {once:true});
  }

  const viewer = query('.shot-dialog');
  if (viewer?.showModal) {
    const panel = viewer.querySelector('.image-viewport');
    const photo = panel.querySelector('img');
    const size = viewer.querySelector('[data-size]');
    const setZoom = value => {
      panel.classList.toggle('actual', value);
      size.setAttribute('aria-pressed', String(value));
      panel.scrollTo(0, 0);
    };
    size.addEventListener('click', () => setZoom(!panel.classList.contains('actual')));
    for (const link of document.querySelectorAll('a.zoomable')) {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        photo.src = link.href;
        photo.alt = link.querySelector('img').alt;
        viewer.querySelector('#shot-title').textContent = photo.alt;
        setZoom(false);
        viewer.showModal();
      });
    }
    viewer.addEventListener('click', event => {
      if (event.target === viewer) viewer.close();
    });
    viewer.addEventListener('close', () => photo.removeAttribute('src'));
  }

  const progress = query('[data-checklist]');
  if (progress) {
    const controls = [...progress.querySelectorAll('input')];
    const storageKey = 'killdemocracy-guide:first-run';
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) controls.forEach((input) => { input.checked = saved.includes(input.value); });
    } catch {
      // The checklist can still be used when browser storage is unavailable.
    }
    const update = () => {
      const checked = controls.filter((input) => input.checked).map((input) => input.value);
      query('[data-progress]').textContent = text.progress(checked.length, controls.length);
      try {
        localStorage.setItem(storageKey, JSON.stringify(checked));
      } catch {
        // Keep the current page state if persistence is disabled.
      }
    };
    document.querySelectorAll('[data-progress-control]').forEach((item) => { item.hidden = false; });
    progress.addEventListener('change', update);
    query('[data-reset-progress]').addEventListener('click', () => {
      controls.forEach((input) => { input.checked = false; });
      update();
    });
    update();
  }

  const form = query('[data-feedback]');
  if (form) {
    const section = form.elements.namedItem('section');
    const message = form.elements.namedItem('message');
    const preview = query('[data-report-draft]');
    const wrapper = query('[data-draft-wrapper]');
    const status = query('[data-form-status]');
    form.hidden = false;

    const reportText = () => {
      const cleaned = message.value.trim();
      message.setCustomValidity(cleaned.length >= 8 ? '' : text.shortReport);
      if (!form.reportValidity()) return '';
      const values = new FormData(form);
      const version = values.get('version').trim().replace(/\s+/g, ' ');
      const [guideLabel, sectionLabel, platformLabel, versionLabel, unknown] = text.reportFields;
      return [
        form.dataset.subject,
        `${guideLabel}: ${siteUrl}#feedback`,
        `${sectionLabel}: ${section.selectedOptions[0]?.textContent || section.value}`,
        `${platformLabel}: ${values.get('platform')}`,
        `${versionLabel}: ${version || unknown}`,
        '',
        cleaned,
      ].join('\n');
    };
    const showDraft = (report, select = false) => {
      preview.value = report;
      wrapper.hidden = false;
      if (select) {
        preview.focus();
        preview.select();
      }
    };
    form.addEventListener('input', () => {
      message.setCustomValidity('');
      wrapper.hidden = true;
      status.hidden = true;
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const report = reportText();
      if (!report) return;
      const draft = `mailto:${form.dataset.recipient}?subject=${encodeURIComponent(form.dataset.subject)}&body=${encodeURIComponent(report)}`;
      showDraft(report);
      if (draft.length > 1900) {
        display(status, text.longReport);
        return;
      }
      display(status, text.readyReport);
      track('Correction Draft Opened', { section: section.value, language: locale });
      location.href = draft;
    });
    query('[data-copy-report]').addEventListener('click', async () => {
      const report = reportText();
      if (!report) return;
      try {
        await navigator.clipboard.writeText(report);
        display(status, text.copiedReport);
      } catch {
        showDraft(report, true);
        display(status, text.selectReport);
      }
    });
    document.querySelectorAll('[data-report]').forEach((link) => link.addEventListener('click', () => {
      section.value = link.dataset.report;
      wrapper.hidden = true;
      status.hidden = true;
    }));
  }

  const install = query('[data-install]');
  const dialog = query('[data-install-dialog]');
  if (dialog?.showModal) {
    const status = query('[data-install-status]');
    const help = query('[data-install-help]');
    const siteLink = query('[data-site-link]');
    let installPrompt;
    const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    install.hidden = false;
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      installPrompt = event;
      track('PWA Install Available');
    });
    window.addEventListener('appinstalled', () => {
      installPrompt = undefined;
      track('PWA Installed');
    });
    const openHelp = (note) => {
      status.hidden = true;
      query('[data-site-link-wrapper]').hidden = true;
      if (installed()) help.textContent = text.installed;
      if (note) display(status, note);
      if (!dialog.open) dialog.showModal();
      track('PWA Install Help');
    };
    install.addEventListener('click', async () => {
      track('PWA Install Click');
      if (!installPrompt || installed()) {
        openHelp();
        return;
      }
      const event = installPrompt;
      installPrompt = undefined;
      try {
        await event.prompt();
        const result = await event.userChoice;
        track('PWA Install Result', { result: result.outcome });
        if (result.outcome !== 'accepted') openHelp();
      } catch {
        openHelp(text.installFailed);
      }
    });
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    query('[data-copy-site]').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(siteUrl);
        display(status, text.copiedLink);
        track('PWA Link Copied');
      } catch {
        query('[data-site-link-wrapper]').hidden = false;
        siteLink.focus();
        siteLink.select();
        display(status, text.selectLink);
      }
    });
  }

  if (query('#guide-copy') || frame) {
    document.querySelectorAll('[data-guide-language]').forEach((link) => link.addEventListener('click', () => {
      const anchor = document.getElementById(location.hash.slice(1));
      link.hash = anchor ? location.hash : '';
    }));
  }
  document.querySelectorAll('[data-guide-topic]').forEach((link) => link.addEventListener('click', () => {
    track('Guide Section Opened', { section: link.dataset.guideTopic, language: locale });
  }));
  document.querySelectorAll('.store-group a').forEach((link) => link.addEventListener('click', () => {
    track('Official Store Opened', { store: link.hostname === 'apps.apple.com' ? 'App Store' : 'Google Play', language: locale });
  }));
  document.querySelectorAll('.contents a[href^="#"], .quick-links a[href^="#"]').forEach((link) => link.addEventListener('click', () => {
    document.querySelector('.contents a[aria-current]')?.removeAttribute('aria-current');
    if (link.closest('.contents')) link.setAttribute('aria-current', 'location');
    track('Guide Section Opened', { section: link.hash.slice(1), language: locale });
  }));

  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js').catch(() => track('PWA Service Worker Error'));
  }
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) {
    track('PWA Page View');
    try {
      if (!sessionStorage.getItem('killdemocracy-guide:pwa-session')) {
        sessionStorage.setItem('killdemocracy-guide:pwa-session', '1');
        track('PWA Session');
      }
    } catch {
      // Session telemetry is optional when storage is blocked.
    }
  }
})();
