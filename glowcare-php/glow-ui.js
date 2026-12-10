(function initGlowUI() {
  const csrfMeta = document.querySelector('meta[name="csrf-token"]');
  const csrfToken = csrfMeta ? csrfMeta.getAttribute("content") || "" : "";
  function ensureToastContainer() {
    let el = document.getElementById("glow-toast-region");
    if (!el) {
      el = document.createElement("div");
      el.id = "glow-toast-region";
      el.className = "toast-region";
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    return el;
  }
  window.glowToast = function(message, type = "success") {
    const region = ensureToastContainer();
    const toast = document.createElement("div");
    toast.className = `glow-toast glow-toast-${type}`;
    toast.textContent = message;
    region.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("is-visible"));
    setTimeout(() => {
      toast.classList.remove("is-visible");
      setTimeout(() => toast.remove(), 320);
    }, 3400);
  };
  document.addEventListener("submit", (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    const msg = form.dataset.confirm;
    if (!msg || form.dataset.confirmed === "1") return;
    e.preventDefault();
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.innerHTML = `
      <div class="modal-card">
        <div class="page-kicker" style="margin-bottom:8px;">Confirm Action</div>
        <h3 style="font-size:24px; margin-bottom:10px;">Please Confirm</h3>
        <p style="font-size:14px; color:var(--text-secondary); margin-bottom:22px; line-height:1.6;"></p>
        <div style="display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="btn btn-outline btn-sm" data-modal-cancel>Cancel</button>
          <button type="button" class="btn btn-primary btn-sm" data-modal-confirm>Confirm</button>
        </div>
      </div>
    `;
    backdrop.querySelector("p").textContent = msg;
    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector("[data-modal-cancel]").addEventListener("click", close);
    backdrop.addEventListener("click", (ev) => {
      if (ev.target === backdrop) close();
    });
    backdrop.querySelector("[data-modal-confirm]").addEventListener("click", () => {
      form.dataset.confirmed = "1";
      close();
      form.submit();
    });
  });
  const heroTrack = document.getElementById("heroSliderTrack");
  if (heroTrack) {
    const slides = heroTrack.querySelectorAll(".glow-hero-slide");
    const prevBtn = document.getElementById("heroPrevBtn");
    const nextBtn = document.getElementById("heroNextBtn");
    let idx = 0;
    let paused = false;
    const go = (nextIdx) => {
      idx = (nextIdx + slides.length) % slides.length;
      heroTrack.style.transform = `translateX(-${idx * 100 / slides.length}%)`;
      document.querySelectorAll("[data-hero-dot]").forEach((dot, dIdx) => {
        dot.classList.toggle("is-active", dIdx === idx);
      });
    };
    if (prevBtn) prevBtn.addEventListener("click", () => go(idx - 1));
    if (nextBtn) nextBtn.addEventListener("click", () => go(idx + 1));
    document.querySelectorAll("[data-hero-dot]").forEach((dot, dIdx) => {
      dot.addEventListener("click", () => go(dIdx));
    });
    const sliderWrap = heroTrack.closest(".glow-hero-slider");
    if (sliderWrap) {
      sliderWrap.addEventListener("mouseenter", () => {
        paused = true;
      });
      sliderWrap.addEventListener("mouseleave", () => {
        paused = false;
      });
    }
    setInterval(() => {
      if (!paused && slides.length > 1) go(idx + 1);
    }, 5800);
  }
  const marqueeViewport = document.getElementById("reviews-marquee");
  const marqueeTrack = document.getElementById("reviews-marquee-track");
  const marqueeToggle = document.getElementById("marquee-pause-btn");
  if (marqueeViewport && marqueeTrack) {
    const cards = Array.from(marqueeTrack.children);
    const shouldAnimate = cards.length >= 3 && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (shouldAnimate) {
      const cloneGroup = document.createElement("div");
      cloneGroup.className = "marquee-group";
      cloneGroup.setAttribute("aria-hidden", "true");
      cards.forEach((card) => cloneGroup.appendChild(card.cloneNode(true)));
      marqueeTrack.appendChild(cloneGroup);
      let paused = false;
      let userPaused = false;
      let offset = 0;
      let dragging = false;
      let dragStartX = 0;
      let dragStartOffset = 0;
      let lastTime = performance.now();
      const updatePauseUI = () => {
        if (marqueeToggle) {
          marqueeToggle.textContent = userPaused ? "Resume stream" : "Pause stream";
          marqueeToggle.setAttribute("aria-pressed", userPaused ? "true" : "false");
        }
      };
      if (marqueeToggle) {
        marqueeToggle.addEventListener("click", () => {
          userPaused = !userPaused;
          updatePauseUI();
        });
      }
      marqueeViewport.addEventListener("mouseenter", () => {
        paused = true;
      });
      marqueeViewport.addEventListener("mouseleave", () => {
        paused = false;
      });
      marqueeViewport.addEventListener("focusin", () => {
        paused = true;
      });
      marqueeViewport.addEventListener("focusout", () => {
        paused = false;
      });
      marqueeViewport.addEventListener("pointerdown", (e) => {
        if (e.target.closest("button, a, input, select, textarea")) return;
        dragging = true;
        dragStartX = e.clientX;
        dragStartOffset = offset;
        marqueeViewport.classList.add("is-dragging");
      });
      window.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const primaryWidth = marqueeTrack.firstElementChild ? marqueeTrack.firstElementChild.scrollWidth : 1200;
        offset = dragStartOffset + (e.clientX - dragStartX);
        while (offset > 0) offset -= primaryWidth;
        while (offset < -primaryWidth) offset += primaryWidth;
        marqueeTrack.style.transform = `translate3d(${offset}px, 0, 0)`;
      });
      window.addEventListener("pointerup", () => {
        if (!dragging) return;
        dragging = false;
        marqueeViewport.classList.remove("is-dragging");
      });
      const tick = (now) => {
        const dt = Math.min(0.05, (now - lastTime) / 1e3);
        lastTime = now;
        const firstGroup = marqueeTrack.firstElementChild;
        const loopWidth = firstGroup ? firstGroup.scrollWidth : 0;
        if (!paused && !userPaused && !dragging && loopWidth > 0) {
          offset -= 36 * dt;
          if (Math.abs(offset) >= loopWidth) {
            offset += loopWidth;
          }
          marqueeTrack.style.transform = `translate3d(${offset}px, 0, 0)`;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }
  const reviewForm = document.getElementById("home-review-form");
  if (reviewForm) {
    const ratingInput = reviewForm.querySelector('input[name="rating"]');
    const starBtns = reviewForm.querySelectorAll("[data-star-value]");
    const textarea = reviewForm.querySelector('textarea[name="feedback_text"]');
    const charCounter = document.getElementById("review-char-count");
    const feedbackMsg = document.getElementById("review-form-msg");
    const submitBtn = reviewForm.querySelector('button[type="submit"]');
    const paintStars = (val) => {
      starBtns.forEach((btn) => {
        const v = Number(btn.getAttribute("data-star-value"));
        btn.classList.toggle("is-active", v <= val);
      });
    };
    if (ratingInput) {
      paintStars(Number(ratingInput.value || 5));
      starBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = Number(btn.getAttribute("data-star-value"));
          ratingInput.value = String(val);
          paintStars(val);
        });
      });
    }
    if (textarea && charCounter) {
      const updateLen = () => {
        charCounter.textContent = `${textarea.value.length} / 500`;
      };
      textarea.addEventListener("input", updateLen);
      updateLen();
    }
    reviewForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (feedbackMsg) {
        feedbackMsg.hidden = true;
        feedbackMsg.textContent = "";
      }
      const fd = new FormData(reviewForm);
      const text = String(fd.get("feedback_text") || "").trim();
      const rating = Number(fd.get("rating") || 0);
      const targetItem = String(fd.get("target_item") || "service:1");
      if (text.length < 8) {
        if (feedbackMsg) {
          feedbackMsg.className = "alert alert-error";
          feedbackMsg.textContent = "Please share at least 8 characters describing your visit or product experience.";
          feedbackMsg.hidden = false;
        }
        return;
      }
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Publishing...";
      }
      try {
        const res = await fetch("api_feedback.php", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken
          },
          body: JSON.stringify({
            target_item: targetItem,
            rating,
            feedback_text: text
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Could not submit your reflection.");
        }
        if (feedbackMsg) {
          feedbackMsg.className = "alert alert-success";
          feedbackMsg.textContent = data.message || "Thank you \u2014 your review is now live.";
          feedbackMsg.hidden = false;
        }
        reviewForm.reset();
        if (ratingInput) ratingInput.value = "5";
        paintStars(5);
        if (charCounter) charCounter.textContent = "0 / 500";
        window.glowToast("Review published to Studio Reflections");
        if (data.stats) {
          const avgEl = document.getElementById("reviews-avg-score");
          const countEl = document.getElementById("reviews-total-count");
          if (avgEl) avgEl.textContent = Number(data.stats.average_rating).toFixed(1);
          if (countEl) countEl.textContent = String(data.stats.total_reviews);
        }
        if (data.review && marqueeTrack) {
          const buildCard = (r) => {
            const art = document.createElement("article");
            art.className = "marquee-card";
            const initials = (r.reviewer || "SM").slice(0, 2).toUpperCase();
            const stars = "\u2605".repeat(r.rating) + "\u2606".repeat(5 - r.rating);
            art.innerHTML = `
              <div class="marquee-card-top">
                <span class="star-rating">${stars}</span>
                <span class="review-source-note">${r.is_verified ? "Verified Client" : "Member Reflection"}</span>
              </div>
              <p class="feedback-quote"></p>
              <div class="feedback-author">
                <div class="avatar-circle"></div>
                <div class="feedback-meta">
                  <h4></h4>
                  <span></span>
                </div>
              </div>
            `;
            art.querySelector(".feedback-quote").textContent = `\u201C${r.text}\u201D`;
            art.querySelector(".avatar-circle").textContent = initials;
            art.querySelector("h4").textContent = r.reviewer;
            art.querySelector(".feedback-meta span").textContent = `${r.item_title} \xB7 ${r.review_date}`;
            return art;
          };
          const groups = marqueeTrack.querySelectorAll(".marquee-group");
          if (groups.length > 0) {
            groups.forEach((g) => g.prepend(buildCard(data.review)));
          } else {
            marqueeTrack.prepend(buildCard(data.review));
          }
        }
      } catch (err) {
        if (feedbackMsg) {
          feedbackMsg.className = "alert alert-error";
          feedbackMsg.textContent = err instanceof Error ? err.message : "Unable to submit review.";
          feedbackMsg.hidden = false;
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Publish Reflection";
        }
      }
    });
  }
  const cartDrawer = document.getElementById("glow-cart-drawer");
  const cartBackdrop = document.getElementById("glow-cart-backdrop");
  const cartItemsBox = document.getElementById("glow-cart-drawer-items");
  const cartTotalEl = document.getElementById("glow-cart-drawer-total");
  function updateHeaderBagCount(count) {
    document.querySelectorAll("[data-bag-count]").forEach((el) => {
      el.textContent = `Bag (${count})`;
    });
  }
  function renderDrawerCart(payload) {
    if (!cartItemsBox || !cartTotalEl) return;
    updateHeaderBagCount(payload.count || 0);
    cartTotalEl.textContent = `RM ${Number(payload.total || 0).toFixed(2)}`;
    if (!payload.items || payload.items.length === 0) {
      cartItemsBox.innerHTML = `
        <div style="text-align:center; padding: 48px 16px; color: var(--text-secondary);">
          <p style="margin-bottom:16px;">Your shopping bag is currently empty.</p>
          <a href="shop.php" class="btn btn-outline btn-sm">Explore Formulations</a>
        </div>
      `;
      return;
    }
    cartItemsBox.innerHTML = "";
    payload.items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "drawer-item";
      row.innerHTML = `
        <img src="img/${encodeURIComponent(item.image)}" alt="" class="drawer-item-img">
        <div class="drawer-item-body">
          <div class="drawer-item-title"></div>
          <div class="drawer-item-price tabular-nums">RM ${Number(item.price).toFixed(2)}</div>
          <div class="drawer-item-controls">
            <button type="button" class="btn btn-outline btn-sm" data-cart-act="decrement" data-pid="${item.id}" aria-label="Decrease">&minus;</button>
            <span class="tabular-nums" style="min-width:20px; text-align:center;">${item.qty}</span>
            <button type="button" class="btn btn-outline btn-sm" data-cart-act="increment" data-pid="${item.id}" aria-label="Increase">+</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-cart-act="remove" data-pid="${item.id}" style="margin-left:auto;">Remove</button>
          </div>
        </div>
      `;
      row.querySelector(".drawer-item-title").textContent = item.name;
      row.querySelector("img").alt = item.name;
      cartItemsBox.appendChild(row);
    });
  }
  async function mutateCart(action, productId) {
    try {
      const res = await fetch("api_cart.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify({ action, product_id: productId })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not update bag.");
      }
      renderDrawerCart(data);
      if (data.message) window.glowToast(data.message);
      return true;
    } catch (err) {
      window.glowToast(err instanceof Error ? err.message : "Bag update failed.", "error");
      return false;
    }
  }
  function openCartDrawer() {
    if (!cartDrawer || !cartBackdrop) return;
    cartDrawer.classList.add("is-open");
    cartBackdrop.classList.add("is-open");
    cartDrawer.setAttribute("aria-hidden", "false");
    fetch("api_cart.php").then((r) => r.json()).then((d) => {
      if (d.ok) renderDrawerCart(d);
    }).catch(() => {
    });
  }
  function closeCartDrawer() {
    if (!cartDrawer || !cartBackdrop) return;
    cartDrawer.classList.remove("is-open");
    cartBackdrop.classList.remove("is-open");
    cartDrawer.setAttribute("aria-hidden", "true");
  }
  document.querySelectorAll("[data-open-cart]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      if (cartDrawer) {
        e.preventDefault();
        openCartDrawer();
      }
    });
  });
  document.querySelectorAll("[data-close-cart]").forEach((btn) => {
    btn.addEventListener("click", closeCartDrawer);
  });
  if (cartBackdrop) {
    cartBackdrop.addEventListener("click", closeCartDrawer);
  }
  if (cartItemsBox) {
    cartItemsBox.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cart-act]");
      if (!btn) return;
      mutateCart(btn.getAttribute("data-cart-act"), Number(btn.getAttribute("data-pid")));
    });
  }
  document.querySelectorAll("form[data-ajax-cart]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pid = Number(form.querySelector('input[name="product_id"]').value);
      const ok = await mutateCart("add", pid);
      if (ok) openCartDrawer();
    });
  });
  document.querySelectorAll("[data-ba-slider]").forEach((wrap) => {
    const range = wrap.querySelector('input[type="range"]');
    const beforePane = wrap.querySelector("[data-ba-before]");
    const handle = wrap.querySelector("[data-ba-handle]");
    if (!range || !beforePane || !handle) return;
    const sync = () => {
      const pct = Number(range.value);
      beforePane.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
      handle.style.left = `${pct}%`;
    };
    range.addEventListener("input", sync);
    sync();
  });
  const filterRoot = document.querySelector("[data-catalog-filter]");
  if (filterRoot) {
    const searchInput = filterRoot.querySelector("[data-filter-search]");
    const catBtns = filterRoot.querySelectorAll("[data-filter-cat]");
    const items = document.querySelectorAll("[data-catalog-item]");
    const emptyNote = document.getElementById("catalog-empty-filter");
    let activeCat = "all";
    const applyFilter = () => {
      const q = (searchInput ? searchInput.value : "").trim().toLowerCase();
      let shown = 0;
      items.forEach((card) => {
        const cat = (card.getAttribute("data-category") || "").toLowerCase();
        const text = (card.getAttribute("data-search-text") || "").toLowerCase();
        const catMatch = activeCat === "all" || cat === activeCat.toLowerCase();
        const searchMatch = q === "" || text.includes(q);
        const visible = catMatch && searchMatch;
        card.style.display = visible ? "" : "none";
        if (visible) shown++;
      });
      if (emptyNote) emptyNote.hidden = shown > 0;
    };
    catBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCat = btn.getAttribute("data-filter-cat") || "all";
        catBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        applyFilter();
      });
    });
    if (searchInput) {
      searchInput.addEventListener("input", applyFilter);
    }
  }
  document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-toggle-password");
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      const show = input.getAttribute("type") === "password";
      input.setAttribute("type", show ? "text" : "password");
      btn.textContent = show ? "Hide" : "Show";
      btn.setAttribute("aria-pressed", show ? "true" : "false");
    });
  });
  const pwInput = document.getElementById("password");
  const checklist = document.getElementById("pw-checklist");
  if (pwInput && checklist) {
    const bar = document.getElementById("pw-strength-bar");
    const ruleLen = checklist.querySelector('[data-rule="len"]');
    const ruleUpper = checklist.querySelector('[data-rule="upper"]');
    const ruleLower = checklist.querySelector('[data-rule="lower"]');
    const ruleDigit = checklist.querySelector('[data-rule="digit"]');
    const evaluate = () => {
      const val = pwInput.value;
      const checks = {
        len: val.length >= 8,
        upper: /[A-Z]/.test(val),
        lower: /[a-z]/.test(val),
        digit: /[0-9]/.test(val)
      };
      if (ruleLen) ruleLen.classList.toggle("is-met", checks.len);
      if (ruleUpper) ruleUpper.classList.toggle("is-met", checks.upper);
      if (ruleLower) ruleLower.classList.toggle("is-met", checks.lower);
      if (ruleDigit) ruleDigit.classList.toggle("is-met", checks.digit);
      const score = Object.values(checks).filter(Boolean).length;
      if (bar) {
        bar.style.width = `${score * 25}%`;
        bar.setAttribute("data-score", String(score));
      }
    };
    pwInput.addEventListener("input", evaluate);
    evaluate();
  }
})();
