(function () {
  'use strict';

  const STEPS = [
    {
      id: 'tape-on',
      title: 'Arraste no rodapé para colar a fita crepe',
      wrongMsg: 'Primeiro proteja o rodapé com a fita crepe para não sujar!'
    },
    {
      id: 'putty',
      title: 'Passe massa corrida em todas as rachaduras',
      wrongMsg: 'Antes de lixar ou pintar, tampe as rachaduras com massa!'
    },
    {
      id: 'sand',
      title: 'Esfregue a lixa para deixar a parede lisa',
      wrongMsg: 'A parede ainda está áspera! Lixe bem antes de passar tinta.'
    },
    {
      id: 'roller',
      title: 'Escolha uma cor e pinte toda a parede com o rolo',
      wrongMsg: 'Ainda falta pintar a parede com o rolo!'
    },
    {
      id: 'tape-off',
      title: 'Arraste no rodapé para retirar a fita crepe',
      wrongMsg: 'Agora falta só retirar a fita crepe do rodapé!'
    }
  ];

  const CRACK_POSITIONS = [
    { x: 22, y: 28 },
    { x: 74, y: 26 },
    { x: 35, y: 66 },
    { x: 78, y: 68 },
    { x: 52, y: 42 }
  ];

  const GRID_COLS = 14;
  const GRID_ROWS = 8;

  const state = {
    stepIndex: 0,
    isPointerDown: false,
    paintColor: '#2563EB',
    tapeProgress: 0,
    tapeOffProgress: 0,
    cracksFilled: new Set(),
    sandCells: new Set(),
    paintCells: new Set(),
    particles: [],
    feedbackTimer: null,
    finished: false
  };

  const el = {
    stepBadge: document.getElementById('step-badge'),
    stepTitle: document.getElementById('step-title'),
    progressFill: document.getElementById('progress-fill'),
    progressText: document.getElementById('progress-text'),
    colorPicker: document.getElementById('color-picker'),
    wallSurface: document.getElementById('wall-surface'),
    canvasPaint: document.getElementById('canvas-paint'),
    canvasGrime: document.getElementById('canvas-grime'),
    canvasFx: document.getElementById('canvas-fx'),
    cracksLayer: document.getElementById('cracks-layer'),
    tapeGuide: document.getElementById('tape-guide'),
    tapeStrip: document.getElementById('tape-strip'),
    dropcloth: document.getElementById('dropcloth'),
    toolCursor: document.getElementById('tool-cursor'),
    toolButtons: Array.from(document.querySelectorAll('.tool-btn')),
    colorDots: Array.from(document.querySelectorAll('.color-dot')),
    feedbackPill: document.getElementById('feedback-pill'),
    finishOverlay: document.getElementById('finish-overlay'),
    btnReplay: document.getElementById('btn-replay'),
    btnMenu: document.getElementById('btn-menu')
  };

  const ctxPaint = el.canvasPaint.getContext('2d');
  const ctxGrime = el.canvasGrime.getContext('2d');
  const ctxFx = el.canvasFx.getContext('2d');

  // Bloqueia menu de contexto
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  function showFeedback(text) {
    el.feedbackPill.textContent = text;
    el.feedbackPill.classList.remove('hidden');
    clearTimeout(state.feedbackTimer);
    state.feedbackTimer = setTimeout(() => {
      el.feedbackPill.classList.add('hidden');
    }, 2400);
  }

  function setProgress(percent) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    el.progressFill.style.width = clamped + '%';
    el.progressText.textContent = clamped + '%';
  }

  function updateHUD() {
    const current = STEPS[state.stepIndex];
    el.stepBadge.textContent = `Etapa ${state.stepIndex + 1} de ${STEPS.length}`;
    el.stepTitle.textContent = current.title;

    el.colorPicker.classList.toggle('hidden', current.id !== 'roller');

    el.toolButtons.forEach((btn, idx) => {
      btn.classList.remove('is-active', 'is-done');
      if (idx < state.stepIndex) {
        btn.classList.add('is-done');
      } else if (idx === state.stepIndex) {
        btn.classList.add('is-active');
      }
    });
  }

  // Inicializa os canvases com tamanho real do container
  function setupCanvases() {
    const rect = el.canvasGrime.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));

    [el.canvasPaint, el.canvasGrime, el.canvasFx].forEach((c) => {
      c.width = w;
      c.height = h;
    });

    drawInitialGrime(w, h);
  }

  // Desenha manchas e textura áspera de parede velha
  function drawInitialGrime(w, h) {
    ctxGrime.clearRect(0, 0, w, h);
    ctxGrime.fillStyle = 'rgba(180, 158, 128, 0.34)';
    ctxGrime.fillRect(0, 0, w, h);

    for (let i = 0; i < 65; i++) {
      const rx = (i * 97) % w;
      const ry = (i * 53) % h;
      const rad = 18 + (i % 5) * 14;
      ctxGrime.fillStyle = i % 2 === 0
        ? 'rgba(148, 125, 96, 0.24)'
        : 'rgba(120, 113, 108, 0.16)';
      ctxGrime.beginPath();
      ctxGrime.arc(rx, ry, rad, 0, Math.PI * 2);
      ctxGrime.fill();
    }
  }

  // Cria as rachaduras interativas
  function buildCracks() {
    el.cracksLayer.innerHTML = '';
    CRACK_POSITIONS.forEach((pos, idx) => {
      const spot = document.createElement('div');
      spot.className = 'crack-spot';
      spot.dataset.index = String(idx);
      spot.style.left = pos.x + '%';
      spot.style.top = pos.y + '%';
      spot.innerHTML = `
        <svg viewBox="0 0 100 100">
          <g class="crack-lines" fill="none" stroke="#57534E" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 25 L46 48 L36 74"></path>
            <path d="M46 48 L76 34"></path>
            <path d="M46 48 L72 70"></path>
          </g>
          <path class="putty-patch" d="M22 44 C20 26, 48 18, 68 28 C84 36, 86 64, 68 74 C50 84, 24 72, 22 44 Z" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"></path>
        </svg>
      `;
      el.cracksLayer.appendChild(spot);
    });
  }

  // Partículas de poeira / respingos
  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 3.5,
        vy: (Math.random() - 0.5) * 3.5 + 0.8,
        size: 3 + Math.random() * 4,
        alpha: 1,
        color
      });
    }
  }

  function animateFx() {
    ctxFx.clearRect(0, 0, el.canvasFx.width, el.canvasFx.height);
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.04;
      if (p.alpha <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      ctxFx.globalAlpha = p.alpha;
      ctxFx.fillStyle = p.color;
      ctxFx.beginPath();
      ctxFx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctxFx.fill();
    }
    ctxFx.globalAlpha = 1;
    requestAnimationFrame(animateFx);
  }

  // Avança para a próxima etapa
  function completeCurrentStep() {
    setProgress(100);
    const currentId = STEPS[state.stepIndex].id;

    if (currentId === 'tape-on') {
      el.tapeStrip.style.width = '100%';
      el.tapeGuide.classList.add('is-hidden');
      el.dropcloth.classList.add('is-covered');
      showFeedback('Rodapé e chão protegidos! Próximo aluno.');
    } else if (currentId === 'putty') {
      showFeedback('Rachaduras corrigidas! Hora de lixar.');
    } else if (currentId === 'sand') {
      ctxGrime.clearRect(0, 0, el.canvasGrime.width, el.canvasGrime.height);
      document.querySelectorAll('.crack-spot').forEach((s) => s.classList.add('is-sanded'));
      showFeedback('Parede lisinha! Agora sim podemos pintar.');
    } else if (currentId === 'roller') {
      ctxPaint.fillStyle = state.paintColor;
      ctxPaint.fillRect(0, 0, el.canvasPaint.width, el.canvasPaint.height);
      showFeedback('Pintura uniforme! Falta retirar a fita crepe.');
    } else if (currentId === 'tape-off') {
      el.tapeStrip.style.width = '0%';
      el.dropcloth.classList.remove('is-covered');
      finishGame();
      return;
    }

    state.stepIndex += 1;
    state.isPointerDown = false;
    el.toolCursor.classList.add('hidden');
    updateHUD();
    setProgress(0);
  }

  function finishGame() {
    state.finished = true;
    el.toolCursor.classList.add('hidden');
    el.finishOverlay.classList.remove('hidden');
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'JOGO_FINALIZADO', payload: { jogo: 'pintor' } }, '*');
    }
  }

  // Interação principal na parede
  function handleWallAction(clientX, clientY) {
    if (state.finished) return;

    const wallRect = el.wallSurface.getBoundingClientRect();
    const x = clientX - wallRect.left;
    const y = clientY - wallRect.top;

    // Atualiza cursor visual
    el.toolCursor.style.left = x + 'px';
    el.toolCursor.style.top = y + 'px';
    el.toolCursor.classList.remove('hidden');

    const stepId = STEPS[state.stepIndex].id;

    // ETAPA 1: Colar Fita Crepe no rodapé
    if (stepId === 'tape-on') {
      if (y > wallRect.height - 130) {
        const ratio = Math.max(0, Math.min(1, x / wallRect.width));
        if (ratio > state.tapeProgress) {
          state.tapeProgress = ratio;
          el.tapeStrip.style.width = (state.tapeProgress * 100) + '%';
          setProgress(state.tapeProgress * 100);
          if (state.tapeProgress >= 0.92) {
            completeCurrentStep();
          }
        }
      }
      return;
    }

    // ETAPA 2: Tapar rachaduras com massa
    if (stepId === 'putty') {
      const spots = el.cracksLayer.querySelectorAll('.crack-spot');
      spots.forEach((spot) => {
        const idx = spot.dataset.index;
        if (state.cracksFilled.has(idx)) return;
        const r = spot.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        if (Math.hypot(clientX - cx, clientY - cy) < 62) {
          state.cracksFilled.add(idx);
          spot.classList.add('is-filled');
          spawnParticles(x, y, '#F8FAFC', 8);
          const pct = (state.cracksFilled.size / CRACK_POSITIONS.length) * 100;
          setProgress(pct);
          if (state.cracksFilled.size === CRACK_POSITIONS.length) {
            completeCurrentStep();
          }
        }
      });
      return;
    }

    // ETAPA 3: Lixar a parede
    if (stepId === 'sand') {
      const canvasRect = el.canvasGrime.getBoundingClientRect();
      const cx = (clientX - canvasRect.left) * (el.canvasGrime.width / canvasRect.width);
      const cy = (clientY - canvasRect.top) * (el.canvasGrime.height / canvasRect.height);

      if (cy >= 0 && cy <= el.canvasGrime.height) {
        ctxGrime.save();
        ctxGrime.globalCompositeOperation = 'destination-out';
        ctxGrime.beginPath();
        ctxGrime.arc(cx, cy, 46, 0, Math.PI * 2);
        ctxGrime.fill();
        ctxGrime.restore();

        spawnParticles(cx, cy, '#D6D3D1', 2);

        const col = Math.floor((cx / el.canvasGrime.width) * GRID_COLS);
        const row = Math.floor((cy / el.canvasGrime.height) * GRID_ROWS);
        if (col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS) {
          state.sandCells.add(`${col},${row}`);
          const total = GRID_COLS * GRID_ROWS;
          const pct = (state.sandCells.size / (total * 0.8)) * 100;
          setProgress(pct);
          if (pct >= 100) {
            completeCurrentStep();
          }
        }
      }
      return;
    }

    // ETAPA 4: Pintar com o rolo
    if (stepId === 'roller') {
      const canvasRect = el.canvasPaint.getBoundingClientRect();
      const cx = (clientX - canvasRect.left) * (el.canvasPaint.width / canvasRect.width);
      const cy = (clientY - canvasRect.top) * (el.canvasPaint.height / canvasRect.height);

      if (cy >= 0 && cy <= el.canvasPaint.height) {
        ctxPaint.fillStyle = state.paintColor;
        ctxPaint.beginPath();
        ctxPaint.roundRect(cx - 52, cy - 28, 104, 56, 16);
        ctxPaint.fill();

        const col = Math.floor((cx / el.canvasPaint.width) * GRID_COLS);
        const row = Math.floor((cy / el.canvasPaint.height) * GRID_ROWS);
        if (col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS) {
          state.paintCells.add(`${col},${row}`);
          const total = GRID_COLS * GRID_ROWS;
          const pct = (state.paintCells.size / (total * 0.82)) * 100;
          setProgress(pct);
          if (pct >= 100) {
            completeCurrentStep();
          }
        }
      }
      return;
    }

    // ETAPA 5: Retirar a fita crepe
    if (stepId === 'tape-off') {
      if (y > wallRect.height - 130) {
        const ratio = 1 - Math.max(0, Math.min(1, x / wallRect.width));
        if (ratio > state.tapeOffProgress) {
          state.tapeOffProgress = ratio;
          el.tapeStrip.style.width = ((1 - state.tapeOffProgress) * 100) + '%';
          setProgress(state.tapeOffProgress * 100);
          if (state.tapeOffProgress >= 0.9) {
            completeCurrentStep();
          }
        }
      }
    }
  }

  // Eventos de toque/mouse unificados (Pointer Events)
  el.wallSurface.addEventListener('pointerdown', (e) => {
    state.isPointerDown = true;
    el.wallSurface.setPointerCapture(e.pointerId);
    handleWallAction(e.clientX, e.clientY);
  });

  el.wallSurface.addEventListener('pointermove', (e) => {
    if (!state.isPointerDown) return;
    handleWallAction(e.clientX, e.clientY);
  });

  function stopPointer() {
    state.isPointerDown = false;
    el.toolCursor.classList.add('hidden');
  }

  el.wallSurface.addEventListener('pointerup', stopPointer);
  el.wallSurface.addEventListener('pointercancel', stopPointer);

  // Clique nas ferramentas (ensina a ordem correta se clicar fora da vez)
  el.toolButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      if (idx === state.stepIndex) return;
      if (idx < state.stepIndex) {
        showFeedback('Essa etapa já foi concluída!');
      } else {
        showFeedback(STEPS[state.stepIndex].wrongMsg);
      }
    });
  });

  // Seletor de cores
  el.colorDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      state.paintColor = dot.dataset.color;
      el.colorDots.forEach((d) => d.classList.remove('is-active'));
      dot.classList.add('is-active');
    });
  });

  // Botões finais
  el.btnReplay.addEventListener('click', () => {
    window.location.reload();
  });

  el.btnMenu.addEventListener('click', () => {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'SOLICITAR_VOLTAR' }, '*');
    }
  });

  // Inicialização
  buildCracks();
  setupCanvases();
  updateHUD();
  setProgress(0);
  animateFx();

  window.addEventListener('resize', () => {
    if (state.stepIndex < 2) {
      setupCanvases();
    }
  });
})();
