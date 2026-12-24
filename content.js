(() => {
  if (!("documentPictureInPicture" in window)) {
    console.warn("[Chess PiP] Document Picture-in-Picture não suportado neste navegador.");
    return;
  }

  // Do mais externo (tabuleiro + jogadores) pro mais interno (só o tabuleiro)
  const SELECTORS = [
    "#board-layout-main",      // chess.com (tabuleiro + nomes + relógios)
    "wc-chess-board",          // chess.com (só o tabuleiro)
    "chess-board",             // chess.com (variação)
    ".round__app__board",      // lichess partida
    ".puzzle__board",          // lichess puzzle
    ".analyse__board",         // lichess análise
    ".cg-wrap"                 // lichess fallback
  ];

  const IS_LICHESS = location.hostname === "lichess.org";

  let pipWin = null;

  const findTarget = () => {
    for (const sel of SELECTORS) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    return null;
  };

  // No lichess as imagens do tabuleiro e das peças usam endereço relativo ao arquivo CSS,
  // que deixa de valer quando a regra é copiada pra janelinha
  const absoluteUrls = (css, base) =>
    css.replace(/url\((["']?)(?!data:|blob:|#)([^"')]+)\1\)/g, (all, _q, url) => {
      try { return `url("${new URL(url, base).href}")`; } catch (_) { return all; }
    });

  const copyStyles = (target) => {
    for (const sheet of document.styleSheets) {
      try {
        let css = [...sheet.cssRules].map((r) => r.cssText).join("\n");
        if (IS_LICHESS) css = absoluteUrls(css, sheet.href || location.href);
        const style = target.document.createElement("style");
        style.textContent = css;
        target.document.head.appendChild(style);
      } catch (e) {
        if (sheet.href) {
          const link = target.document.createElement("link");
          link.rel = "stylesheet";
          link.href = sheet.href;
          target.document.head.appendChild(link);
        }
      }
    }
    // Preserva classes de tema (dark/light) do <html> e <body>
    target.document.documentElement.className = document.documentElement.className;
    target.document.body.className = document.body.className;
    // O lichess guarda o tema do tabuleiro e das peças em data-* e style do <html> e <body>
    if (IS_LICHESS) {
      for (const [from, to] of [
        [document.documentElement, target.document.documentElement],
        [document.body, target.document.body]
      ]) {
        for (const name of ["style", "data-board", "data-board3d", "data-piece-set", "data-piece-set3d"]) {
          if (from.hasAttribute(name)) to.setAttribute(name, from.getAttribute(name));
        }
      }
    }
  };

  // --- Botões achados pelo texto/aria-label/title, na página E dentro da janelinha (o modal de fim de partida vai junto com o tabuleiro) ---
  const BAD_RE = /(lance|movimento|move)/i;
  const NEXT_RE = /(next|pr[oó]xim[oa])\s*(puzzle|problem|desafio|quebra|exerc|t[aá]tica)/i;
  const RETRY_RE = /(try\s*again|retry|tentar\s*(de\s*)?novo|tentar\s*novamente|repetir)/i;
  const REMATCH_RE = /(rematch|revanche)/i;
  const NEWN_RE = /(new\s*\d+\s*(min|\|)|nov[oa]\s*\d+\s*min)/i;
  const NEWGAME_RE = /(new\s*game|nova\s*partida|novo\s*jogo)/i;
  const REVIEW_RE = /(game\s*review|revis[aã]o\s*(da\s*)?partida|review\s*game|analis(ar|e)\s*(a\s*)?partida)/i;

  const textOf = (b) =>
    [b.innerText, b.getAttribute("aria-label"), b.getAttribute("title"), b.getAttribute("data-cy")]
      .filter(Boolean).join(" ").trim();
  const findBtn = (re) => {
    const docs = [document];
    if (pipWin && pipWin.document) docs.unshift(pipWin.document); // modal da janelinha primeiro
    for (const d of docs) {
      const hit = [...d.querySelectorAll("button, a, [role=button]")].find((b) => {
        if (b.closest("#chess-pip-bar")) return false; // ignora a própria barra
        const t = textOf(b);
        return t && re.test(t) && !BAD_RE.test(t) && b.getClientRects().length > 0 && !b.disabled;
      });
      if (hit) return hit;
    }
    return null;
  };

  const findNextPuzzleBtn = () => findBtn(NEXT_RE);
  const findRetryBtn = () => findBtn(RETRY_RE);
  const findRematchBtn = () => findBtn(REMATCH_RE);
  const findReviewBtn = () => findBtn(REVIEW_RE);
  // Fim de partida = aparece Revanche ou "Nova partida de N min"
  const isGameOver = () => !!(findRematchBtn() || findBtn(NEWN_RE));
  const findNewGameBtn = () => findBtn(NEWN_RE) || (isGameOver() && findBtn(NEWGAME_RE)) || null;

  // --- Bônus do Solucionador Diário: tela que fica na página principal e trava o avanço ---
  const BONUS_RE = /(solucionador\s*di[aá]rio|daily\s*solver|recompensa|reward|b[oô]nus|bonus)/i;
  const CTA_RE = /(claim|resgatar|coletar|collect|continuar|continue|conclu[ií]r|pr[oó]xim[oa]\s*(puzzle|problem)|next\s*(puzzle|problem)|fechar|close|got\s*it|entendi)/i;
  // Retorna { root, overlay }: overlay=true quando é uma tela sobreposta de verdade (fixed/dialog)
  const findBonusRoot = () => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!BONUS_RE.test(n.nodeValue)) continue;
      const el = n.parentElement;
      if (!el || el.closest("#chess-pip-bar") || el.getClientRects().length === 0) continue;
      // sobe até o contêiner do modal/overlay
      let c = el, best = null, overlay = false;
      for (let i = 0; i < 10 && c && c !== document.body; i++, c = c.parentElement) {
        const fixed = getComputedStyle(c).position === "fixed";
        const dialog = c.getAttribute("role") === "dialog";
        if (fixed || dialog || /modal|overlay|popover|dialog|backdrop|reward|daily/i.test(String(c.className))) {
          best = c;
          if (fixed || dialog) { overlay = true; break; }
        }
      }
      return { root: best || el.parentElement || el, overlay };
    }
    return null;
  };
  // Botão que dispensa o bônus (Continuar/Resgatar/Fechar/Próximo...), só dentro da tela do bônus
  const findBonusCta = () => {
    const f = findBonusRoot();
    if (!f) return null;
    const btns = [...f.root.querySelectorAll("button, a, [role=button]")].filter(
      (b) => b.getClientRects().length > 0 && !b.disabled && !b.closest("#chess-pip-bar")
    );
    return btns.find((b) => CTA_RE.test(textOf(b))) ||
           btns.find((b) => /primary|green|next|continue/i.test(String(b.className))) || null;
  };
  // "Próximo": se o bônus estiver na tela, dispensa ele primeiro; senão, próximo puzzle.
  // Só age com o puzzle resolvido (botão de próximo existe) ou com uma tela sobreposta de verdade.
  const findNextOrBonus = () => {
    const nb = findNextPuzzleBtn();
    const f = findBonusRoot();
    if (!nb && !(f && f.overlay)) return null;
    return findBonusCta() || nb;
  };

  async function openPip() {
    if (pipWin) { pipWin.close(); return; }

    let el = findTarget();
    if (!el) { alert("Chess PiP: não achei o tabuleiro nesta página."); return; }

    const size = Math.min(el.getBoundingClientRect().width || 480, 600);
    pipWin = await documentPictureInPicture.requestWindow({
      width: Math.round(size),
      height: Math.round(el.getBoundingClientRect().height || size)
    });

    copyStyles(pipWin);

    const st = pipWin.document.createElement("style");
    st.textContent = `
      html, body { margin:0; padding:0; background:#161512; overflow:hidden; }
      #pip-wrap { background:#161512; width:100vw; height:100vh; display:flex; align-items:center; justify-content:center; }
      #pip-wrap > * { width:min(100vw, 100vh) !important; max-width:100vw !important; margin:0 !important; }
      ${IS_LICHESS ? "#pip-wrap > .main-board { flex:none; height:min(100vw, 100vh) !important; padding:0 !important; }" : ""}
    `;
    pipWin.document.head.appendChild(st);

    const usedSel = SELECTORS.find((sel) => document.querySelector(sel) === el);
    // Lichess: as peças só são desenhadas dentro de um elemento .is2d ou .is3d, que fica fora do tabuleiro
    const viewClass = IS_LICHESS && ["is2d", "is3d"].find((c) => el.closest("." + c));
    let placeholder = document.createComment("chess-pip-placeholder");
    el.replaceWith(placeholder);

    const wrap = pipWin.document.createElement("div");
    wrap.id = "pip-wrap";
    if (viewClass) wrap.className = viewClass;
    wrap.appendChild(el);
    pipWin.document.body.appendChild(wrap);

    // Repassa uma tecla de seta pro site (janela principal)
    const ARROWS = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
    const sendKey = (key, code, shiftKey = false) => {
      const kc = ARROWS[key] || (key === "Escape" ? 27 : 0);
      const init = { key, code: code || key, keyCode: kc, which: kc, shiftKey, bubbles: true, cancelable: true };
      document.body.dispatchEvent(new KeyboardEvent("keydown", init));
      document.body.dispatchEvent(new KeyboardEvent("keyup", init));
    };
    // ‹ › da janelinha: clica nas setas do próprio site se estiverem ativas; senão manda a tecla
    const STEP_RE = { ArrowLeft: /(previous|anterior|voltar|back)/i, ArrowRight: /(next|pr[oó]xim[oa]|avan)/i };
    const step = (key) => {
      const nav = [...document.querySelectorAll("button, [role=button]")].find((b) => {
        const t = textOf(b);
        return STEP_RE[key].test(t) && /(move|lance|movimento)/i.test(t) &&
          b.getClientRects().length > 0 && !b.disabled && b.getAttribute("aria-disabled") !== "true";
      });
      if (nav) nav.click(); else sendKey(key);
    };

    // Barra de ações inteligente: aparece quando o puzzle é resolvido / a partida acaba
    const isPuzzle = location.pathname.includes("/puzzle");
    const ACTIONS = isPuzzle
      ? [
          { label: "Próximo ▶", find: findNextOrBonus, primary: true },
          { label: "↺", title: "Tentar de novo", find: findRetryBtn, key: "r" }
        ]
      : [
          { label: "Nova ＋", title: "Nova partida (N)", find: findNewGameBtn, key: "n" },
          { label: "Revanche ↻", title: "Revanche (Espaço)", find: findRematchBtn, primary: true, key: "r" },
          { label: "Revisão 🔍", title: "Revisão da partida (V)", find: findReviewBtn, key: "v" }
        ];

    const bar = pipWin.document.createElement("div");
    bar.id = "chess-pip-bar";
    Object.assign(bar.style, {
      position: "fixed", left: "0", right: "0", bottom: "0", zIndex: "2147483647",
      display: "none", gap: "6px", padding: "6px", alignItems: "center",
      background: "rgba(22,21,18,.96)", font: "600 13px sans-serif", color: "#fff"
    });
    [["‹", "ArrowLeft", "Lance anterior (←)"], ["›", "ArrowRight", "Próximo lance (→)"]].forEach(([lbl, key, tip]) => {
      const sb = pipWin.document.createElement("button");
      sb.textContent = lbl; sb.title = tip;
      Object.assign(sb.style, {
        padding: "7px 12px", border: "none", borderRadius: "6px", background: "#4a4846",
        color: "#fff", font: "700 16px sans-serif", cursor: "pointer", lineHeight: "1"
      });
      sb.addEventListener("click", () => step(key));
      bar.appendChild(sb);
    });
    const btns = ACTIONS.map((act) => {
      const b = pipWin.document.createElement("button");
      b.textContent = act.label;
      if (act.title) b.title = act.title;
      Object.assign(b.style, {
        flex: act.primary ? "2" : "1", padding: "9px 6px", border: "none", borderRadius: "6px",
        background: act.primary ? "#81b64c" : "#4a4846", color: "#fff", font: "inherit",
        cursor: "pointer", display: "none", whiteSpace: "nowrap"
      });
      b.addEventListener("click", () => { const t = act.find(); if (t) t.click(); });
      bar.appendChild(b);
      return b;
    });

    // Puzzles: opção de avançar sozinho após resolver (desligada por padrão)
    let autoBox = null;
    if (isPuzzle) {
      const lab = pipWin.document.createElement("label");
      lab.textContent = " Auto";
      Object.assign(lab.style, { fontSize: "12px", cursor: "pointer", whiteSpace: "nowrap" });
      autoBox = pipWin.document.createElement("input");
      autoBox.type = "checkbox";
      try { autoBox.checked = localStorage.getItem("chessPipAuto") === "1"; } catch (_) {}
      autoBox.addEventListener("change", () => {
        try { localStorage.setItem("chessPipAuto", autoBox.checked ? "1" : "0"); } catch (_) {}
      });
      lab.prepend(autoBox);
      bar.appendChild(lab);
    }
    pipWin.document.body.appendChild(bar);

    let autoTimer = null;
    const refresh = () => {
      // Se o site recriou o tabuleiro (nova partida/puzzle), puxa o novo pra janelinha
      if (usedSel) {
        const fresh = document.querySelector(usedSel);
        if (fresh && fresh !== el && !el.contains(fresh)) {
          const np = document.createComment("chess-pip-placeholder");
          fresh.replaceWith(np);
          wrap.replaceChildren(fresh);
          placeholder = np;
          el = fresh;
        }
      }
      const found = ACTIONS.map((a) => a.find());
      // Puzzle: mostra o que existir. Partida: nos 3 botões juntos quando acaba.
      const show = isPuzzle ? found.some(Boolean) : isGameOver();
      ACTIONS.forEach((a, i) => {
        btns[i].style.display = (isPuzzle ? !!found[i] : show) ? "block" : "none";
        btns[i].disabled = !found[i];
        btns[i].style.opacity = found[i] ? "1" : "0.4";
      });
      bar.style.display = show ? "flex" : "none";
      // Auto-avançar: espera 1,2s depois que o botão de próximo aparece
      if (isPuzzle && autoBox?.checked && findNextOrBonus() && !autoTimer) {
        autoTimer = setTimeout(() => {
          const t = findNextOrBonus();
          if (t) t.click();
          setTimeout(() => (autoTimer = null), 2500);
        }, 1200);
      }
    };
    const timer = setInterval(() => { if (!pipWin) return clearInterval(timer); refresh(); }, 300);
    pipWin.addEventListener("pagehide", () => clearInterval(timer));

    // Atalhos na janelinha: Espaço/Enter = ação principal; N = nova; R = revanche/tentar de novo; V = revisão
    pipWin.document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const k = e.key.toLowerCase();
      const act = (k === " " || k === "enter") ? ACTIONS.find((a) => a.primary) : ACTIONS.find((a) => a.key === k);
      const t = act && act.find();
      if (t) { e.preventDefault(); t.click(); }
    });

    // Setas ← → (lance anterior/próximo), ↑ ↓ (início/fim): repassa pro site na janela principal
    pipWin.document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { sendKey("Escape", "Escape"); return; } // Esc também fecha telas do site
      if (!ARROWS[e.key] || e.ctrlKey || e.altKey || e.metaKey) return;
      e.preventDefault();
      sendKey(e.key, e.code, e.shiftKey);
    });

    // O site escuta o arrasto (move/up) no documento principal; repassa os eventos da janelinha
    const forward = (e) => {
      try {
        const Ctor = e.type.startsWith("pointer") ? PointerEvent : MouseEvent;
        document.dispatchEvent(new Ctor(e.type, e));
      } catch (_) {}
    };
    ["pointermove", "pointerup", "mousemove", "mouseup"].forEach((t) =>
      pipWin.document.addEventListener(t, forward, true)
    );

    // Setas de análise (botão direito + arrastar): o menu do navegador cancelava o desenho dentro da janelinha
    pipWin.document.addEventListener("contextmenu", (e) => e.preventDefault(), true);

    // Faz o site recalcular o tamanho do tabuleiro
    setTimeout(() => {
      pipWin?.dispatchEvent(new Event("resize"));
      window.dispatchEvent(new Event("resize"));
    }, 100);

    pipWin.addEventListener("pagehide", () => {
      placeholder.replaceWith(el);
      pipWin = null;
      btn.style.display = "";
      setTimeout(() => window.dispatchEvent(new Event("resize")), 100);
    });

    btn.style.display = "none";
  }

  // Botão flutuante na página
  const btn = document.createElement("button");
  btn.textContent = "♟ PiP";
  Object.assign(btn.style, {
    position: "fixed", bottom: "16px", right: "16px", zIndex: "2147483647",
    padding: "8px 14px", border: "none", borderRadius: "8px",
    background: "#81b64c", color: "#fff", font: "600 14px sans-serif",
    cursor: "pointer", boxShadow: "0 2px 8px rgba(0,0,0,.4)"
  });
  btn.addEventListener("click", openPip);
  document.body.appendChild(btn);

  // Atalho Alt+P (também conta como gesto do usuário)
  window.addEventListener("keydown", (e) => {
    if (e.altKey && e.key.toLowerCase() === "p") { e.preventDefault(); openPip(); }
  });
})();
