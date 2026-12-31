(function () {
  'use strict';

  const STEP_TRANSITION_MS = 600;
  const GRID_COLS = 18;
  const GRID_ROWS = 10;

  const STEPS = [
    {
      id: 'protect',
      title: 'Cole a fita no rodapé e proteja os obstáculos',
      wrongMsg: 'Primeiro proteja o rodapé e todos os obstáculos!'
    },
    {
      id: 'putty',
      title: 'Tampe todas as rachaduras com massa corrida',
      wrongMsg: 'Tampe todas as rachaduras antes de lixar a parede!'
    },
    {
      id: 'sand',
      title: 'Lixe toda a parede para tirar a tinta velha',
      wrongMsg: 'Lixe toda a parede até ficar lisinha antes da base!'
    },
    {
      id: 'primer',
      title: 'Passe a base branca / massa corrida na parede inteira',
      wrongMsg: 'Aplique a base branca em toda a parede antes da tinta!'
    },
    {
      id: 'coat1',
      title: 'Escolha a cor e passe a 1ª demão de tinta',
      wrongMsg: 'Primeiro passe a 1ª demão de tinta em toda a parede!'
    },
    {
      id: 'coat2',
      title: 'Passe a 2ª demão para a cor ficar forte e uniforme',
      wrongMsg: 'A cor ainda está fraca! Passe a 2ª demão completa!'
    },
    {
      id: 'unprotect',
      title: 'Retire a fita do rodapé e dos obstáculos',
      wrongMsg: 'Falta retirar todas as fitas e proteções!'
    }
  ];

  // 4 Fases com posições variadas de obstáculos e dificuldade crescente
  const PHASES = [
    {
      name: 'Sala de Aula',
      coverageTarget: 0.88,
      obstacles: [
        { id: 'o1', type: 'outlet', x: 16, y: 74, w: 7, h: 13 }
      ],
      cracks: [
        { x: 24, y: 28 },
        { x: 74, y: 26 },
        { x: 52, y: 52 },
        { x: 78, y: 70 }
      ]
    },
    {
      name: 'Parede da Janela',
      coverageTarget: 0.90,
      obstacles: [
        { id: 'o1', type: 'window', x: 34, y: 15, w: 32, h: 42 },
        { id: 'o2', type: 'outlet', x: 82, y: 66, w: 7, h: 13 }
      ],
      cracks: [
        { x: 16, y: 26 },
        { x: 18, y: 68 },
        { x: 50, y: 74 },
        { x: 82, y: 28 },
        { x: 72, y: 46 }
      ]
    },
    {
      name: 'Corredor da Escola',
      coverageTarget: 0.92,
      obstacles: [
        { id: 'o1', type: 'door', x: 6, y: 14, w: 20, h: 86 },
        { id: 'o2', type: 'board', x: 54, y: 18, w: 32, h: 36 },
        { id: 'o3', type: 'outlet', x: 36, y: 72, w: 7, h: 13 }
      ],
      cracks: [
        { x: 38, y: 24 },
        { x: 42, y: 48 },
        { x: 62, y: 72 },
        { x: 82, y: 74 },
        { x: 92, y: 36 },
        { x: 50, y: 84 }
      ]
    },
    {
      name: 'Oficina Completa',
      coverageTarget: 0.94,
      obstacles: [
        { id: 'o1', type: 'window', x: 10, y: 14, w: 26, h: 38 },
        { id: 'o2', type: 'board', x: 62, y: 16, w: 26, h: 38 },
        { id: 'o3', type: 'outlet', x: 45, y: 74, w: 7, h: 13 },
        { id: 'o4', type: 'outlet', x: 86, y: 74, w: 7, h: 13 }
      ],
      cracks: [
        { x: 48, y: 22 },
        { x: 48, y: 46 },
        { x: 20, y: 72 },
        { x: 32, y: 66 },
        { x: 68, y: 72 },
        { x: 94, y: 36 },
        { x: 6, y: 66 }
      ]
    }
  ];

  const state = {
    phaseIndex: 0,
    stepIndex: 0,
    isPointerDown: false,
    isTransitioning: false,
    finished: false,
    paintColor: '#2563EB',
    tapeProgress: 0,
    tapeOffProgress: 0,
    protectedObs: new Set(),
    unprotectedObs: new Set(),
    cracksFilled: new Set(),
    validCellsCount: GRID_COLS * GRID_ROWS,
    blockedCells: new Set(),
    sandCells: new Set(),
    primerCells: new Set(),
    coat1Cells: new Set(),
    coat2Cells: new Set(),
    particles: [],
    feedbackTimer: null
  };

  const el = {
    btnPhasePicker: document.getElementById('btn-phase-picker'),
    phaseLabel: document.getElementById('phase-label'),
    stepBadge: document.getElementById('step-badge'),
    stepTitle: document.getElementById('step-title'),
    progressFill: document.getElementById('progress-fill'),
    progressText: document.getElementById('progress-text'),
    colorPicker: document.getElementById('color-picker'),
    wallSurface: document.getElementById('wall-surface'),
    canvasPrimer: document.getElementById('canvas-primer'),
    canvasCoat1: document.getElementById('canvas-coat1'),
    canvasCoat2: document.getElementById('canvas-coat2'),
    canvasGrime: document.getElementById('canvas-grime'),
    canvasFx: document.getElementById('canvas-fx'),
    cracksLayer: document.getElementById('cracks-layer'),
    obstaclesLayer: document.getElementById('obstacles-layer'),
    tapeGuide: document.getElementById('tape-guide'),
    tapeStrip: document.getElementById('tape-strip'),
    dropcloth: document.getElementById('dropcloth'),
    stepCheckToast: document.getElementById('step-check-toast'),
    toolCursor: document.getElementById('tool-cursor'),
    toolButtons: Array.from(document.querySelectorAll('.tool-btn')),
    colorDots: Array.from(document.querySelectorAll('.color-dot')),
    feedbackPill: document.getElementById('feedback-pill'),
    phaseModal: document.getElementById('phase-modal'),
    phaseList: document.getElementById('phase-list'),
    btnPhaseCancel: document.getElementById('btn-phase-cancel'),
    finishOverlay: document.getElementById('finish-overlay'),
    finishTitle: document.getElementById('finish-title'),
    finishText: document.getElementById('finish-text'),
    btnReplay: document.getElementById('btn-replay'),
    btnNextPhase: document.getElementById('btn-next-phase'),
    btnMenu: document.getElementById('btn-menu')
  };

  const ctxPrimer = el.canvasPrimer.getContext('2d');
  const ctxCoat1 = el.canvasCoat1.getContext('2d');
  const ctxCoat2 = el.canvasCoat2.getContext('2d');
  const ctxGrime = el.canvasGrime.getContext('2d');
  const ctxFx = el.canvasFx.getContext('2d');

  document.addEventListener('contextmenu', (e) => e.preventDefault());

  function showFeedback(text) {
    el.feedbackPill.textContent = text;
    el.feedbackPill.classList.remove('hidden');
    clearTimeout(state.feedbackTimer);
    state.feedbackTimer = setTimeout(() => {
      el.feedbackPill.classList.add('hidden');
    }, 2200);
  }

  function setProgress(percent, isDone) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    el.progressFill.style.width = clamped + '%';
    el.progressFill.classList.toggle('is-complete', Boolean(isDone));
    el.progressText.textContent = clamped + '%';
  }

  function getCurrentPhase() {
    return PHASES[state.phaseIndex];
  }

  function updateHUD() {
    const current = STEPS[state.stepIndex];
    el.phaseLabel.textContent = `Fase ${state.phaseIndex + 1}/${PHASES.length}`;
    el.stepBadge.textContent = `Etapa ${state.stepIndex + 1}/${STEPS.length}`;
    el.stepTitle.textContent = current.title;

    el.colorPicker.classList.toggle('hidden', current.id !== 'coat1');

    el.toolButtons.forEach((btn, idx) => {
      btn.classList.remove('is-active', 'is-done');
      if (idx < state.stepIndex) {
        btn.classList.add('is-done');
      } else if (idx === state.stepIndex) {
        btn.classList.add('is-active');
      }
    });

    // Atualiza destaque dos obstáculos conforme a etapa
    const obsEls = el.obstaclesLayer.querySelectorAll('.obstacle');
    obsEls.forEach((obsEl) => {
      const id = obsEl.dataset.id;
      obsEl.classList.remove('needs-protect', 'needs-unprotect');
      if (current.id === 'protect' && !state.protectedObs.has(id)) {
        obsEl.classList.add('needs-protect');
      } else if (current.id === 'unprotect' && !state.unprotectedObs.has(id)) {
        obsEl.classList.add('needs-unprotect');
      }
    });
  }

  // Mapeia células bloqueadas por obstáculos para cálculo justo de cobertura
  function computeBlockedCells() {
    state.blockedCells.clear();
    const phase = getCurrentPhase();

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cellX = ((c + 0.5) / GRID_COLS) * 100;
        const cellY = ((r + 0.5) / GRID_ROWS) * 100;

        const isInsideObs = phase.obstacles.some((o) =>
          cellX >= o.x && cellX <= o.x + o.w &&
          cellY >= o.y && cellY <= o.y + o.h
        );

        if (isInsideObs) {
          state.blockedCells.add(`${c},${r}`);
        }
      }
    }

    state.validCellsCount = Math.max(1, GRID_COLS * GRID_ROWS - state.blockedCells.size);
  }

  function setupCanvases() {
    const rect = el.canvasGrime.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));

    [el.canvasPrimer, el.canvasCoat1, el.canvasCoat2, el.canvasGrime, el.canvasFx].forEach((c) => {
      c.width = w;
      c.height = h;
    });

    ctxPrimer.clearRect(0, 0, w, h);
    ctxCoat1.clearRect(0, 0, w, h);
    ctxCoat2.clearRect(0, 0, w, h);
    drawInitialGrime(w, h);
  }

  function drawInitialGrime(w, h) {
    ctxGrime.clearRect(0, 0, w, h);
    ctxGrime.fillStyle = 'rgba(156, 134, 106, 0.42)';
    ctxGrime.fillRect(0, 0, w, h);

    for (let i = 0; i < 85; i++) {
      const rx = ((i * 97) + state.phaseIndex * 41) % w;
      const ry = ((i * 53) + state.phaseIndex * 29) % h;
      const rad = 16 + (i % 5) * 13;
      ctxGrime.fillStyle = i % 2 === 0
        ? 'rgba(120, 100, 74, 0.28)'
        : 'rgba(100, 95, 88, 0.2)';
      ctxGrime.beginPath();
      ctxGrime.arc(rx, ry, rad, 0, Math.PI * 2);
      ctxGrime.fill();
    }
  }

  function buildObstacles() {
    el.obstaclesLayer.innerHTML = '';
    const phase = getCurrentPhase();

    phase.obstacles.forEach((obs) => {
      const div = document.createElement('div');
      div.className = `obstacle obs-${obs.type}`;
      div.dataset.id = obs.id;
      div.style.left = obs.x + '%';
      div.style.top = obs.y + '%';
      div.style.width = obs.w + '%';
      div.style.height = obs.h + '%';

      let inner = '';
      if (obs.type === 'outlet') {
        inner = '<div class="outlet-hole"></div><div class="outlet-hole"></div>';
      } else if (obs.type === 'window') {
        inner = '<div class="window-cross-v"></div><div class="window-cross-h"></div>';
      } else if (obs.type === 'door') {
        inner = '<div class="door-knob"></div>';
      }

      div.innerHTML = `
        <div class="obstacle-body">${inner}</div>
        <div class="obs-cover"></div>
      `;
      el.obstaclesLayer.appendChild(div);
    });
  }

  function buildCracks() {
    el.cracksLayer.innerHTML = '';
    const phase = getCurrentPhase();

    phase.cracks.forEach((pos, idx) => {
      const spot = document.createElement('div');
      spot.className = 'crack-spot';
      spot.dataset.index = String(idx);
      spot.style.left = pos.x + '%';
      spot.style.top = pos.y + '%';
      spot.innerHTML = `
        <svg viewBox="0 0 100 100">
          <g class="crack-lines" fill="none" stroke="#44403C" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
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

  function loadPhase(index) {
    state.phaseIndex = index;
    state.stepIndex = 0;
    state.isPointerDown = false;
    state.isTransitioning = false;
    state.finished = false;
    state.tapeProgress = 0;
    state.tapeOffProgress = 0;
    state.protectedObs.clear();
    state.unprotectedObs.clear();
    state.cracksFilled.clear();
    state.sandCells.clear();
    state.primerCells.clear();
    state.coat1Cells.clear();
    state.coat2Cells.clear();
    state.particles = [];

    el.tapeStrip.style.width = '0%';
    el.tapeGuide.classList.remove('is-hidden');
    el.dropcloth.classList.remove('is-covered');
    el.finishOverlay.classList.add('hidden');
    el.stepCheckToast.classList.add('hidden');
    el.toolCursor.classList.add('hidden');

    computeBlockedCells();
    buildObstacles();
    buildCracks();
    setupCanvases();
    updateHUD();
    setProgress(0, false);
  }

  // Partículas
  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 3.8,
        vy: (Math.random() - 0.5) * 3.8 + 0.8,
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

  // Respiro orgânico de 600ms entre etapas
  function completeCurrentStep() {
    if (state.isTransitioning) return;
    state.isTransitioning = true;
    state.isPointerDown = false;
    el.toolCursor.classList.add('hidden');

    setProgress(100, true);
    el.stepCheckToast.classList.remove('hidden');

    const currentId = STEPS[state.stepIndex].id;

    if (currentId === 'protect') {
      el.tapeStrip.style.width = '100%';
      el.tapeGuide.classList.add('is-hidden');
      el.dropcloth.classList.add('is-covered');
      el.obstaclesLayer.querySelectorAll('.obstacle').forEach((o) => {
        o.classList.remove('needs-protect');
        o.classList.add('is-protected');
      });
      showFeedback('Tudo protegido! Próximo aluno.');
    } else if (currentId === 'putty') {
      showFeedback('Rachaduras corrigidas! Hora de lixar.');
    } else if (currentId === 'sand') {
      ctxGrime.clearRect(0, 0, el.canvasGrime.width, el.canvasGrime.height);
      el.cracksLayer.querySelectorAll('.crack-spot').forEach((s) => s.classList.add('is-sanded'));
      showFeedback('Parede lisinha! Passe a base branca.');
    } else if (currentId === 'primer') {
      ctxPrimer.fillStyle = '#FFFFFF';
      ctxPrimer.fillRect(0, 0, el.canvasPrimer.width, el.canvasPrimer.height);
      showFeedback('Base branca pronta! Hora da 1ª demão.');
    } else if (currentId === 'coat1') {
      ctxCoat1.fillStyle = state.paintColor;
      ctxCoat1.fillRect(0, 0, el.canvasCoat1.width, el.canvasCoat1.height);
      showFeedback('1ª demão aplicada! Agora a 2ª demão forte.');
    } else if (currentId === 'coat2') {
      ctxCoat2.fillStyle = state.paintColor;
      ctxCoat2.fillRect(0, 0, el.canvasCoat2.width, el.canvasCoat2.height);
      showFeedback('Cor viva e uniforme! Retire as fitas.');
    } else if (currentId === 'unprotect') {
      el.tapeStrip.style.width = '0%';
      el.dropcloth.classList.remove('is-covered');
      el.obstaclesLayer.querySelectorAll('.obstacle').forEach((o) => {
        o.classList.remove('is-protected', 'needs-unprotect');
      });
    }

    setTimeout(() => {
      el.stepCheckToast.classList.add('hidden');

      if (currentId === 'unprotect') {
        state.isTransitioning = false;
        finishPhase();
        return;
      }

      state.stepIndex += 1;
      state.isTransitioning = false;
      updateHUD();
      setProgress(0, false);
    }, STEP_TRANSITION_MS);
  }

  function finishPhase() {
    state.finished = true;
    const isLast = state.phaseIndex >= PHASES.length - 1;
    const phase = getCurrentPhase();

    el.finishTitle.textContent = isLast
      ? 'Todas as 4 Paredes Renovadas!'
      : `Fase ${state.phaseIndex + 1} Concluída!`;

    el.finishText.textContent = isLast
      ? 'A turma completou todas as fases do simulador de pintura.'
      : `A parede "${phase.name}" ficou pronta. Chame o próximo aluno para a Fase ${state.phaseIndex + 2}!`;

    el.btnNextPhase.classList.toggle('hidden', isLast);
    el.btnMenu.classList.toggle('hidden', !isLast);
    el.finishOverlay.classList.remove('hidden');

    if (isLast && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'JOGO_FINALIZADO', payload: { jogo: 'pintor' } }, '*');
    }
  }

  function registerCoverage(cx, cy, canvas, cellSet) {
    const col = Math.floor((cx / canvas.width) * GRID_COLS);
    const row = Math.floor((cy / canvas.height) * GRID_ROWS);
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return false;

    const key = `${col},${row}`;
    if (!state.blockedCells.has(key)) {
      cellSet.add(key);
    }

    const target = state.validCellsCount * getCurrentPhase().coverageTarget;
    const pct = (cellSet.size / target) * 100;
    setProgress(pct, false);
    return pct >= 100;
  }

  function updateProtectProgress() {
    const totalObs = getCurrentPhase().obstacles.length;
    const obsRatio = totalObs > 0 ? state.protectedObs.size / totalObs : 1;
    const tapeRatio = Math.min(1, state.tapeProgress / 0.92);
    const pct = (tapeRatio * 0.5 + obsRatio * 0.5) * 100;
    setProgress(pct, false);
    if (tapeRatio >= 1 && state.protectedObs.size === totalObs) {
      completeCurrentStep();
    }
  }

  function updateUnprotectProgress() {
    const totalObs = getCurrentPhase().obstacles.length;
    const obsRatio = totalObs > 0 ? state.unprotectedObs.size / totalObs : 1;
    const tapeRatio = Math.min(1, state.tapeOffProgress / 0.9);
    const pct = (tapeRatio * 0.5 + obsRatio * 0.5) * 100;
    setProgress(pct, false);
    if (tapeRatio >= 1 && state.unprotectedObs.size === totalObs) {
      completeCurrentStep();
    }
  }

  function handleWallAction(clientX, clientY) {
    if (state.finished || state.isTransitioning) return;

    const wallRect = el.wallSurface.getBoundingClientRect();
    const x = clientX - wallRect.left;
    const y = clientY - wallRect.top;

    el.toolCursor.style.left = x + 'px';
    el.toolCursor.style.top = y + 'px';
    el.toolCursor.classList.remove('hidden');

    const stepId = STEPS[state.stepIndex].id;

    // ETAPA 1: Proteger rodapé + obstáculos
    if (stepId === 'protect') {
      if (y > wallRect.height - 125) {
        const ratio = Math.max(0, Math.min(1, x / wallRect.width));
        if (ratio > state.tapeProgress) {
          state.tapeProgress = ratio;
          el.tapeStrip.style.width = (state.tapeProgress * 100) + '%';
          updateProtectProgress();
        }
      }

      el.obstaclesLayer.querySelectorAll('.obstacle').forEach((obsEl) => {
        const id = obsEl.dataset.id;
        if (state.protectedObs.has(id)) return;
        const r = obsEl.getBoundingClientRect();
        if (clientX >= r.left - 18 && clientX <= r.right + 18 && clientY >= r.top - 18 && clientY <= r.bottom + 18) {
          state.protectedObs.add(id);
          obsEl.classList.remove('needs-protect');
          obsEl.classList.add('is-protected');
          spawnParticles(x, y, '#F59E0B', 6);
          updateProtectProgress();
        }
      });
      return;
    }

    // ETAPA 2: Tapar rachaduras
    if (stepId === 'putty') {
      const totalCracks = getCurrentPhase().cracks.length;
      el.cracksLayer.querySelectorAll('.crack-spot').forEach((spot) => {
        const idx = spot.dataset.index;
        if (state.cracksFilled.has(idx)) return;
        const r = spot.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        if (Math.hypot(clientX - cx, clientY - cy) < 52) {
          state.cracksFilled.add(idx);
          spot.classList.add('is-filled');
          spawnParticles(x, y, '#F8FAFC', 8);
          const pct = (state.cracksFilled.size / totalCracks) * 100;
          setProgress(pct, false);
          if (state.cracksFilled.size === totalCracks) {
            completeCurrentStep();
          }
        }
      });
      return;
    }

    // Coordenadas de canvas para etapas 3, 4, 5 e 6
    const canvasRect = el.canvasGrime.getBoundingClientRect();
    const cx = (clientX - canvasRect.left) * (el.canvasGrime.width / canvasRect.width);
    const cy = (clientY - canvasRect.top) * (el.canvasGrime.height / canvasRect.height);

    // ETAPA 3: Lixar
    if (stepId === 'sand') {
      if (cy >= 0 && cy <= el.canvasGrime.height) {
        ctxGrime.save();
        ctxGrime.globalCompositeOperation = 'destination-out';
        ctxGrime.beginPath();
        ctxGrime.arc(cx, cy, 36, 0, Math.PI * 2);
        ctxGrime.fill();
        ctxGrime.restore();

        spawnParticles(cx, cy, '#D6D3D1', 2);
        if (registerCoverage(cx, cy, el.canvasGrime, state.sandCells)) {
          completeCurrentStep();
        }
      }
      return;
    }

    // ETAPA 4: Base Branca / Massa Geral
    if (stepId === 'primer') {
      if (cy >= 0 && cy <= el.canvasPrimer.height) {
        ctxPrimer.fillStyle = '#FFFFFF';
        ctxPrimer.beginPath();
        ctxPrimer.roundRect(cx - 40, cy - 22, 80, 44, 12);
        ctxPrimer.fill();

        if (registerCoverage(cx, cy, el.canvasPrimer, state.primerCells)) {
          completeCurrentStep();
        }
      }
      return;
    }

    // ETAPA 5: 1ª Demão (camada com opacidade 0.42 no CSS -> cor fraca uniforme)
    if (stepId === 'coat1') {
      if (cy >= 0 && cy <= el.canvasCoat1.height) {
        ctxCoat1.fillStyle = state.paintColor;
        ctxCoat1.beginPath();
        ctxCoat1.roundRect(cx - 38, cy - 20, 76, 40, 12);
        ctxCoat1.fill();

        if (registerCoverage(cx, cy, el.canvasCoat1, state.coat1Cells)) {
          completeCurrentStep();
        }
      }
      return;
    }

    // ETAPA 6: 2ª Demão (opacidade 1 -> cor forte definitiva)
    if (stepId === 'coat2') {
      if (cy >= 0 && cy <= el.canvasCoat2.height) {
        ctxCoat2.fillStyle = state.paintColor;
        ctxCoat2.beginPath();
        ctxCoat2.roundRect(cx - 38, cy - 20, 76, 40, 12);
        ctxCoat2.fill();

        if (registerCoverage(cx, cy, el.canvasCoat2, state.coat2Cells)) {
          completeCurrentStep();
        }
      }
      return;
    }

    // ETAPA 7: Retirar fita do rodapé e dos obstáculos
    if (stepId === 'unprotect') {
      if (y > wallRect.height - 125) {
        const ratio = 1 - Math.max(0, Math.min(1, x / wallRect.width));
        if (ratio > state.tapeOffProgress) {
          state.tapeOffProgress = ratio;
          el.tapeStrip.style.width = ((1 - state.tapeOffProgress) * 100) + '%';
          updateUnprotectProgress();
        }
      }

      el.obstaclesLayer.querySelectorAll('.obstacle').forEach((obsEl) => {
        const id = obsEl.dataset.id;
        if (state.unprotectedObs.has(id)) return;
        const r = obsEl.getBoundingClientRect();
        if (clientX >= r.left - 18 && clientX <= r.right + 18 && clientY >= r.top - 18 && clientY <= r.bottom + 18) {
          state.unprotectedObs.add(id);
          obsEl.classList.remove('is-protected', 'needs-unprotect');
          spawnParticles(x, y, '#FCD34D', 6);
          updateUnprotectProgress();
        }
      });
    }
  }

  // Pointer Events
  el.wallSurface.addEventListener('pointerdown', (e) => {
    if (state.isTransitioning || state.finished) return;
    state.isPointerDown = true;
    el.wallSurface.setPointerCapture(e.pointerId);
    handleWallAction(e.clientX, e.clientY);
  });

  el.wallSurface.addEventListener('pointermove', (e) => {
    if (!state.isPointerDown || state.isTransitioning) return;
    handleWallAction(e.clientX, e.clientY);
  });

  function stopPointer() {
    state.isPointerDown = false;
    el.toolCursor.classList.add('hidden');
  }
  el.wallSurface.addEventListener('pointerup', stopPointer);
  el.wallSurface.addEventListener('pointercancel', stopPointer);

  // Clique nas ferramentas fora da ordem
  el.toolButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      if (state.isTransitioning) return;
      if (idx === state.stepIndex) return;
      if (idx < state.stepIndex) {
        showFeedback('Essa etapa já foi concluída!');
      } else {
        showFeedback(STEPS[state.stepIndex].wrongMsg);
      }
    });
  });

  // Paleta de cores (1ª demão define a cor da 1ª e 2ª demão)
  el.colorDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      state.paintColor = dot.dataset.color;
      el.colorDots.forEach((d) => d.classList.remove('is-active'));
      dot.classList.add('is-active');
    });
  });

  // Seletor de fases (permite ao professor trocar de fase para revezamento)
  function renderPhaseList() {
    el.phaseList.innerHTML = '';
    PHASES.forEach((phase, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'phase-option' + (idx === state.phaseIndex ? ' is-current' : '');
      btn.innerHTML = `
        <span>Fase ${idx + 1} — ${phase.name}</span>
        <span>${phase.obstacles.length} obstáculo(s)</span>
      `;
      btn.addEventListener('click', () => {
        el.phaseModal.classList.add('hidden');
        loadPhase(idx);
      });
      el.phaseList.appendChild(btn);
    });
  }

  el.btnPhasePicker.addEventListener('click', () => {
    renderPhaseList();
    el.phaseModal.classList.remove('hidden');
  });

  el.btnPhaseCancel.addEventListener('click', () => {
    el.phaseModal.classList.add('hidden');
  });

  el.phaseModal.addEventListener('click', (e) => {
    if (e.target === el.phaseModal) {
      el.phaseModal.classList.add('hidden');
    }
  });

  // Ações de conclusão
  el.btnReplay.addEventListener('click', () => loadPhase(state.phaseIndex));
  el.btnNextPhase.addEventListener('click', () => loadPhase(state.phaseIndex + 1));
  el.btnMenu.addEventListener('click', () => {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'SOLICITAR_VOLTAR' }, '*');
    }
  });

  // Inicialização
  loadPhase(0);
  animateFx();

  window.addEventListener('resize', () => {
    if (state.stepIndex === 0) {
      setupCanvases();
    }
  });
})();
