/**
 * Thin API client for the employee-management backend.
 * Stores the JWT in localStorage (per requirement) while the server also keeps
 * the same token in an HttpOnly cookie for direct page-access protection.
 */
(function () {
  "use strict";

  const API_ROOT = "/api";
  const TOKEN_KEY = "ems_token";
  const USER_KEY = "ems_user";

  class ApiError extends Error {
    constructor(message, status, data) {
      super(message);
      this.name = "ApiError";
      this.status = status;
      this.data = data;
    }
  }

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch (_error) {
      return null;
    }
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_error) {
      return null;
    }
  }

  function saveSession(token, user) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user || {}));
    } catch (_error) {
      /* Storage can be unavailable in hardened browsers; the cookie still works. */
    }
  }

  function clearSession() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch (_error) {
      /* no-op */
    }
  }

  function redirectToLogin(expired) {
    const next = window.location.pathname + window.location.search;
    const params = new URLSearchParams();
    if (expired) params.set("expired", "1");
    if (next && next !== "/login") params.set("next", next);
    window.location.replace(`/login?${params.toString()}`);
  }

  async function parseResponse(response) {
    if (response.status === 204) return null;
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      try {
        return await response.json();
      } catch (_error) {
        return null;
      }
    }
    const text = await response.text();
    return text || null;
  }

  function errorMessage(data, fallback) {
    if (data && typeof data === "object") {
      if (typeof data.detail === "string") return data.detail;
      if (Array.isArray(data.detail) && data.detail.length) {
        return data.detail[0].msg || fallback;
      }
    }
    return fallback;
  }

  async function request(path, options = {}) {
    const {
      method = "GET",
      body,
      redirectOn401 = true,
      anonymous = false,
    } = options;

    const headers = { Accept: "application/json" };
    const token = getToken();
    if (token && !anonymous) {
      headers.Authorization = `Bearer ${token}`;
    }

    const fetchOptions = {
      method,
      headers,
      credentials: "same-origin",
    };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      fetchOptions.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(API_ROOT + path, fetchOptions);
    } catch (_error) {
      throw new ApiError("网络连接失败，请检查服务是否已启动", 0, null);
    }

    const data = await parseResponse(response);
    if (!response.ok) {
      if (response.status === 401 && redirectOn401) {
        clearSession();
        redirectToLogin(true);
      }
      throw new ApiError(
        errorMessage(data, `请求失败（${response.status}）`),
        response.status,
        data
      );
    }
    return data;
  }

  async function login(username, password) {
    const data = await request("/auth/login", {
      method: "POST",
      body: { username, password },
      redirectOn401: false,
      anonymous: true,
    });
    saveSession(data.access_token, data.user);
    return data;
  }

  async function logout() {
    try {
      await request("/auth/logout", {
        method: "POST",
        redirectOn401: false,
        anonymous: true,
      });
    } finally {
      clearSession();
    }
  }

  async function getEmployees(params = {}) {
    const query = new URLSearchParams();
    if (params.search) query.set("search", params.search);
    if (params.department) query.set("department", params.department);
    query.set("page", String(params.page || 1));
    query.set("page_size", String(params.page_size || 10));
    return request(`/employees?${query.toString()}`);
  }

  async function getEmployee(id) {
    return request(`/employees/${encodeURIComponent(id)}`);
  }

  async function createEmployee(payload) {
    return request("/employees", { method: "POST", body: payload });
  }

  async function updateEmployee(id, payload) {
    return request(`/employees/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: payload,
    });
  }

  async function deleteEmployee(id) {
    return request(`/employees/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  async function getDepartments() {
    return request("/employees/departments");
  }

  async function getDepartmentStats() {
    return request("/stats/departments");
  }

  window.Api = {
    ApiError,
    getToken,
    getUser,
    saveSession,
    clearSession,
    request,
    login,
    logout,
    getEmployees,
    getEmployee,
    createEmployee,
    updateEmployee,
    deleteEmployee,
    getDepartments,
    getDepartmentStats,
  };
})();
