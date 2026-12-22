// Synchronized video gallery + Thinking Machines TOC, heading anchors, and figure zoom.
(function () {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // --- 1. Synchronized video gallery ---
  const gallery = document.querySelector('#video');
  const scenes = gallery ? [...gallery.querySelectorAll('.scene')] : [];
  const dialog = document.querySelector('#scene-dialog');
  const comparison = dialog ? dialog.querySelector('#comparison') : null;
  const controls = gallery ? gallery.querySelector('.transport') : null;

  if (gallery && dialog && controls) {
    const toggle = controls.querySelector('.toggle');
    const range = controls.querySelector('input');
    const counter = controls.querySelector('output');
    const marks = controls.querySelector('.marks');
    const end = Number(range.max);
    let frame = reducedMotion.matches ? end : 0;
    let playing = !reducedMotion.matches;
    let interval;
    let selected = 0;
    let highlighted = false;
    let detailHighlighted = true;

    function annotations(container) {
      return [...container.querySelectorAll('circle[data-path]')].map(ring => ({
        ring,
        track: ring.dataset.path.split(' ').map(point => point.split(','))
      }));
    }
    const tracks = annotations(gallery);
    let detailTracks = [];

    function show(index) {
      frame = index;
      document.body.style.setProperty('--frame', frame);
      for (const { ring, track } of [...tracks, ...detailTracks]) {
        const [x, y] = track[frame] || track[0];
        ring.setAttribute('cx', x);
        ring.setAttribute('cy', y);
      }
      range.value = frame;
      range.setAttribute('aria-valuetext', frame ? 'Frame ' + frame + ' of ' + end : 'Input frame');
      counter.value = String(frame).padStart(2, '0') + ' / ' + end;
    }

    function updatePlayback() {
      clearInterval(interval);
      if (playing && !document.hidden) {
        interval = setInterval(() => show((frame + 1) % (end + 1)), 250);
      }
      toggle.querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
      toggle.querySelector('span').textContent = (playing ? 'Pause' : 'Play') + (dialog.open ? '' : ' all');
    }

    function updateHighlights() {
      gallery.classList.toggle('show-marks', highlighted);
      dialog.classList.toggle('show-marks', detailHighlighted);
      marks.setAttribute('aria-pressed', dialog.open ? detailHighlighted : highlighted);
    }

    function changeScene(index) {
      selected = (index + scenes.length) % scenes.length;
      const scene = scenes[selected];
      dialog.querySelector('h2').textContent = scene.querySelector('.scene-name').textContent;
      dialog.querySelector('#observation').textContent = scene.nextElementSibling.textContent;
      comparison.replaceChildren(scene.querySelector('.views').cloneNode(true));
      detailTracks = annotations(comparison);
      show(frame);
    }

    for (const [i, scene] of scenes.entries()) {
      scene.disabled = false;
      scene.addEventListener('click', () => {
        changeScene(i);
        dialog.querySelector('#dialog-transport').append(controls);
        dialog.showModal();
        updatePlayback();
        updateHighlights();
      });
    }
    dialog.querySelector('.next').onclick = () => changeScene(selected + 1);
    dialog.querySelector('.prev').onclick = () => changeScene(selected - 1);
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientY < r.top || event.clientX > r.right || event.clientY > r.bottom) {
        dialog.close();
      }
    });
    dialog.addEventListener('keydown', event => {
      if (event.target === range) return;
      if (event.key === 'ArrowLeft') changeScene(selected - 1);
      if (event.key === 'ArrowRight') changeScene(selected + 1);
    });
    dialog.addEventListener('close', () => {
      gallery.querySelector('.section-head').append(controls);
      comparison.replaceChildren();
      detailTracks = [];
      updateHighlights();
      updatePlayback();
    });
    toggle.onclick = () => {
      playing = !playing;
      updatePlayback();
    };
    range.oninput = () => {
      playing = false;
      updatePlayback();
      show(Number(range.value));
    };
    marks.onclick = () => {
      if (dialog.open) detailHighlighted = !detailHighlighted;
      else highlighted = !highlighted;
      updateHighlights();
    };
    document.addEventListener('visibilitychange', updatePlayback);
    reducedMotion.addEventListener('change', event => {
      if (event.matches) {
        playing = false;
        updatePlayback();
      }
    });
    window.addEventListener('beforeprint', () => {
      clearInterval(interval);
      for (const scene of scenes) {
        const poster = Number(scene.closest('figure').style.getPropertyValue('--poster'));
        for (const { ring, track } of annotations(scene)) {
          const [x, y] = track[poster] || track[0];
          ring.setAttribute('cx', x);
          ring.setAttribute('cy', y);
        }
      }
    });
    window.addEventListener('afterprint', () => {
      show(frame);
      updatePlayback();
    });
    controls.hidden = false;
    show(frame);
    updateHighlights();
    updatePlayback();
  }

  // --- 2. Left TOC active marker + smooth scrolling + collision fade ---
  const toc = document.getElementById('left-toc');
  const article = document.querySelector('#main.post article.content');
  if (toc && article) {
    const marker = document.createElement('span');
    marker.className = 'toc-active-marker';
    marker.setAttribute('aria-hidden', 'true');
    toc.appendChild(marker);

    const entries = [...toc.querySelectorAll('a[href^="#"]')].map(link => {
      const id = decodeURIComponent(link.getAttribute('href').slice(1));
      const target = document.getElementById(id);
      return target ? { link, item: link.closest('.toc-item'), target } : null;
    }).filter(Boolean);

    let current = null;
    let rafId = null;

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    let scrollAnim = null;
    function smoothScrollTo(destY) {
      if (scrollAnim !== null) cancelAnimationFrame(scrollAnim);
      if (reducedMotion.matches) {
        window.scrollTo(0, destY);
        return;
      }
      const startY = window.pageYOffset;
      const diff = destY - startY;
      const duration = Math.min(850, Math.max(320, Math.abs(diff) * 0.25));
      const t0 = performance.now();
      function step(now) {
        const p = Math.min(1, (now - t0) / duration);
        window.scrollTo(0, startY + diff * easeInOutCubic(p));
        scrollAnim = p < 1 ? requestAnimationFrame(step) : null;
      }
      scrollAnim = requestAnimationFrame(step);
    }

    function placeMarker(entry) {
      if (!entry) {
        toc.classList.remove('has-active-marker');
        return;
      }
      const lr = entry.link.getBoundingClientRect();
      const tr = toc.getBoundingClientRect();
      if (lr.height === 0) return;
      const lineH = parseFloat(getComputedStyle(entry.link).lineHeight) || lr.height;
      const y = lr.top - tr.top + toc.scrollTop + Math.min(lr.height, lineH) / 2;
      marker.style.setProperty('--toc-active-marker-y', y + 'px');
      toc.classList.add('has-active-marker');
    }

    function setActive(entry) {
      if (current === entry) {
        placeMarker(entry);
        return;
      }
      for (const e of entries) {
        e.link.classList.remove('is-active');
        e.link.removeAttribute('aria-current');
      }
      current = entry;
      if (entry) {
        entry.link.classList.add('is-active');
        entry.link.setAttribute('aria-current', 'location');
      }
      placeMarker(entry);
    }

    function pickActive() {
      if (!entries.length) return null;
      const docHeight = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
      if (window.pageYOffset + window.innerHeight >= docHeight - 2) {
        return entries[entries.length - 1];
      }
      const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const threshold = window.pageYOffset + pad + 32;
      let active = entries[0];
      for (const e of entries) {
        if (e.target.getBoundingClientRect().top + window.pageYOffset <= threshold) {
          active = e;
        }
      }
      return active;
    }

    function updateToc() {
      rafId = null;
      setActive(pickActive());
    }

    function scheduleToc() {
      if (rafId === null) rafId = requestAnimationFrame(updateToc);
    }

    scheduleToc();
    window.addEventListener('scroll', scheduleToc, { passive: true });
    window.addEventListener('resize', scheduleToc);
    window.addEventListener('load', scheduleToc);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(scheduleToc).catch(() => {});
    }

    toc.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || !toc.contains(link)) return;
      const href = link.getAttribute('href');
      const target = document.getElementById(decodeURIComponent(href.slice(1)));
      if (!target) return;
      event.preventDefault();
      const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const dest = Math.max(0, target.getBoundingClientRect().top + window.pageYOffset - pad);
      history.pushState(null, '', href);
      smoothScrollTo(dest);
    });

    const backToTop = document.getElementById('back-to-top');
    if (backToTop) {
      backToTop.addEventListener('click', event => {
        event.preventDefault();
        history.pushState(null, '', '#top');
        smoothScrollTo(0);
      });
    }
  }

  // --- 3. Hover section '#' anchors (Thinking Machines post.min.js behavior) ---
  if (article) {
    for (const heading of article.querySelectorAll('h2')) {
      const section = heading.closest('section');
      const id = heading.id || (section && section.id);
      if (!id || heading.querySelector('.heading-anchor')) continue;
      const wrap = document.createElement('span');
      wrap.className = 'heading-text';
      while (heading.firstChild) wrap.appendChild(heading.firstChild);
      const anchor = document.createElement('a');
      anchor.className = 'heading-anchor';
      anchor.href = '#' + id;
      anchor.setAttribute('aria-label', 'Link to this section');
      anchor.setAttribute('title', 'Copy link to section');
      anchor.textContent = '#';
      anchor.addEventListener('click', event => {
        event.preventDefault();
        const url = new URL(window.location.href);
        url.hash = id;
        history.pushState(null, '', url.hash);
        heading.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(url.toString()).catch(() => {});
        }
      });
      wrap.appendChild(anchor);
      heading.appendChild(wrap);
    }

    // Prevent accidental image dragging inside post
    const postRoot = document.getElementById('main') || article;
    for (const img of postRoot.querySelectorAll('img')) {
      img.setAttribute('draggable', 'false');
      img.addEventListener('dragstart', e => e.preventDefault());
    }

    // Copy-to-clipboard button on code/citation blocks (Thinking Machines post.min.js)
    const copyIcon = '<svg aria-hidden="true" focusable="false" role="img" viewBox="0 0 16 16" width="1rem" height="1rem" fill="currentColor"><path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"></path><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"></path></svg>';
    const checkIcon = '<svg aria-hidden="true" focusable="false" role="img" viewBox="0 0 16 16" width="1rem" height="1rem" fill="currentColor"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"></path></svg>';
    for (const code of article.querySelectorAll('pre > code')) {
      const pre = code.parentNode;
      if (pre.parentNode.classList.contains('code-block-wrapper')) continue;
      const wrapper = document.createElement('div');
      wrapper.className = 'code-block-wrapper';
      pre.parentNode.insertBefore(wrapper, pre);
      wrapper.appendChild(pre);
      const btn = document.createElement('button');
      btn.className = 'copy-button';
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Copy citation to clipboard');
      btn.setAttribute('title', 'Copy code');
      btn.innerHTML = copyIcon;
      btn.addEventListener('click', () => {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(code.textContent).then(() => {
          btn.innerHTML = checkIcon;
          setTimeout(() => { btn.innerHTML = copyIcon; }, 1600);
        }).catch(() => {});
      });
      wrapper.appendChild(btn);
    }
  }

  // --- 4. Pure-white click-to-zoom lightbox for figures ---
  const zoomOverlay = document.getElementById('zoom-overlay');
  const zoomImage = document.getElementById('zoom-image');
  const zoomRoot = document.getElementById('main') || article;
  if (zoomOverlay && zoomImage && zoomRoot) {
    function closeZoom() {
      zoomOverlay.hidden = true;
      zoomImage.removeAttribute('src');
      zoomImage.alt = '';
    }
    for (const img of zoomRoot.querySelectorAll('img[data-zoomable="true"]')) {
      img.addEventListener('click', () => {
        zoomImage.src = img.currentSrc || img.src;
        zoomImage.alt = img.alt || '';
        zoomOverlay.hidden = false;
      });
    }
    zoomOverlay.addEventListener('click', closeZoom);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !zoomOverlay.hidden) closeZoom();
    });
  }
})();
