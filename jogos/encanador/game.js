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

  const state = {
    stepIndex: 0,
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
    isDraggingPipe: false,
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
    draggablePipe: document.getElementById('draggable-pipe'),
    toolCursor: document.getElementById('tool-cursor'),
    toolButtons: Array.from(document.querySelectorAll('.tool-btn')),
    feedbackPill: document.getElementById('feedback-pill'),
    finishOverlay: document.getElementById('finish-overlay'),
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

  function setProgress(percent) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    el.progressFill.style.width = clamped + '%';
    el.progressText.textContent = clamped + '%';
  }

  function updateHUD() {
    const current = STEPS[state.stepIndex];
    el.stepBadge.textContent = `Etapa ${state.stepIndex + 1} de ${STEPS.length}`;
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
    setProgress(100);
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
      showFeedback('Pontas vedadas! Hora de encaixar o cano novo.');
    } else if (id === 'pipe-new') {
      el.fixedPipe.classList.remove('hidden');
      showFeedback('Cano encaixado! Abra o registro para testar.');
    } else if (id === 'valve-open') {
      el.valveStatus.textContent = 'ÁGUA ABERTA';
      el.valveStatus.classList.remove('is-closed');
      el.pipeStage.classList.add('is-flowing');
      finishGame();
      return;
    }

    state.stepIndex += 1;
    state.valveProgress = 0;
    state.isTurningValve = false;
    state.isSawing = false;
    state.isTaping = false;
    el.toolCursor.classList.add('hidden');
    updateHUD();
    setProgress(0);
  }

  function finishGame() {
    state.finished = true;
    el.valveWheel.classList.remove('is-pulsing');
    setTimeout(() => {
      el.finishOverlay.classList.remove('hidden');
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'JOGO_FINALIZADO', payload: { jogo: 'encanador' } }, '*');
      }
    }, 900);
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
      state.valveProgress += absDelta / 3.6; // ~360 graus completos
      setProgress(state.valveProgress);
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
          state.sawProgress += dy * 0.14;
          setProgress(state.sawProgress);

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
        state[key] = Math.min(100, state[key] + 8);
        fillEl.style.height = state[key] + '%';
        if (state[key] >= 100) {
          threadEl.classList.remove('is-highlight');
        }
      }
    };

    checkThread(el.threadLeft, 'tapeLeft', el.tapeLeft);
    checkThread(el.threadRight, 'tapeRight', el.tapeRight);

    const totalPct = (state.tapeLeft + state.tapeRight) / 2;
    setProgress(totalPct);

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

  // --- ETAPA 4: Arrastar e Encaixar o Cano Novo ---
  el.draggablePipe.addEventListener('pointerdown', (e) => {
    if (STEPS[state.stepIndex].id !== 'pipe-new') return;
    state.isDraggingPipe = true;
    el.draggablePipe.setPointerCapture(e.pointerId);
    el.draggablePipe.classList.add('is-dragging');
    moveDraggablePipe(e.clientX, e.clientY);
  });

  function moveDraggablePipe(clientX, clientY) {
    const w = el.draggablePipe.offsetWidth;
    const h = el.draggablePipe.offsetHeight;
    el.draggablePipe.style.left = (clientX - w / 2) + 'px';
    el.draggablePipe.style.top = (clientY - h / 2) + 'px';
  }

  el.draggablePipe.addEventListener('pointermove', (e) => {
    if (!state.isDraggingPipe) return;
    moveDraggablePipe(e.clientX, e.clientY);
  });

  function dropDraggablePipe(e) {
    if (!state.isDraggingPipe) return;
    state.isDraggingPipe = false;
    el.draggablePipe.classList.remove('is-dragging');
    el.draggablePipe.style.left = '';
    el.draggablePipe.style.top = '';

    const slotRect = el.pipeSlot.getBoundingClientRect();
    const cx = slotRect.left + slotRect.width / 2;
    const cy = slotRect.top + slotRect.height / 2;

    if (Math.hypot(e.clientX - cx, e.clientY - cy) < 120) {
      completeStep();
    } else {
      showFeedback('Solte o cano novo bem no espaço tracejado!');
    }
  }

  el.draggablePipe.addEventListener('pointerup', dropDraggablePipe);
  el.draggablePipe.addEventListener('pointercancel', dropDraggablePipe);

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

  // Botões finais
  el.btnReplay.addEventListener('click', () => window.location.reload());
  el.btnMenu.addEventListener('click', () => {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'SOLICITAR_VOLTAR' }, '*');
    }
  });

  // Inicialização
  resizeCanvas();
  updateHUD();
  setProgress(0);
  animateFx();
  window.addEventListener('resize', resizeCanvas);
})();
