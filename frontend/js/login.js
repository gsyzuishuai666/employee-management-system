(function () {
  "use strict";

  const form = document.getElementById("login-form");
  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const submitButton = document.getElementById("login-submit");
  const alertBox = document.getElementById("login-alert");
  const passwordToggle = document.getElementById("password-toggle");
  const fillDemoButton = document.getElementById("fill-demo");

  let isSubmitting = false;

  function clearFieldError(name) {
    const input = form.elements[name];
    const error = form.querySelector(`[data-error-for="${name}"]`);
    if (input) {
      input.classList.remove("is-invalid");
      input.removeAttribute("aria-invalid");
    }
    if (error) error.textContent = "";
  }

  function setFieldError(name, message) {
    const input = form.elements[name];
    const error = form.querySelector(`[data-error-for="${name}"]`);
    if (input) {
      input.classList.add("is-invalid");
      input.setAttribute("aria-invalid", "true");
    }
    if (error) error.textContent = message;
  }

  function validate() {
    let valid = true;
    clearFieldError("username");
    clearFieldError("password");
    if (!usernameInput.value.trim()) {
      setFieldError("username", "请输入管理员账号");
      valid = false;
    }
    if (!passwordInput.value) {
      setFieldError("password", "请输入登录密码");
      valid = false;
    }
    if (!valid) {
      const firstInvalid = form.querySelector(".is-invalid");
      if (firstInvalid) firstInvalid.focus();
    }
    return valid;
  }

  function getNextPath() {
    const raw = new URLSearchParams(window.location.search).get("next");
    const allowed = ["/employees", "/statistics"];
    return allowed.includes(raw) ? raw : "/employees";
  }

  function showPageMessage() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("expired") === "1") {
      Utils.setAlert(alertBox, "登录状态已过期，请重新登录。", "warning");
      usernameInput.focus();
    } else if (params.get("logged_out") === "1") {
      // Direct visits to /logout only clear the cookie; also drop any locally stored token.
      Api.clearSession();
      Utils.toast("已安全退出登录", "success");
      usernameInput.focus();
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmitting || !validate()) return;

    isSubmitting = true;
    Utils.setAlert(alertBox, "");
    Utils.setButtonLoading(submitButton, true, "正在登录…");

    try {
      await Api.login(usernameInput.value.trim(), passwordInput.value);
      window.location.replace(getNextPath());
    } catch (error) {
      Utils.setAlert(
        alertBox,
        error.status === 401 ? "账号或密码错误，请重新输入。" : error.message,
        "error"
      );
      alertBox.classList.add("is-shaking");
      window.setTimeout(() => alertBox.classList.remove("is-shaking"), 420);
      passwordInput.focus();
      passwordInput.select();
    } finally {
      isSubmitting = false;
      Utils.setButtonLoading(submitButton, false);
    }
  });

  [usernameInput, passwordInput].forEach((input) => {
    input.addEventListener("input", () => {
      clearFieldError(input.name);
      if (!alertBox.hidden) Utils.setAlert(alertBox, "");
    });
  });

  passwordToggle.addEventListener("click", () => {
    const showPassword = passwordInput.type === "password";
    passwordInput.type = showPassword ? "text" : "password";
    passwordToggle.classList.toggle("is-visible", showPassword);
    passwordToggle.setAttribute("aria-pressed", String(showPassword));
    passwordToggle.setAttribute("aria-label", showPassword ? "隐藏密码" : "显示密码");
    passwordInput.focus({ preventScroll: true });
  });

  fillDemoButton.addEventListener("click", () => {
    usernameInput.value = "admin";
    passwordInput.value = "admin123";
    clearFieldError("username");
    clearFieldError("password");
    Utils.setAlert(alertBox, "");
    fillDemoButton.textContent = "已填入";
    window.setTimeout(() => {
      fillDemoButton.textContent = "一键填入";
    }, 1500);
    submitButton.focus();
  });

  showPageMessage();
})();
