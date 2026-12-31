(function () {
  'use strict';

  const STEPS = [
    {
      id: 'valve-close',
      title: 'Gire o registro vermelho para fechar a água',
      wrongMsg: 'Cuidado! Primeiro feche o registro para não alagar tudo!'
    },
    {
      id: 'saw',
      title: 'Arraste para cima e para baixo para serrar o cano rachado',
      wrongMsg: 'Ainda precisa serrar e retirar o cano rachado!'
    },
    {
      id: 'tape',
      title: 'Passe a fita veda-rosca nas duas pontas do cano',
      wrongMsg: 'Sem fita veda-rosca nas duas pontas a água vai vazar!'
    },
    {
      id: 'pipe-new',
      title: 'Arraste o cano novo e encaixe no espaço vazio',
      wrongMsg: 'Encaixe o cano novo antes de abrir a água!'
    },
    {
      id: 'valve-open',
      title: 'Gire o registro novamente para abrir a água e testar',
      wrongMsg: 'Falta abrir o registro para testar se parou de vazar!'
    }
  ];

  const STEP_TRANSITION_MS = 600;

  const PHASES = [
    {
      name: 'Pia da Cozinha',
      valveSide: 'left',
      valveTurns: 1,
      sawRate: 0.14,
      tapeRate: 5,
      pipeOptions: [
        { type: 'correct', cls: '' }
      ]
    },
    {
      name: 'Tanque da Escola',
      valveSide: 'right',
      valveTurns: 1.5,
      sawRate: 0.10,
      tapeRate: 3.8,
      pipeOptions: [
        { type: 'short', cls: 'size-short' },
        { type: 'correct', cls: '' }
      ]
    },
    {
      name: 'Banheiro do Pátio',
      valveSide: 'left',
      valveTurns: 2,
      sawRate: 0.08,
      tapeRate: 3,
      pipeOptions: [
        { type: 'correct', cls: '' },
        { type: 'thick', cls: 'size-thick' },
        { type: 'short', cls: 'size-short' }
      ]
    },
    {
      name: 'Rede Principal',
      valveSide: 'right',
      valveTurns: 2.5,
      sawRate: 0.065,
      tapeRate: 2.4,
      pipeOptions: [
        { type: 'short', cls: 'size-short' },
        { type: 'thick', cls: 'size-thick' },
        { type: 'correct', cls: '' }
      ]
    }
  ];

  const state = {
    phaseIndex: 0,
    stepIndex: 0,
    isTransitioning: false,
    isLeaking: true,
    valveAngle: 0,
    valveProgress: 0,
    lastValvePointerAngle: null,
    isTurningValve: false,
    sawProgress: 0,
    lastSawY: null,
    isSawing: false,
    tapeLeft: 0,
    tapeRight: 0,
    isTaping: false,
    activeDragEl: null,
    particles: [],
    feedbackTimer: null,
    finished: false
  };

  const el = {
    stepBadge: document.getElementById('step-badge'),
    stepTitle: document.getElementById('step-title'),
    progressFill: document.getElementById('progress-fill'),
    progressText: document.getElementById('progress-text'),
    pipeStage: document.getElementById('pipe-stage'),
    canvasFx: document.getElementById('canvas-fx'),
    valveWheel: document.getElementById('valve-wheel'),
    valveStatus: document.getElementById('valve-status'),
    brokenPipe: document.getElementById('broken-pipe'),
    sawGuide: document.getElementById('saw-guide'),
    pipeSlot: document.getElementById('pipe-slot'),
    fixedPipe: document.getElementById('fixed-pipe'),
    threadLeft: document.getElementById('thread-left'),
    threadRight: document.getElementById('thread-right'),
    tapeLeft: document.getElementById('tape-left'),
    tapeRight: document.getElementById('tape-right'),
    newPipeTray: document.getElementById('new-pipe-tray'),
    toolCursor: document.getElementById('tool-cursor'),
    toolButtons: Array.from(document.querySelectorAll('.tool-btn')),
    feedbackPill: document.getElementById('feedback-pill'),
    finishOverlay: document.getElementById('finish-overlay'),
    btnPhasePicker: document.getElementById('btn-phase-picker'),
    phaseLabel: document.getElementById('phase-label'),
    trayPipes: document.getElementById('tray-pipes'),
    stepCheckToast: document.getElementById('step-check-toast'),
    phaseModal: document.getElementById('phase-modal'),
    phaseList: document.getElementById('phase-list'),
    btnPhaseCancel: document.getElementById('btn-phase-cancel'),
    finishTitle: document.getElementById('finish-title'),
    finishText: document.getElementById('finish-text'),
    btnNextPhase: document.getElementById('btn-next-phase'),
    btnReplay: document.getElementById('btn-replay'),
    btnMenu: document.getElementById('btn-menu')
  };

  const ctxFx = el.canvasFx.getContext('2d');

  document.addEventListener('contextmenu', (e) => e.preventDefault());

  function showFeedback(text) {
    el.feedbackPill.textContent = text;
    el.feedbackPill.classList.remove('hidden');
    clearTimeout(state.feedbackTimer);
    state.feedbackTimer = setTimeout(() => {
      el.feedbackPill.classList.add('hidden');
    }, 2400);
  }

  function getCurrentPhase() {
    return PHASES[state.phaseIndex];
  }

  function setProgress(percent, isDone) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    el.progressFill.style.width = clamped + '%';
    el.progressFill.classList.toggle('is-complete', Boolean(isDone));
    el.progressText.textContent = clamped + '%';
  }

  function updateHUD() {
    const current = STEPS[state.stepIndex];
    el.phaseLabel.textContent = `Fase ${state.phaseIndex + 1}/${PHASES.length}`;
    el.stepBadge.textContent = `Etapa ${state.stepIndex + 1}/${STEPS.length}`;
    el.stepTitle.textContent = current.title;

    el.toolButtons.forEach((btn, idx) => {
      btn.classList.remove('is-active', 'is-done');
      if (idx < state.stepIndex) {
        btn.classList.add('is-done');
      } else if (idx === state.stepIndex) {
        btn.classList.add('is-active');
      }
    });

    // Destaques visuais por etapa
    el.valveWheel.classList.toggle(
      'is-pulsing',
      current.id === 'valve-close' || current.id === 'valve-open'
    );
    el.sawGuide.classList.toggle('hidden', current.id !== 'saw');
    el.threadLeft.classList.toggle('is-highlight', current.id === 'tape' && state.tapeLeft < 100);
    el.threadRight.classList.toggle('is-highlight', current.id === 'tape' && state.tapeRight < 100);
    el.pipeSlot.classList.toggle('hidden', current.id !== 'pipe-new');
    el.newPipeTray.classList.toggle('hidden', current.id !== 'pipe-new');
  }

  // Canvas de partículas (jato de água e serragem)
  function resizeCanvas() {
    const rect = el.pipeStage.getBoundingClientRect();
    el.canvasFx.width = Math.max(300, Math.floor(rect.width));
    el.canvasFx.height = Math.max(200, Math.floor(rect.height));
  }

  function spawnParticle(x, y, vx, vy, color, size) {
    state.particles.push({ x, y, vx, vy, color, size, alpha: 1 });
  }

  function animateFx() {
    const w = el.canvasFx.width;
    const h = el.canvasFx.height;
    ctxFx.clearRect(0, 0, w, h);

    // Jato de água enquanto o registro estiver aberto e o cano rachado
    if (state.isLeaking) {
      const originX = w / 2;
      const originY = h / 2 - 4;
      for (let i = 0; i < 3; i++) {
        spawnParticle(
          originX + (Math.random() - 0.5) * 10,
          originY,
          (Math.random() - 0.5) * 6,
          -3 - Math.random() * 4.5,
          i % 2 === 0 ? '#38BDF8' : '#BAE6FD',
          4 + Math.random() * 3
        );
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28; // gravidade
      p.alpha -= 0.022;

      if (p.alpha <= 0 || p.y > h) {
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

  function completeStep() {
    if (state.isTransitioning) return;
    state.isTransitioning = true;
    state.isTurningValve = false;
    state.isSawing = false;
    state.isTaping = false;
    el.toolCursor.classList.add('hidden');

    setProgress(100, true);
    el.stepCheckToast.classList.remove('hidden');

    const id = STEPS[state.stepIndex].id;

    if (id === 'valve-close') {
      state.isLeaking = false;
      el.valveStatus.textContent = 'ÁGUA FECHADA';
      el.valveStatus.classList.add('is-closed');
      showFeedback('Registro fechado! Agora podemos serrar o cano.');
    } else if (id === 'saw') {
      el.brokenPipe.classList.add('is-removed');
      showFeedback('Cano rachado removido! Passe a fita veda-rosca.');
    } else if (id === 'tape') {
      el.tapeLeft.style.height = '100%';
      el.tapeRight.style.height = '100%';
      showFeedback('Pontas vedadas! Escolha o cano certo.');
    } else if (id === 'pipe-new') {
      el.fixedPipe.classList.remove('hidden');
      showFeedback('Cano encaixado! Abra o registro para testar.');
    } else if (id === 'valve-open') {
      el.valveStatus.textContent = 'ÁGUA ABERTA';
      el.valveStatus.classList.remove('is-closed');
      el.pipeStage.classList.add('is-flowing');
    }

    setTimeout(() => {
      el.stepCheckToast.classList.add('hidden');

      if (id === 'valve-open') {
        state.isTransitioning = false;
        finishPhase();
        return;
      }

      state.stepIndex += 1;
      state.valveProgress = 0;
      state.isTransitioning = false;
      updateHUD();
      setProgress(0, false);
    }, STEP_TRANSITION_MS);
  }

  function finishPhase() {
    state.finished = true;
    el.valveWheel.classList.remove('is-pulsing');
    const isLast = state.phaseIndex >= PHASES.length - 1;
    const phase = getCurrentPhase();

    el.finishTitle.textContent = isLast
      ? 'Todas as 4 Fases Concluídas!'
      : `Fase ${state.phaseIndex + 1} Concluída!`;

    el.finishText.textContent = isLast
      ? 'A turma resolveu todos os vazamentos da escola.'
      : `O cano de "${phase.name}" está novo. Chame o próximo aluno para a Fase ${state.phaseIndex + 2}!`;

    el.btnNextPhase.classList.toggle('hidden', isLast);
    el.btnMenu.classList.toggle('hidden', !isLast);
    el.finishOverlay.classList.remove('hidden');

    if (isLast && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'JOGO_FINALIZADO', payload: { jogo: 'encanador' } }, '*');
    }
  }

  function renderTrayPipes() {
    el.trayPipes.innerHTML = '';
    const options = getCurrentPhase().pipeOptions;

    options.forEach((opt) => {
      const pipe = document.createElement('div');
      pipe.className = 'draggable-pipe ' + opt.cls;
      pipe.dataset.type = opt.type;
      pipe.setAttribute('role', 'button');
      pipe.innerHTML = `
        <div class="pipe-collar collar-l"></div>
        <div class="pipe-shine"></div>
        <div class="pipe-collar collar-r"></div>
      `;

      pipe.addEventListener('pointerdown', (e) => {
        if (state.isTransitioning || STEPS[state.stepIndex].id !== 'pipe-new') return;
        state.activeDragEl = pipe;
        pipe.setPointerCapture(e.pointerId);
        pipe.classList.add('is-dragging');
        moveDraggedPipe(pipe, e.clientX, e.clientY);
      });

      pipe.addEventListener('pointermove', (e) => {
        if (state.activeDragEl !== pipe) return;
        moveDraggedPipe(pipe, e.clientX, e.clientY);
      });

      const handleDrop = (e) => {
        if (state.activeDragEl !== pipe) return;
        state.activeDragEl = null;
        pipe.classList.remove('is-dragging');
        pipe.style.left = '';
        pipe.style.top = '';

        const slotRect = el.pipeSlot.getBoundingClientRect();
        const cx = slotRect.left + slotRect.width / 2;
        const cy = slotRect.top + slotRect.height / 2;

        if (Math.hypot(e.clientX - cx, e.clientY - cy) < 120) {
          if (pipe.dataset.type === 'correct') {
            completeStep();
          } else {
            showFeedback('Esse cano não encaixa nesse vão! Tente outra peça.');
          }
        } else {
          showFeedback('Solte o cano bem no espaço tracejado!');
        }
      };

      pipe.addEventListener('pointerup', handleDrop);
      pipe.addEventListener('pointercancel', handleDrop);
      el.trayPipes.appendChild(pipe);
    });
  }

  function moveDraggedPipe(pipeEl, clientX, clientY) {
    pipeEl.style.left = (clientX - pipeEl.offsetWidth / 2) + 'px';
    pipeEl.style.top = (clientY - pipeEl.offsetHeight / 2) + 'px';
  }

  function loadPhase(index) {
    state.phaseIndex = index;
    state.stepIndex = 0;
    state.isTransitioning = false;
    state.finished = false;
    state.isLeaking = true;
    state.valveAngle = 0;
    state.valveProgress = 0;
    state.sawProgress = 0;
    state.tapeLeft = 0;
    state.tapeRight = 0;
    state.particles = [];

    const phase = getCurrentPhase();
    el.pipeStage.classList.toggle('valve-right', phase.valveSide === 'right');
    el.pipeStage.classList.remove('is-flowing');
    el.valveWheel.querySelector('svg').style.transform = 'rotate(0deg)';
    el.valveStatus.textContent = 'ÁGUA ABERTA';
    el.valveStatus.classList.remove('is-closed');
    el.brokenPipe.classList.remove('is-removed');
    el.fixedPipe.classList.add('hidden');
    el.tapeLeft.style.height = '0%';
    el.tapeRight.style.height = '0%';
    el.finishOverlay.classList.add('hidden');
    el.stepCheckToast.classList.add('hidden');

    renderTrayPipes();
    updateHUD();
    setProgress(0, false);
  }

  function renderPhaseList() {
    el.phaseList.innerHTML = '';
    PHASES.forEach((phase, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'phase-option' + (idx === state.phaseIndex ? ' is-current' : '');
      btn.innerHTML = `
        <span>Fase ${idx + 1} — ${phase.name}</span>
        <span>${phase.pipeOptions.length} peça(s)</span>
      `;
      btn.addEventListener('click', () => {
        el.phaseModal.classList.add('hidden');
        loadPhase(idx);
      });
      el.phaseList.appendChild(btn);
    });
  }

  // --- ETAPAS 1 e 5: Girar o Registro ---
  function getPointerAngle(element, clientX, clientY) {
    const r = element.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    return Math.atan2(clientY - cy, clientX - cx) * (180 / Math.PI);
  }

  el.valveWheel.addEventListener('pointerdown', (e) => {
    const id = STEPS[state.stepIndex].id;
    if (id !== 'valve-close' && id !== 'valve-open') return;
    state.isTurningValve = true;
    el.valveWheel.setPointerCapture(e.pointerId);
    state.lastValvePointerAngle = getPointerAngle(el.valveWheel, e.clientX, e.clientY);
  });

  el.valveWheel.addEventListener('pointermove', (e) => {
    if (state.isTransitioning) return;
    if (!state.isTurningValve) return;
    const angle = getPointerAngle(el.valveWheel, e.clientX, e.clientY);
    let delta = angle - state.lastValvePointerAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    state.lastValvePointerAngle = angle;

    const absDelta = Math.abs(delta);
    if (absDelta > 0.5 && absDelta < 45) {
      state.valveAngle += delta;
      el.valveWheel.querySelector('svg').style.transform = `rotate(${state.valveAngle}deg)`;
      state.valveProgress += absDelta / (3.6 * getCurrentPhase().valveTurns);
      setProgress(state.valveProgress, false);
      if (state.valveProgress >= 100) {
        completeStep();
      }
    }
  });

  function stopValve() {
    state.isTurningValve = false;
  }
  el.valveWheel.addEventListener('pointerup', stopValve);
  el.valveWheel.addEventListener('pointercancel', stopValve);

  // --- ETAPA 2 (Serrar) e ETAPA 3 (Veda-rosca) no palco ---
  el.pipeStage.addEventListener('pointerdown', (e) => {
    if (state.finished) return;
    const id = STEPS[state.stepIndex].id;
    if (id === 'saw') {
      state.isSawing = true;
      state.lastSawY = e.clientY;
    } else if (id === 'tape') {
      state.isTaping = true;
      handleTaping(e.clientX, e.clientY);
    }
  });

  el.pipeStage.addEventListener('pointermove', (e) => {
    if (state.isTransitioning) return;
    if (state.finished) return;
    const id = STEPS[state.stepIndex].id;
    const stageRect = el.pipeStage.getBoundingClientRect();

    if (id === 'saw' && state.isSawing) {
      const pipeRect = el.brokenPipe.getBoundingClientRect();
      const inside =
        e.clientX >= pipeRect.left - 30 &&
        e.clientX <= pipeRect.right + 30 &&
        e.clientY >= pipeRect.top - 40 &&
        e.clientY <= pipeRect.bottom + 40;

      if (inside) {
        const dy = Math.abs(e.clientY - state.lastSawY);
        state.lastSawY = e.clientY;
        if (dy > 2) {
          state.sawProgress += dy * getCurrentPhase().sawRate;
          setProgress(state.sawProgress, false);

          el.toolCursor.style.left = (e.clientX - stageRect.left) + 'px';
          el.toolCursor.style.top = (e.clientY - stageRect.top) + 'px';
          el.toolCursor.classList.remove('hidden');

          spawnParticle(
            e.clientX - stageRect.left,
            e.clientY - stageRect.top,
            (Math.random() - 0.5) * 4,
            -2 - Math.random() * 2,
            '#BAE6FD',
            3
          );

          if (state.sawProgress >= 100) {
            completeStep();
          }
        }
      }
    } else if (id === 'tape' && state.isTaping) {
      handleTaping(e.clientX, e.clientY);
    }
  });

  function handleTaping(clientX, clientY) {
    if (state.isTransitioning) return;
    const stageRect = el.pipeStage.getBoundingClientRect();
    el.toolCursor.style.left = (clientX - stageRect.left) + 'px';
    el.toolCursor.style.top = (clientY - stageRect.top) + 'px';
    el.toolCursor.classList.remove('hidden');

    const checkThread = (threadEl, key, fillEl) => {
      if (state[key] >= 100) return;
      const r = threadEl.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (Math.hypot(clientX - cx, clientY - cy) < 62) {
        state[key] = Math.min(100, state[key] + getCurrentPhase().tapeRate);
        fillEl.style.height = state[key] + '%';
        if (state[key] >= 100) {
          threadEl.classList.remove('is-highlight');
        }
      }
    };

    checkThread(el.threadLeft, 'tapeLeft', el.tapeLeft);
    checkThread(el.threadRight, 'tapeRight', el.tapeRight);

    const totalPct = (state.tapeLeft + state.tapeRight) / 2;
    setProgress(totalPct, false);

    if (state.tapeLeft >= 100 && state.tapeRight >= 100) {
      completeStep();
    }
  }

  function stopStageAction() {
    state.isSawing = false;
    state.isTaping = false;
    el.toolCursor.classList.add('hidden');
  }
  el.pipeStage.addEventListener('pointerup', stopStageAction);
  el.pipeStage.addEventListener('pointercancel', stopStageAction);

  // Ferramentas fora de ordem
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

  // Modal de fases e botões finais
  el.btnPhasePicker.addEventListener('click', () => {
    renderPhaseList();
    el.phaseModal.classList.remove('hidden');
  });
  el.btnPhaseCancel.addEventListener('click', () => el.phaseModal.classList.add('hidden'));
  el.phaseModal.addEventListener('click', (e) => {
    if (e.target === el.phaseModal) el.phaseModal.classList.add('hidden');
  });

  el.btnReplay.addEventListener('click', () => loadPhase(state.phaseIndex));
  el.btnNextPhase.addEventListener('click', () => loadPhase(state.phaseIndex + 1));
  el.btnMenu.addEventListener('click', () => {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'SOLICITAR_VOLTAR' }, '*');
    }
  });

  // Inicialização
  resizeCanvas();
  loadPhase(0);
  animateFx();
  window.addEventListener('resize', resizeCanvas);
})();
