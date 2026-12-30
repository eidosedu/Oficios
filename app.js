(function () {
  'use strict';

  const state = {
    selectedCategory: 'Todas',
    activeGame: null,
    deferredPrompt: null,
    confirmCallback: null,
    toastTimer: null
  };

  // Referências de DOM
  const el = {
    filters: document.getElementById('category-filters'),
    grid: document.getElementById('games-grid'),
    emptyState: document.getElementById('empty-state'),
    btnInstall: document.getElementById('btn-install'),
    btnInfo: document.getElementById('btn-info'),
    stage: document.getElementById('game-stage'),
    stageTitle: document.getElementById('stage-title'),
    btnStageBack: document.getElementById('btn-stage-back'),
    btnStageRestart: document.getElementById('btn-stage-restart'),
    frame: document.getElementById('game-frame'),
    modalConfirm: document.getElementById('modal-confirm'),
    confirmTitle: document.getElementById('confirm-title'),
    confirmMessage: document.getElementById('confirm-message'),
    btnConfirmCancel: document.getElementById('btn-confirm-cancel'),
    btnConfirmOk: document.getElementById('btn-confirm-ok'),
    modalInfo: document.getElementById('modal-info'),
    infoCacheStatus: document.getElementById('info-cache-status'),
    btnInfoClose: document.getElementById('btn-info-close'),
    toast: document.getElementById('app-toast')
  };

  // Bloqueia menu de contexto para estética de aplicativo instalado
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // Ponte Kodular
  function enviarParaKodular(comando) {
    if (window.AppInventor && typeof window.AppInventor.setWebViewString === 'function') {
      window.AppInventor.setWebViewString(String(comando));
    }
  }

  window.receberTextoDoKodular = function (texto) {
    if (state.activeGame && el.frame.contentWindow) {
      el.frame.contentWindow.postMessage(
        { type: 'KODULAR_TEXTO', payload: texto },
        '*'
      );
    }
  };

  window.handleAndroidBack = function () {
    if (!el.modalInfo.classList.contains('hidden')) {
      closeModal(el.modalInfo);
      return;
    }

    if (!el.modalConfirm.classList.contains('hidden')) {
      closeModal(el.modalConfirm);
      return;
    }

    if (state.activeGame) {
      requestCloseGame();
      return;
    }

    enviarParaKodular('VOLTAR_MENU');
  };

  // Toast nativo
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 2600);
  }

  // Modais
  function openConfirm(title, message, onConfirm) {
    el.confirmTitle.textContent = title;
    el.confirmMessage.textContent = message;
    state.confirmCallback = onConfirm;
    el.modalConfirm.classList.remove('hidden');
  }

  function openModal(modalEl) {
    modalEl.classList.remove('hidden');
  }

  function closeModal(modalEl) {
    modalEl.classList.add('hidden');
    if (modalEl === el.modalConfirm) {
      state.confirmCallback = null;
    }
  }

  // Fechar ao clicar fora apenas nos modais permitidos
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop && backdrop.dataset.closeOutside === 'true') {
        closeModal(backdrop);
      }
    });
  });

  el.btnConfirmCancel.addEventListener('click', () => closeModal(el.modalConfirm));
  el.btnConfirmOk.addEventListener('click', () => {
    const fn = state.confirmCallback;
    closeModal(el.modalConfirm);
    if (typeof fn === 'function') fn();
  });

  el.btnInfo.addEventListener('click', () => openModal(el.modalInfo));
  el.btnInfoClose.addEventListener('click', () => closeModal(el.modalInfo));

  // Categorias e Grade
  function getGames() {
    return Array.isArray(window.GAMES_DB) ? window.GAMES_DB : [];
  }

  function renderCategories() {
    const games = getGames();
    const categories = ['Todas', ...new Set(games.map((g) => g.categoria).filter(Boolean))];

    el.filters.innerHTML = '';
    categories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-chip' + (state.selectedCategory === cat ? ' is-active' : '');
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        state.selectedCategory = cat;
        renderCategories();
        renderGrid();
      });
      el.filters.appendChild(btn);
    });
  }

  function createFallbackSvg() {
    return `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="5" width="18" height="14" rx="2"></rect>
        <circle cx="8.5" cy="10.5" r="1.5"></circle>
        <path d="M21 15l-5-5L5 19"></path>
      </svg>
    `;
  }

  function renderGrid() {
    const games = getGames().filter((g) => {
      if (state.selectedCategory === 'Todas') return true;
      return g.categoria === state.selectedCategory;
    });

    el.grid.innerHTML = '';

    if (games.length === 0) {
      el.emptyState.classList.remove('hidden');
      return;
    }

    el.emptyState.classList.add('hidden');

    games.forEach((game) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'game-card' + (game.ativo ? '' : ' is-disabled');

      const badgeText = game.ativo ? `${game.etapas || 1} etapas` : 'Em breve';
      const accent = game.cor || '#2563EB';

      card.innerHTML = `
        <div class="card-thumb-wrap">
          <img class="card-thumb" src="${game.thumb}" alt="${game.titulo}" loading="lazy">
          <div class="card-thumb-fallback hidden" style="background:${accent};">
            ${createFallbackSvg()}
          </div>
          <span class="card-badge">${badgeText}</span>
        </div>
        <div class="card-body">
          <div class="card-meta">
            <span>${game.categoria || 'Geral'}</span>
          </div>
          <h2 class="card-title">${game.titulo}</h2>
          <p class="card-desc">${game.descricao || ''}</p>
        </div>
      `;

      const img = card.querySelector('.card-thumb');
      const fallback = card.querySelector('.card-thumb-fallback');
      img.addEventListener('error', () => {
        img.classList.add('is-broken');
        fallback.classList.remove('hidden');
      });

      card.addEventListener('click', () => {
        if (!game.ativo) {
          showToast('Simulador ainda não disponível.');
          return;
        }
        openGame(game);
      });

      el.grid.appendChild(card);
    });
  }

  // Controle do Iframe (Simulador)
  function openGame(game) {
    state.activeGame = game;
    el.stageTitle.textContent = game.titulo;
    el.frame.src = game.pasta;
    el.stage.classList.remove('hidden');
    el.stage.setAttribute('aria-hidden', 'false');
  }

  function closeGameNow() {
    el.frame.src = 'about:blank';
    el.stage.classList.add('hidden');
    el.stage.setAttribute('aria-hidden', 'true');
    state.activeGame = null;
  }

  function requestCloseGame() {
    openConfirm(
      'Sair do simulador?',
      'O progresso atual desta atividade será encerrado.',
      closeGameNow
    );
  }

  function requestRestartGame() {
    openConfirm(
      'Reiniciar atividade?',
      'A simulação voltará para a primeira etapa.',
      () => {
        if (!state.activeGame) return;
        el.frame.src = state.activeGame.pasta;
      }
    );
  }

  el.btnStageBack.addEventListener('click', requestCloseGame);
  el.btnStageRestart.addEventListener('click', requestRestartGame);

  // Comunicação Iframe -> Container
  window.addEventListener('message', (event) => {
    if (!event.data || typeof event.data !== 'object') return;
    const { type, payload } = event.data;

    switch (type) {
      case 'SOLICITAR_VOLTAR':
        closeGameNow();
        break;
      case 'JOGO_FINALIZADO':
        showToast('Atividade concluída.');
        break;
      case 'KODULAR_BRIDGE':
        if (payload) enviarParaKodular(payload);
        break;
      default:
        break;
    }
  });

  // Instalação PWA via Navegador
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredPrompt = e;
    el.btnInstall.classList.remove('hidden');
  });

  el.btnInstall.addEventListener('click', async () => {
    if (!state.deferredPrompt) return;
    state.deferredPrompt.prompt();
    const { outcome } = await state.deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      el.btnInstall.classList.add('hidden');
    }
    state.deferredPrompt = null;
  });

  window.addEventListener('appinstalled', () => {
    el.btnInstall.classList.add('hidden');
    state.deferredPrompt = null;
    showToast('Aplicativo instalado.');
  });

  // Registro do Service Worker
  function registerSW() {
    if (!('serviceWorker' in navigator)) {
      el.infoCacheStatus.textContent = 'Não suportado';
      return;
    }

    navigator.serviceWorker
      .register('./sw.js')
      .then(() => {
        el.infoCacheStatus.textContent = 'Ativo e pronto';
      })
      .catch(() => {
        el.infoCacheStatus.textContent = 'Falha ao ativar';
      });
  }

  // Inicialização
  renderCategories();
  renderGrid();
  registerSW();
})();
