/** Shared UI helpers used by the two authenticated pages. */
(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
      return entities[character];
    });
  }

  function debounce(fn, wait) {
    let timer = null;
    return function debounced(...args) {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fn.apply(this, args), wait);
    };
  }

  function getInitial(name) {
    const trimmed = String(name || "").trim();
    return trimmed ? trimmed.slice(0, 1).toUpperCase() : "?";
  }

  function formatPhone(value) {
    const digits = String(value || "").replace(/\D/g, "");
    if (digits.length === 11) {
      return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`;
    }
    return value || "—";
  }

  function formatDate(value) {
    if (!value) return "—";
    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return String(value);
    return `${match[1]}-${match[2]}-${match[3]}`;
  }

  function formatTenure(months) {
    if (months === null || months === undefined || Number.isNaN(Number(months))) {
      return "—";
    }
    const totalMonths = Math.max(0, Math.round(Number(months)));
    if (totalMonths < 1) return "不足 1 个月";
    if (totalMonths < 12) return `${totalMonths} 个月`;
    const years = Math.floor(totalMonths / 12);
    const remainder = totalMonths % 12;
    return remainder ? `${years} 年 ${remainder} 个月` : `${years} 年`;
  }

  function todayISO() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
  }

  function setButtonLoading(button, loading, label) {
    if (!button) return;
    if (loading) {
      if (!button.dataset.originalHtml) {
        button.dataset.originalHtml = button.innerHTML;
      }
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      button.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${escapeHtml(
        label || "处理中…"
      )}</span>`;
    } else {
      button.disabled = false;
      button.removeAttribute("aria-busy");
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
        delete button.dataset.originalHtml;
      }
    }
  }

  function setAlert(element, message, type) {
    if (!element) return;
    if (!message) {
      element.hidden = true;
      element.textContent = "";
      element.className = "form-alert";
      return;
    }
    element.hidden = false;
    element.textContent = message;
    element.className = `form-alert form-alert--${type || "error"}`;
  }

  function toast(message, type = "success", title = "") {
    const root = document.getElementById("toast-root");
    if (!root) return;

    const item = document.createElement("div");
    item.className = `toast toast--${type}`;
    item.setAttribute("role", type === "error" ? "alert" : "status");

    const icons = {
      success:
        '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      error:
        '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 8v5m0 3.5v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
      info:
        '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 11v5m0-8.5v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    };

    item.innerHTML = `
      <span class="toast__icon">${icons[type] || icons.info}</span>
      <span class="toast__copy">
        ${title ? `<strong>${escapeHtml(title)}</strong>` : ""}
        <span>${escapeHtml(message)}</span>
      </span>
      <button class="toast__close" type="button" aria-label="关闭提示">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      </button>
    `;

    const remove = () => {
      if (!item.isConnected) return;
      item.classList.add("is-leaving");
      window.setTimeout(() => item.remove(), prefersReducedMotion ? 0 : 180);
    };

    item.querySelector(".toast__close").addEventListener("click", remove);
    root.appendChild(item);
    window.setTimeout(remove, 3600);
  }

  function setupSidebar() {
    const body = document.body;
    const toggle = document.querySelector("[data-sidebar-toggle]");
    const backdrop = document.querySelector("[data-sidebar-backdrop]");
    if (!toggle) return;

    const close = () => body.classList.remove("sidebar-open");
    toggle.addEventListener("click", () => {
      const isOpen = body.classList.toggle("sidebar-open");
      toggle.setAttribute("aria-expanded", String(isOpen));
    });
    if (backdrop) backdrop.addEventListener("click", close);
    window.addEventListener("resize", () => {
      if (window.innerWidth > 980) close();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") close();
    });
  }

  function setupGlobalUI() {
    const now = new Date();
    document.querySelectorAll("[data-current-date]").forEach((element) => {
      element.textContent = new Intl.DateTimeFormat("zh-CN", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "short",
      }).format(now);
    });
    document.querySelectorAll("[data-current-year]").forEach((element) => {
      element.textContent = String(now.getFullYear());
    });

    const user = Api.getUser();
    document.querySelectorAll("[data-username]").forEach((element) => {
      element.textContent = (user && user.username) || "管理员";
    });

    document.querySelectorAll("[data-logout]").forEach((button) => {
      button.addEventListener("click", async () => {
        try {
          await Api.logout();
        } catch (_error) {
          /* The redirect below still hits /logout, which removes the HttpOnly cookie. */
        }
        window.location.assign("/logout");
      });
    });

    setupSidebar();

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const dialog = document.querySelector(
        ".modal-layer:not([hidden]) [role='dialog'], .modal-layer:not([hidden]) [role='alertdialog']"
      );
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  window.Utils = {
    escapeHtml,
    debounce,
    getInitial,
    formatPhone,
    formatDate,
    formatTenure,
    todayISO,
    setButtonLoading,
    setAlert,
    toast,
    prefersReducedMotion,
  };

  document.addEventListener("DOMContentLoaded", setupGlobalUI);
})();
