/* ==========================================================================
   FACUNDO VILLALBA — MOTOR DE INTERACCIÓN MODERNO (MPA + TOP LAYER + UX)
   ========================================================================== */

(() => {
  "use strict";

  const CONTACT_CONFIG = {
    email: "facuvillalbaweb@gmail.com",
    endpoint: "", // Opcional: URL de Formspree / Web3Forms
    whatsapp: "543751340173",
  };

  const PRELOAD_DURATION_MS = 3000;
  const FADE_OUT_MS = 180;
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canUseNativeMPA =
    "onpagereveal" in window &&
    (window.location.protocol === "http:" || window.location.protocol === "https:") &&
    !reducedMotionQuery.matches;
  const prefetchedUrls = new Set();
  let isNavigating = false;
  let supportsDisplayTransition;

  if (!canUseNativeMPA && !reducedMotionQuery.matches) {
    document.documentElement.classList.add("use-stage-transitions");
  }

  /* ------------------------------------------------------------------------
     0. PRELOADER DE ENTRADA (3 SEGUNDOS EXACTOS SOLO AL INGRESAR AL SITIO)
     ------------------------------------------------------------------------ */
  function markSiteEntered() {
    try {
      sessionStorage.setItem("fv_site_entered", "1");
    } catch {
      // Sin almacenamiento disponible
    }
    window.name = "fv_site_entered";
  }

  function clearSiteEntered() {
    try {
      sessionStorage.removeItem("fv_site_entered");
    } catch {
      // Sin almacenamiento disponible
    }
    if (window.name === "fv_site_entered") {
      window.name = "";
    }
  }

  function initPreloader() {
    const preloader = document.getElementById("sitePreloader");
    const root = document.documentElement;
    if (!preloader || !root.classList.contains("has-preloader")) {
      if (preloader) preloader.hidden = true;
      markSiteEntered();
      return;
    }

    markSiteEntered();

    const barFill = document.getElementById("preloaderBarFill");
    const percentEl = document.getElementById("preloaderPercent");
    const startTime = performance.now();

    const finishPreloader = () => {
      if (barFill) barFill.style.transform = "scaleX(1)";
      if (percentEl) percentEl.textContent = "100%";

      preloader.classList.add("is-done");
      root.classList.remove("has-preloader");

      window.setTimeout(() => {
        preloader.hidden = true;
      }, 340);
    };

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / PRELOAD_DURATION_MS);

      if (barFill) {
        barFill.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
      if (percentEl) {
        const pct = String(Math.floor(progress * 100)).padStart(2, "0");
        percentEl.textContent = `${pct}%`;
      }

      if (progress < 1) {
        window.requestAnimationFrame(tick);
      } else {
        finishPreloader();
      }
    };

    window.requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------------
     1. RECUPERACIÓN SEGURA DE BFCACHE (BOTÓN ATRÁS / ADELANTE)
     ------------------------------------------------------------------------ */
  window.addEventListener("pageshow", (event) => {
    isNavigating = false;
    document.body.classList.remove("is-leaving");
    if (event.persisted) {
      const shell = document.querySelector(".app-shell");
      if (shell) {
        shell.style.opacity = "";
      }
    }
  });

  /* ------------------------------------------------------------------------
     2. PREFETCH LIGERO Y NAVEGACIÓN NATIVA / FALLBACK CROSS-FADE
     ------------------------------------------------------------------------ */
  function isInternalPageLink(anchor) {
    if (!anchor || !anchor.getAttribute("href")) return false;
    const rawHref = anchor.getAttribute("href").trim();

    if (
      rawHref.startsWith("#") ||
      rawHref.startsWith("mailto:") ||
      rawHref.startsWith("tel:") ||
      rawHref.startsWith("javascript:") ||
      anchor.target === "_blank" ||
      anchor.hasAttribute("download")
    ) {
      return false;
    }

    try {
      const targetUrl = new URL(anchor.href, window.location.href);
      if (targetUrl.origin !== window.location.origin) return false;
      if (
        targetUrl.pathname === window.location.pathname &&
        targetUrl.search === window.location.search
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  function prefetchInternalLink(anchor) {
    if (!isInternalPageLink(anchor)) return;
    if (window.location.protocol !== "http:" && window.location.protocol !== "https:") return;

    const cleanUrl = anchor.href.split("#")[0];
    if (prefetchedUrls.has(cleanUrl)) return;
    prefetchedUrls.add(cleanUrl);

    const link = document.createElement("link");
    link.rel = "prefetch";
    link.as = "document";
    link.href = cleanUrl;
    document.head.appendChild(link);
  }

  function navigateWithFade(url) {
    if (isNavigating) return;
    isNavigating = true;

    const drawer = document.getElementById("mobileDrawer");
    if (drawer?.open) {
      drawer.close();
    }

    document.body.classList.add("is-leaving");
    window.setTimeout(() => {
      window.location.href = url;
    }, FADE_OUT_MS);
  }

  document.addEventListener("pointerenter", (event) => {
    const anchor = event.target.closest?.("a");
    if (anchor) prefetchInternalLink(anchor);
  }, true);

  document.addEventListener("focusin", (event) => {
    const anchor = event.target.closest?.("a");
    if (anchor) prefetchInternalLink(anchor);
  });

  document.addEventListener("click", (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const anchor = event.target.closest("a");
    if (!anchor) return;

    const rawHref = (anchor.getAttribute("href") || "").trim();
    const isSameTabExternal =
      rawHref &&
      !rawHref.startsWith("#") &&
      !rawHref.startsWith("mailto:") &&
      !rawHref.startsWith("tel:") &&
      !rawHref.startsWith("javascript:") &&
      (!anchor.target || anchor.target === "_self");

    if (isSameTabExternal) {
      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) {
          clearSiteEntered();
          return;
        }
      } catch {
        // Ignorar URLs inválidas
      }
    }

    if (!isInternalPageLink(anchor)) return;

    const drawer = document.getElementById("mobileDrawer");
    if (drawer?.open) {
      drawer.close();
    }

    // Si el navegador soporta Cross-Document View Transitions en HTTP/HTTPS o hay movimiento reducido,
    // delegamos en la navegación nativa instantánea sin retardo artificial.
    if (canUseNativeMPA || reducedMotionQuery.matches) {
      return;
    }

    event.preventDefault();
    navigateWithFade(anchor.href);
  });

  /* ------------------------------------------------------------------------
     3. UTILIDADES TOP-LAYER (<dialog>) Y FALLBACK LIGHT-DISMISS
     ------------------------------------------------------------------------ */
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
      return false;
    }
    const probe = document.createElement("div");
    probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = "none";
    supportsDisplayTransition = getComputedStyle(probe).display === "block";
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay());
  }

  async function closeTopLayer(dialog) {
    if (!dialog || !dialog.open || dialog.hasAttribute("data-closing")) return;

    if (!supportsTopLayerExit() && !reducedMotionQuery.matches) {
      dialog.setAttribute("data-closing", "");
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => window.setTimeout(resolve, 600)),
        ]);
      }
      if (!dialog.hasAttribute("data-closing")) return;
      dialog.removeAttribute("data-closing");
    }

    if (dialog.open) {
      dialog.close();
    }
  }

  function initDialogTopLayerFallbacks() {
    const dialogs = document.querySelectorAll('dialog[closedby="any"]');
    if (!dialogs.length) return;

    dialogs.forEach((dialog) => {
      dialog.addEventListener("cancel", (event) => {
        if (event.cancelable) {
          event.preventDefault();
          closeTopLayer(dialog);
        }
      });

      if (!("closedBy" in HTMLDialogElement.prototype)) {
        const isOutsideContent = (event) => {
          const contentTarget = dialog.querySelector(".modal-dialog, .mobile-drawer-inner") || dialog;
          const rect = contentTarget.getBoundingClientRect();
          return (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          );
        };

        let pressedOutside = false;
        dialog.addEventListener("pointerdown", (event) => {
          pressedOutside = isOutsideContent(event);
        });
        dialog.addEventListener("pointerup", (event) => {
          if (pressedOutside && isOutsideContent(event)) {
            closeTopLayer(dialog);
          }
          pressedOutside = false;
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. MENÚ HAMBURGUESA NATIVO CON <dialog>
     ------------------------------------------------------------------------ */
  function initMobileMenu() {
    const toggle = document.getElementById("navToggle");
    const drawer = document.getElementById("mobileDrawer");
    const closeBtn = document.getElementById("mobileDrawerClose");
    if (!toggle || !drawer) return;

    toggle.addEventListener("click", () => {
      if (drawer.open) {
        closeTopLayer(drawer);
      } else {
        drawer.removeAttribute("data-closing");
        drawer.showModal();
        toggle.classList.add("is-open");
        toggle.setAttribute("aria-expanded", "true");
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        closeTopLayer(drawer);
      });
    }

    drawer.addEventListener("close", () => {
      drawer.removeAttribute("data-closing");
      toggle.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 820 && drawer.open) {
        drawer.close();
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. GALERÍA FILTRABLE Y MODAL NATIVO CON NAVEGACIÓN ANTERIOR / SIGUIENTE
     ------------------------------------------------------------------------ */
  function initProjectsShowcase() {
    const filterButtons = document.querySelectorAll(".filter-btn[data-filter]");
    const projectCards = [...document.querySelectorAll(".project-card[data-category]")];
    const filterStatus = document.getElementById("filterStatus");
    const modal = document.getElementById("projectModal");

    projectCards.forEach((card, index) => {
      const id = card.getAttribute("data-project-id") || `item-${index + 1}`;
      card.style.viewTransitionName = `project-${id}`;
    });

    if (filterButtons.length && projectCards.length) {
      const applyFilter = (selected) => {
        let visibleCount = 0;
        projectCards.forEach((card) => {
          const category = card.getAttribute("data-category");
          const matches = selected === "all" || category === selected;
          card.classList.toggle("is-hidden", !matches);
          if (matches) visibleCount += 1;
        });

        if (filterStatus) {
          filterStatus.textContent = `Mostrando ${visibleCount} ${visibleCount === 1 ? "proyecto" : "proyectos"}`;
        }
      };

      filterButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          const selected = btn.getAttribute("data-filter") || "all";

          filterButtons.forEach((item) => {
            const isSelected = item === btn;
            item.classList.toggle("is-active", isSelected);
            item.setAttribute("aria-pressed", String(isSelected));
          });

          if (document.startViewTransition && !reducedMotionQuery.matches) {
            document.documentElement.classList.add("is-filtering");
            const transition = document.startViewTransition(() => applyFilter(selected));
            transition.finished.finally(() => {
              document.documentElement.classList.remove("is-filtering");
            });
          } else {
            applyFilter(selected);
          }

          const scrollContainer = document.querySelector(".page-scroll-box");
          if (scrollContainer) {
            scrollContainer.scrollTo({ top: 0, behavior: reducedMotionQuery.matches ? "auto" : "smooth" });
          }
        });
      });
    }

    if (modal && projectCards.length) {
      const modalImg = document.getElementById("modalProjectImg");
      const modalCat = document.getElementById("modalProjectCategory");
      const modalTitle = document.getElementById("modalProjectTitle");
      const modalDesc = document.getElementById("modalProjectDesc");
      const modalTags = document.getElementById("modalProjectTags");
      const modalClose = document.getElementById("modalCloseBtn");
      const modalPrev = document.getElementById("modalPrevBtn");
      const modalNext = document.getElementById("modalNextBtn");
      const modalCounter = document.getElementById("modalCounter");
      const modalQuoteLink = document.getElementById("modalQuoteLink");
      const modalLiveLink = document.getElementById("modalLiveLink");

      let currentIndex = 0;

      const getVisibleCards = () => projectCards.filter((card) => !card.classList.contains("is-hidden"));

      const renderProjectInModal = (card) => {
        const visibleCards = getVisibleCards();
        const pos = Math.max(0, visibleCards.indexOf(card));
        currentIndex = pos;

        const img = card.querySelector("img");
        const cat = card.querySelector(".project-category-pill");
        const title = card.querySelector(".project-title");
        const desc = card.getAttribute("data-detail") || card.querySelector(".project-summary")?.textContent || "";
        const tags = card.querySelectorAll(".tech-tag");
        const quoteType = card.getAttribute("data-quote-type") || "sitio-web";
        const projectTitle = title?.textContent?.trim() || "Proyecto";
        const liveUrl = (card.getAttribute("data-url") || card.querySelector(".project-visit-btn")?.href || "").trim();

        if (modalImg && img) {
          modalImg.src = img.currentSrc || img.src;
          modalImg.alt = img.alt || projectTitle;
          if (img.width) modalImg.width = img.width;
          if (img.height) modalImg.height = img.height;
        }
        if (modalCat && cat) modalCat.textContent = cat.textContent.trim();
        if (modalTitle) modalTitle.textContent = projectTitle;
        if (modalDesc) modalDesc.textContent = desc;

        if (modalTags) {
          const tagNodes = [...tags].map((t) => {
            const span = document.createElement("span");
            span.className = "tech-tag";
            span.textContent = t.textContent;
            return span;
          });
          modalTags.replaceChildren(...tagNodes);
        }

        if (modalCounter) {
          const currentLabel = String(pos + 1).padStart(2, "0");
          const totalLabel = String(visibleCards.length).padStart(2, "0");
          modalCounter.textContent = `${currentLabel} / ${totalLabel}`;
        }

        const hasMultiple = visibleCards.length > 1;
        if (modalPrev) modalPrev.disabled = !hasMultiple;
        if (modalNext) modalNext.disabled = !hasMultiple;

        if (modalQuoteLink) {
          const params = new URLSearchParams({
            proyecto: projectTitle,
            tipo: quoteType,
          });
          modalQuoteLink.href = `contacto.html?${params.toString()}`;
        }

        if (modalLiveLink) {
          if (liveUrl) {
            modalLiveLink.href = liveUrl;
            modalLiveLink.setAttribute("aria-label", `Visitar sitio web de ${projectTitle} (abre en nueva pestaña)`);
            modalLiveLink.hidden = false;
          } else {
            modalLiveLink.hidden = true;
          }
        }
      };

      const stepModal = (delta) => {
        const visibleCards = getVisibleCards();
        if (visibleCards.length <= 1) return;
        const nextIndex = (currentIndex + delta + visibleCards.length) % visibleCards.length;
        renderProjectInModal(visibleCards[nextIndex]);
      };

      projectCards.forEach((card) => {
        const trigger = card.querySelector(".project-card-trigger");
        if (!trigger) return;

        trigger.addEventListener("click", () => {
          renderProjectInModal(card);
          modal.removeAttribute("data-closing");
          if (!modal.open) {
            modal.showModal();
          }
        });
      });

      if (modalPrev) modalPrev.addEventListener("click", () => stepModal(-1));
      if (modalNext) modalNext.addEventListener("click", () => stepModal(1));
      if (modalClose) modalClose.addEventListener("click", () => closeTopLayer(modal));

      modal.addEventListener("keydown", (event) => {
        if (!modal.open) return;
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          stepModal(-1);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          stepModal(1);
        }
      });

      modal.addEventListener("close", () => {
        modal.removeAttribute("data-closing");
      });
    }
  }

  /* ------------------------------------------------------------------------
     6. VALIDACIÓN PROGRESIVA (:user-invalid + ARIA) Y ENVÍO DE CONTACTO
     ------------------------------------------------------------------------ */
  function copyTextToClipboard(text) {
    if (navigator.clipboard?.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      const temp = document.createElement("textarea");
      temp.value = text;
      temp.style.position = "fixed";
      temp.style.opacity = "0";
      document.body.appendChild(temp);
      temp.select();
      try {
        document.execCommand("copy");
        resolve();
      } catch (err) {
        reject(err);
      } finally {
        document.body.removeChild(temp);
      }
    });
  }

  function initAccessibleValidation(form) {
    const supportsUserInvalid = CSS.supports("selector(:user-invalid)");
    const dirtyState = new WeakMap();
    const flagged = new WeakSet();
    const announced = new WeakSet();
    let announceTimer;
    let announcedField;

    const announcer = document.createElement("div");
    announcer.setAttribute("aria-live", "polite");
    announcer.classList.add("visually-hidden");
    document.body.append(announcer);

    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const spokenText = (node) => {
      const copy = node.cloneNode(true);
      copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
      copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
        n.replaceWith(`${n.getAttribute("aria-label")}: `);
      });
      return copy.textContent.replace(/\s+/g, " ").trim();
    };

    const announceError = (el) => {
      const error = document.getElementById(el.dataset.error);
      if (!error) return;
      const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
      window.clearTimeout(announceTimer);
      announcer.textContent = "";
      announcedField = el;
      announceTimer = window.setTimeout(() => {
        announcer.textContent = label + spokenText(error);
      }, 450);
    };

    const isFieldVisuallyInvalid = (el) => {
      if (supportsUserInvalid) {
        return el.matches(":user-invalid");
      }
      return el.classList.contains("user-invalid-fallback");
    };

    const syncAria = (el, announce = false) => {
      if (!el?.matches?.("input, select, textarea")) return;
      if (el.type === "hidden" || el.name === "_gotcha") return;

      const invalid = isFieldVisuallyInvalid(el);
      if (invalid) {
        if (announce && !announced.has(el)) {
          announceError(el);
          announced.add(el);
        }
        el.setAttribute("aria-invalid", "true");
        linkError(el, true);
        flagged.add(el);
      } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
        el.setAttribute("aria-invalid", "false");
        linkError(el, false);
        flagged.delete(el);
        announced.delete(el);
        if (announcedField === el) {
          window.clearTimeout(announceTimer);
          announcer.textContent = "";
        }
      }
    };

    const updateFallbackClasses = (el) => {
      if (supportsUserInvalid || !el.checkValidity) return;
      const isValid = el.validity.valid;
      el.classList.toggle("user-invalid-fallback", !isValid);
      el.classList.toggle("user-valid-fallback", isValid);
    };

    form.querySelectorAll("input, select, textarea").forEach((el) => syncAria(el));

    form.addEventListener("blur", (event) => {
      const el = event.target;
      if (!el?.matches?.("input, select, textarea") || el.type === "hidden") return;
      if (!supportsUserInvalid) {
        const state = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
        state.hasBlurred = true;
        dirtyState.set(el, state);
        if (state.hasInteracted) updateFallbackClasses(el);
      }
      syncAria(el, true);
    }, true);

    form.addEventListener("input", (event) => {
      const el = event.target;
      if (!el?.matches?.("input, select, textarea") || el.type === "hidden") return;
      if (!supportsUserInvalid) {
        const state = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
        state.hasInteracted = true;
        dirtyState.set(el, state);
        if (state.hasBlurred) updateFallbackClasses(el);
      }
      if (el.hasAttribute("aria-invalid")) syncAria(el);
    });

    form.addEventListener("change", (event) => {
      const el = event.target;
      if (!el?.matches?.("select")) return;
      syncAria(el, true);
    }, true);

    form.addEventListener("reset", () => {
      window.setTimeout(() => {
        [...form.elements].forEach((el) => {
          dirtyState.delete(el);
          el.classList.remove("user-invalid-fallback", "user-valid-fallback");
          syncAria(el);
        });
      });
    });

    return {
      revealInvalidFields() {
        const controls = [...form.querySelectorAll("input, select, textarea")].filter(
          (el) => el.type !== "hidden" && el.name !== "_gotcha",
        );
        let firstInvalid = null;

        controls.forEach((el) => {
          const valid = el.checkValidity();
          if (!supportsUserInvalid) {
            dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
            updateFallbackClasses(el);
          }
          if (!valid) {
            el.setAttribute("aria-invalid", "true");
            linkError(el, true);
            flagged.add(el);
            announced.add(el);
            if (!firstInvalid) firstInvalid = el;
          } else {
            syncAria(el);
          }
        });

        return firstInvalid;
      },
    };
  }

  function initContactActions() {
    const copyButtons = document.querySelectorAll("[data-copy]");
    copyButtons.forEach((btn) => {
      btn.addEventListener("click", async () => {
        const text = btn.getAttribute("data-copy");
        if (!text) return;

        const originalLabel = btn.textContent;
        try {
          await copyTextToClipboard(text);
          btn.textContent = "Copiado ✓";
        } catch {
          btn.textContent = "No disponible";
        }

        window.setTimeout(() => {
          btn.textContent = originalLabel;
        }, 1800);
      });
    });

    const form = document.getElementById("portfolioContactForm");
    const feedback = document.getElementById("formFeedback");
    if (!form || !feedback) return;

    const typeSelect = document.getElementById("contactType");
    const referenceInput = document.getElementById("contactReference");
    const contextBanner = document.getElementById("contactContextBanner");
    const contextText = document.getElementById("contactContextText");
    const clearContextBtn = document.getElementById("clearContextBtn");
    const submitBtn = document.getElementById("contactSubmitBtn");
    const fallbackActions = document.getElementById("formFallbackActions");
    const mailtoActionBtn = document.getElementById("mailtoActionBtn");
    const whatsappActionBtn = document.getElementById("whatsappActionBtn");
    const copyPayloadBtn = document.getElementById("copyPayloadBtn");

    const params = new URLSearchParams(window.location.search);
    const paramTipo = params.get("tipo");
    const paramProyecto = params.get("proyecto");
    const paramServicio = params.get("servicio");
    const contextLabel = paramProyecto
      ? `Proyecto similar a: ${paramProyecto}`
      : paramServicio
        ? `Servicio: ${paramServicio}`
        : "";

    if (paramTipo && typeSelect?.querySelector(`option[value="${CSS.escape(paramTipo)}"]`)) {
      typeSelect.value = paramTipo;
    }

    if (contextLabel && contextBanner && contextText && referenceInput) {
      referenceInput.value = contextLabel;
      contextText.textContent = `Consulta vinculada · ${contextLabel}`;
      contextBanner.hidden = false;
    }

    if (clearContextBtn && contextBanner && referenceInput) {
      clearContextBtn.addEventListener("click", () => {
        referenceInput.value = "";
        contextBanner.hidden = true;
      });
    }

    const endpoint = (form.dataset.endpoint || CONTACT_CONFIG.endpoint || "").trim();
    if (submitBtn) {
      submitBtn.textContent = endpoint ? "Enviar consulta →" : "Preparar envío →";
    }

    const validation = initAccessibleValidation(form);
    let lastFormattedPayload = "";

    if (copyPayloadBtn) {
      copyPayloadBtn.addEventListener("click", async () => {
        if (!lastFormattedPayload) return;
        const original = copyPayloadBtn.textContent;
        try {
          await copyTextToClipboard(lastFormattedPayload);
          copyPayloadBtn.textContent = "¡Consulta copiada! ✓";
        } catch {
          copyPayloadBtn.textContent = "Error al copiar";
        }
        window.setTimeout(() => {
          copyPayloadBtn.textContent = original;
        }, 2000);
      });
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const honeypot = form.querySelector('input[name="_gotcha"]')?.value;
      if (honeypot) return;

      const firstInvalid = validation.revealInvalidFields();
      if (firstInvalid) {
        feedback.classList.add("is-error");
        feedback.textContent = "Revisá los campos marcados antes de continuar.";
        firstInvalid.focus();
        return;
      }

      const name = form.querySelector("#contactName").value.trim();
      const email = form.querySelector("#contactEmail").value.trim();
      const typeLabel = typeSelect?.selectedOptions?.[0]?.textContent?.trim() || "Proyecto web";
      const reference = referenceInput?.value?.trim() || "";
      const message = form.querySelector("#contactMessage").value.trim();

      const subject = reference
        ? `Consulta web (${reference}) — ${name}`
        : `Consulta web (${typeLabel}) — ${name}`;

      lastFormattedPayload = [
        `Nombre / Estudio: ${name}`,
        `Correo: ${email}`,
        `Tipo de proyecto: ${typeLabel}`,
        reference ? `Referencia: ${reference}` : null,
        "",
        "Detalles del proyecto:",
        message,
      ].filter((line) => line !== null).join("\n");

      const mailtoUrl = `mailto:${CONTACT_CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lastFormattedPayload)}`;

      if (mailtoActionBtn) {
        mailtoActionBtn.href = mailtoUrl;
      }

      if (whatsappActionBtn && CONTACT_CONFIG.whatsapp) {
        const cleanWa = CONTACT_CONFIG.whatsapp.replace(/\D+/g, "");
        whatsappActionBtn.href = `https://wa.me/${cleanWa}?text=${encodeURIComponent(lastFormattedPayload)}`;
        whatsappActionBtn.hidden = false;
      }

      if (endpoint) {
        if (submitBtn) submitBtn.disabled = true;
        feedback.classList.remove("is-error");
        feedback.textContent = "Enviando tu consulta...";

        try {
          const response = await fetch(endpoint, {
            method: "POST",
            body: new FormData(form),
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(10000),
          });

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }

          feedback.classList.remove("is-error");
          feedback.textContent = `¡Gracias, ${name}! Tu consulta fue enviada. Te responderé en menos de 24h.`;
          if (fallbackActions) fallbackActions.hidden = true;
          form.reset();
          if (contextBanner) contextBanner.hidden = true;
        } catch {
          feedback.classList.add("is-error");
          feedback.textContent = "No pudimos enviar directo. Usá las opciones inmediatas abajo:";
          if (fallbackActions) fallbackActions.hidden = false;
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
        return;
      }

      feedback.classList.remove("is-error");
      feedback.textContent = `¡Listo, ${name}! Elegí cómo enviar tu consulta armada:`;
      if (fallbackActions) fallbackActions.hidden = false;
    });
  }

  /* ------------------------------------------------------------------------
     7. SPOTLIGHT EN TARJETAS Y MÁSCARAS DINÁMICAS DE SCROLL INTERNO
     ------------------------------------------------------------------------ */
  function initSpotlightAndScrollHints() {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const selector = ".glass-card, .project-card, .portrait-card, .metric-chip";
      document.addEventListener("pointermove", (event) => {
        const card = event.target.closest?.(selector);
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
        card.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
      }, { passive: true });
    }

    const scrollBoxes = document.querySelectorAll(".page-scroll-box");
    if (!scrollBoxes.length) return;

    const updateScrollState = (box) => {
      const canScrollUp = box.scrollTop > 8;
      const canScrollDown = box.scrollTop + box.clientHeight < box.scrollHeight - 8;
      box.setAttribute("data-can-scroll-up", String(canScrollUp));
      box.setAttribute("data-can-scroll-down", String(canScrollDown));
    };

    const resizeObserver = "ResizeObserver" in window
      ? new ResizeObserver((entries) => {
          entries.forEach((entry) => updateScrollState(entry.target));
        })
      : null;

    scrollBoxes.forEach((box) => {
      updateScrollState(box);
      box.addEventListener("scroll", () => updateScrollState(box), { passive: true });
      resizeObserver?.observe(box);
    });
  }

  /* ------------------------------------------------------------------------
     8. RESALTO AUTOMÁTICO DE NAVEGACIÓN ACTIVA Y FALLBACK DE IMÁGENES
     ------------------------------------------------------------------------ */
  function initActiveNavAndImages() {
    const currentFile = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav-link, .mobile-nav-link, .footer-links a").forEach((link) => {
      const href = link.getAttribute("href");
      if (href === currentFile) {
        link.classList.add("is-active");
        link.setAttribute("aria-current", "page");
      }
    });

    document.querySelectorAll("img").forEach((img) => {
      img.addEventListener("error", () => {
        img.style.opacity = "0.18";
      }, { once: true });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initPreloader();
    initActiveNavAndImages();
    initDialogTopLayerFallbacks();
    initMobileMenu();
    initProjectsShowcase();
    initContactActions();
    initSpotlightAndScrollHints();
  });
})();
