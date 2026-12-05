(function () {
  "use strict";

  const PAGE_SIZE = 10;
  const COMMON_DEPARTMENTS = [
    "技术部",
    "产品部",
    "市场部",
    "人事部",
    "财务部",
    "行政部",
  ];
  const FIELD_NAMES = [
    "employee_no",
    "name",
    "department",
    "position",
    "phone",
    "hire_date",
    "status",
  ];

  const state = {
    page: 1,
    search: "",
    department: "",
    items: [],
    total: 0,
    totalPages: 0,
    departments: [],
    hasLoaded: false,
    loading: false,
    requestId: 0,
  };

  let elements = {};
  let isSaving = false;
  let isDeleting = false;
  let editingEmployee = null;
  let pendingDelete = null;
  let activeModalTrigger = null;
  let activeDeleteTrigger = null;

  const ICONS = {
    edit: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m14.8 5.2 4 4M5 19l1-4.2L16.6 4.2a1.4 1.4 0 0 1 2 0l1.2 1.2a1.4 1.4 0 0 1 0 2L9.2 18 5 19Z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 7h15M9 7V4.8h6V7M6.5 7l.8 12.2h9.4L17.5 7M10 11v4.2M14 11v4.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chevronLeft:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m14 6-6 6 6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chevronRight:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m10 6 6 6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    empty:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 9.5 7 4.5h10l2.5 5M4.5 9.5v8.2a1.8 1.8 0 0 0 1.8 1.8h11.4a1.8 1.8 0 0 0 1.8-1.8V9.5M4.5 9.5h4l1 2h5l1-2h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    error:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.6"/><path d="M12 8v5m0 3.3v.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  };

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    elements = {
      addButton: document.getElementById("add-employee-btn"),
      searchInput: document.getElementById("employee-search"),
      departmentFilter: document.getElementById("department-filter"),
      resetFilters: document.getElementById("reset-filters"),
      listCard: document.getElementById("employee-list-card"),
      tbody: document.getElementById("employee-tbody"),
      listMeta: document.getElementById("list-meta"),
      pagination: document.getElementById("pagination"),
      form: document.getElementById("employee-form"),
      employeeModal: document.getElementById("employee-modal"),
      modalTitle: document.getElementById("employee-modal-title"),
      modalSubtitle: document.getElementById("employee-modal-subtitle"),
      formAlert: document.getElementById("employee-form-alert"),
      saveButton: document.getElementById("save-employee-btn"),
      deleteModal: document.getElementById("delete-modal"),
      deleteName: document.getElementById("delete-target-name"),
      deleteNo: document.getElementById("delete-target-no"),
      deleteError: document.getElementById("delete-error"),
      confirmDelete: document.getElementById("confirm-delete-btn"),
      cancelDelete: document.getElementById("cancel-delete-btn"),
    };

    document.getElementById("form-hire-date").max = Utils.todayISO();
    document.getElementById("form-hire-date").min = "1950-01-01";

    bindEvents();
    updateResetVisibility();
    loadDepartments();
    loadEmployees();
  }

  function bindEvents() {
    elements.addButton.addEventListener("click", () => openCreateModal(elements.addButton));

    const debouncedSearch = Utils.debounce(() => applySearch(), 300);
    elements.searchInput.addEventListener("input", () => {
      updateResetVisibility();
      debouncedSearch();
    });
    elements.searchInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applySearch();
      }
    });

    elements.departmentFilter.addEventListener("change", () => {
      state.department = elements.departmentFilter.value;
      state.page = 1;
      updateResetVisibility();
      loadEmployees();
    });

    elements.resetFilters.addEventListener("click", resetFilters);

    elements.tbody.addEventListener("click", (event) => {
      const actionTarget = event.target.closest("[data-action]");
      if (!actionTarget) return;
      const action = actionTarget.dataset.action;

      if (action === "edit" || action === "delete") {
        const employee = state.items.find(
          (item) => String(item.id) === actionTarget.dataset.id
        );
        if (!employee) {
          Utils.toast("员工信息已变化，请刷新后重试", "error");
          return;
        }
        if (action === "edit") {
          openEditModal(employee, actionTarget);
        } else {
          openDeleteModal(employee, actionTarget);
        }
        return;
      }

      if (action === "clear-filters") {
        resetFilters();
        return;
      }

      if (action === "add-employee") {
        openCreateModal(actionTarget);
        return;
      }

      if (action === "retry") {
        state.hasLoaded = false;
        renderSkeleton();
        loadEmployees();
      }
    });

    elements.pagination.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-page]");
      if (!button || button.disabled) return;
      const page = Number(button.dataset.page);
      if (!Number.isInteger(page) || page === state.page) return;
      state.page = page;
      loadEmployees();
      elements.listCard.scrollIntoView({
        behavior: Utils.prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    });

    document.querySelectorAll("[data-close-modal]").forEach((element) => {
      element.addEventListener("click", () => closeEmployeeModal());
    });

    document.querySelectorAll("[data-close-delete]").forEach((element) => {
      element.addEventListener("click", () => closeDeleteModal());
    });

    elements.form.addEventListener("submit", handleSave);
    elements.form.addEventListener("input", handleFormInput);
    elements.form.addEventListener("change", handleFormInput);
    elements.confirmDelete.addEventListener("click", handleDelete);

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (!elements.deleteModal.hidden) {
        closeDeleteModal();
      } else if (!elements.employeeModal.hidden) {
        closeEmployeeModal();
      }
    });
  }

  function applySearch() {
    const value = elements.searchInput.value.trim();
    if (value === state.search) return;
    state.search = value;
    state.page = 1;
    loadEmployees();
  }

  function resetFilters() {
    elements.searchInput.value = "";
    elements.departmentFilter.value = "";
    state.search = "";
    state.department = "";
    state.page = 1;
    updateResetVisibility();
    loadEmployees();
  }

  function updateResetVisibility() {
    elements.resetFilters.hidden = !(
      elements.searchInput.value.trim() || elements.departmentFilter.value
    );
  }

  async function loadDepartments() {
    try {
      const departments = await Api.getDepartments();
      if (!Array.isArray(departments)) return;
      state.departments = departments;
      populateDepartmentFilter();
      populateFormDepartments(
        elements.form.elements.department.value,
        Boolean(editingEmployee)
      );
    } catch (error) {
      if (error.status === 401) return;
      Utils.toast("部门列表加载失败，请稍后重试", "error");
    }
  }

  function populateDepartmentFilter() {
    const previous = state.department;
    const options = [new Option("全部部门", "")];
    state.departments.forEach((department) => {
      options.push(new Option(department, department));
    });
    if (previous && !state.departments.includes(previous)) {
      options.push(new Option(previous, previous));
    }
    elements.departmentFilter.replaceChildren(...options);
    elements.departmentFilter.value = previous;
  }

  function populateFormDepartments(selected, allowCustom) {
    const select = elements.form.elements.department;
    const current = selected || select.value || "";
    const ordered = COMMON_DEPARTMENTS.filter((department) =>
      state.departments.includes(department)
    );
    COMMON_DEPARTMENTS.forEach((department) => {
      if (!ordered.includes(department)) ordered.push(department);
    });
    state.departments.forEach((department) => {
      if (!ordered.includes(department)) ordered.push(department);
    });
    if (allowCustom && current && !ordered.includes(current)) {
      ordered.push(current);
    }

    const options = [new Option("请选择部门", "")];
    ordered.forEach((department) => options.push(new Option(department, department)));
    select.replaceChildren(...options);
    select.value = ordered.includes(current) ? current : "";
  }

  async function loadEmployees() {
    const requestId = ++state.requestId;
    state.loading = true;
    elements.listCard.setAttribute("aria-busy", "true");

    if (state.hasLoaded) {
      elements.listCard.classList.add("is-refreshing");
    }

    try {
      const data = await Api.getEmployees({
        search: state.search,
        department: state.department,
        page: state.page,
        page_size: PAGE_SIZE,
      });
      if (requestId !== state.requestId) return;

      state.items = Array.isArray(data.items) ? data.items : [];
      state.total = Number(data.total) || 0;
      state.totalPages = Number(data.total_pages) || 0;

      if (state.totalPages > 0 && state.page > state.totalPages) {
        state.page = state.totalPages;
        return loadEmployees();
      }

      state.hasLoaded = true;
      renderEmployees();
      renderPagination();
    } catch (error) {
      if (requestId !== state.requestId || error.status === 401) return;
      state.hasLoaded = true;
      renderErrorState(error.message || "员工数据加载失败");
    } finally {
      if (requestId === state.requestId) {
        state.loading = false;
        elements.listCard.classList.remove("is-refreshing");
        elements.listCard.setAttribute("aria-busy", "false");
      }
    }
  }

  function renderEmployees() {
    if (!state.items.length) {
      renderEmptyState();
      return;
    }

    elements.tbody.innerHTML = state.items
      .map((employee) => {
        const id = Number(employee.id);
        const tone = (Number.isFinite(id) ? Math.abs(id) % 4 : 0) + 1;
        const isActive = employee.status === "在职";
        return `
          <tr>
            <td><span class="employee-no">${Utils.escapeHtml(employee.employee_no)}</span></td>
            <td>
              <div class="person-cell">
                <span class="avatar avatar--tone-${tone}" aria-hidden="true">${Utils.escapeHtml(
                  Utils.getInitial(employee.name)
                )}</span>
                <span class="person-name">${Utils.escapeHtml(employee.name)}</span>
              </div>
            </td>
            <td><span class="department-tag">${Utils.escapeHtml(employee.department)}</span></td>
            <td>${Utils.escapeHtml(employee.position)}</td>
            <td><span class="phone-number">${Utils.escapeHtml(
              Utils.formatPhone(employee.phone)
            )}</span></td>
            <td><span class="hire-date">${Utils.escapeHtml(
              Utils.formatDate(employee.hire_date)
            )}</span></td>
            <td>
              <span class="status-pill status-pill--${isActive ? "active" : "inactive"}">
                ${Utils.escapeHtml(employee.status)}
              </span>
            </td>
            <td>
              <div class="row-actions">
                <button class="row-action" type="button" data-action="edit" data-id="${id}" aria-label="编辑 ${Utils.escapeHtml(employee.name)}">
                  ${ICONS.edit}<span>编辑</span>
                </button>
                <button class="row-action row-action--danger" type="button" data-action="delete" data-id="${id}" aria-label="删除 ${Utils.escapeHtml(employee.name)}">
                  ${ICONS.trash}<span>删除</span>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    const start = (state.page - 1) * PAGE_SIZE + 1;
    const end = Math.min(state.page * PAGE_SIZE, state.total);
    elements.listMeta.innerHTML = `共 <strong>${state.total}</strong> 位员工 · 当前显示 ${start}–${end} 条`;
  }

  function renderEmptyState() {
    const hasFilters = Boolean(state.search || state.department);
    const title = hasFilters ? "没有找到匹配的员工" : "还没有员工档案";
    const description = hasFilters
      ? "尝试更换搜索关键词或部门筛选条件，也可以清除筛选查看全部员工。"
      : "新增第一位员工，开始建立公司的员工档案。";
    const action = hasFilters
      ? '<button class="btn btn--secondary btn--sm" type="button" data-action="clear-filters">清除筛选条件</button>'
      : '<button class="btn btn--primary btn--sm" type="button" data-action="add-employee">新增第一位员工</button>';

    elements.tbody.innerHTML = `
      <tr>
        <td colspan="8">
          <div class="table-empty">
            <span class="empty-icon">${ICONS.empty}</span>
            <h3>${title}</h3>
            <p>${description}</p>
            ${action}
          </div>
        </td>
      </tr>
    `;
    elements.listMeta.textContent = hasFilters
      ? "当前筛选条件下共 0 条结果"
      : "暂无员工数据";
    elements.pagination.innerHTML = "";
  }

  function renderErrorState(message) {
    elements.tbody.innerHTML = `
      <tr>
        <td colspan="8">
          <div class="table-empty">
            <span class="empty-icon">${ICONS.error}</span>
            <h3>员工数据加载失败</h3>
            <p>${Utils.escapeHtml(message)}</p>
            <button class="btn btn--secondary btn--sm" type="button" data-action="retry">重新加载</button>
          </div>
        </td>
      </tr>
    `;
    elements.listMeta.textContent = "加载失败";
    elements.pagination.innerHTML = "";
  }

  function renderSkeleton() {
    const columnWidths = [58, 78, 48, 64, 98, 70, 46, 70];
    elements.tbody.innerHTML = Array.from({ length: 5 })
      .map(
        () => `
        <tr class="skeleton-row">
          ${columnWidths
            .map(
              (width) =>
                `<td><span class="skeleton" style="width:${width}px"></span></td>`
            )
            .join("")}
        </tr>
      `
      )
      .join("");
    elements.listMeta.textContent = "正在加载员工数据…";
    elements.pagination.innerHTML = "";
  }

  function getPageItems(current, total) {
    if (total <= 7) {
      return Array.from({ length: total }, (_, index) => index + 1);
    }
    const pages = new Set([1, total, current, current - 1, current + 1]);
    if (current <= 4) {
      [2, 3, 4, 5].forEach((page) => pages.add(page));
    }
    if (current >= total - 3) {
      [total - 1, total - 2, total - 3, total - 4].forEach((page) =>
        pages.add(page)
      );
    }
    const sorted = Array.from(pages)
      .filter((page) => page >= 1 && page <= total)
      .sort((a, b) => a - b);

    const result = [];
    sorted.forEach((page, index) => {
      if (index > 0 && page - sorted[index - 1] > 1) result.push("…");
      result.push(page);
    });
    return result;
  }

  function renderPagination() {
    if (!state.totalPages) {
      elements.pagination.innerHTML = "";
      return;
    }

    const pageItems = getPageItems(state.page, state.totalPages);
    const previousDisabled = state.page <= 1;
    const nextDisabled = state.page >= state.totalPages;

    elements.pagination.innerHTML = `
      <button class="page-btn" type="button" data-page="${state.page - 1}" ${
      previousDisabled ? "disabled" : ""
    } aria-label="上一页">${ICONS.chevronLeft}</button>
      ${pageItems
        .map((item) =>
          item === "…"
            ? '<span class="page-ellipsis" aria-hidden="true">…</span>'
            : `<button class="page-btn ${
                item === state.page ? "is-active" : ""
              }" type="button" data-page="${item}" ${
                item === state.page ? 'aria-current="page"' : ""
              } aria-label="第 ${item} 页">${item}</button>`
        )
        .join("")}
      <button class="page-btn" type="button" data-page="${state.page + 1}" ${
      nextDisabled ? "disabled" : ""
    } aria-label="下一页">${ICONS.chevronRight}</button>
    `;
  }

  function setFormFieldError(name, message) {
    const input = elements.form.elements[name];
    const error = elements.form.querySelector(`[data-error-for="${name}"]`);
    if (input) {
      input.classList.toggle("is-invalid", Boolean(message));
      if (message) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    }
    if (error) error.textContent = message || "";
  }

  function clearFormErrors() {
    FIELD_NAMES.forEach((name) => setFormFieldError(name, ""));
    Utils.setAlert(elements.formAlert, "");
  }

  function handleFormInput(event) {
    const name = event.target.name;
    if (FIELD_NAMES.includes(name)) {
      setFormFieldError(name, "");
      if (!elements.formAlert.hidden) Utils.setAlert(elements.formAlert, "");
    }
  }

  function collectPayload() {
    const form = elements.form.elements;
    return {
      employee_no: form.employee_no.value.trim(),
      name: form.name.value.trim(),
      department: form.department.value,
      position: form.position.value.trim(),
      phone: form.phone.value.trim(),
      hire_date: form.hire_date.value,
      status: form.status.value,
    };
  }

  function isValidISODate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  }

  function validatePayload(payload) {
    clearFormErrors();
    let firstInvalid = null;
    const setError = (name, message) => {
      setFormFieldError(name, message);
      if (!firstInvalid) firstInvalid = elements.form.elements[name];
    };

    if (!payload.employee_no) {
      setError("employee_no", "请输入员工工号");
    } else if (!/^[A-Za-z0-9_-]{1,20}$/.test(payload.employee_no)) {
      setError("employee_no", "工号只能包含字母、数字、下划线或短横线");
    }

    if (!payload.name) {
      setError("name", "姓名不能为空");
    } else if (payload.name.length > 30) {
      setError("name", "姓名不能超过 30 个字符");
    }

    if (!payload.department) {
      setError("department", "请选择所属部门");
    }

    if (!payload.position) {
      setError("position", "职位不能为空");
    } else if (payload.position.length > 30) {
      setError("position", "职位不能超过 30 个字符");
    }

    if (!payload.phone) {
      setError("phone", "请输入手机号");
    } else if (!/^1[3-9]\d{9}$/.test(payload.phone)) {
      setError("phone", "请输入 11 位有效手机号");
    }

    if (!payload.hire_date) {
      setError("hire_date", "请选择入职日期");
    } else if (!isValidISODate(payload.hire_date)) {
      setError("hire_date", "请选择有效的入职日期");
    } else if (payload.hire_date < "1950-01-01") {
      setError("hire_date", "入职日期不合法");
    } else if (payload.hire_date > Utils.todayISO()) {
      setError("hire_date", "入职日期不能晚于今天");
    }

    if (!["在职", "离职"].includes(payload.status)) {
      setError("status", "请选择员工状态");
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  function openCreateModal(trigger) {
    editingEmployee = null;
    activeModalTrigger = trigger || document.activeElement;
    elements.form.reset();
    elements.form.dataset.mode = "create";
    elements.modalTitle.textContent = "新增员工";
    elements.modalSubtitle.textContent = "填写员工的基本信息，带 * 为必填项。";
    elements.saveButton.textContent = "保存员工";
    clearFormErrors();
    populateFormDepartments("", false);
    document.getElementById("form-hire-date").max = Utils.todayISO();
    showEmployeeModal();
    window.setTimeout(() => document.getElementById("form-employee-no").focus(), 30);
  }

  function openEditModal(employee, trigger) {
    editingEmployee = employee;
    activeModalTrigger = trigger || document.activeElement;
    elements.form.reset();
    elements.form.dataset.mode = "edit";
    elements.modalTitle.textContent = "编辑员工";
    elements.modalSubtitle.textContent = "修改员工档案信息，保存后立即生效。";
    elements.saveButton.textContent = "保存修改";
    clearFormErrors();
    populateFormDepartments(employee.department, true);

    const form = elements.form.elements;
    form.employee_no.value = employee.employee_no || "";
    form.name.value = employee.name || "";
    form.department.value = employee.department || "";
    form.position.value = employee.position || "";
    form.phone.value = employee.phone || "";
    form.hire_date.value = String(employee.hire_date || "").slice(0, 10);
    form.status.value = employee.status || "在职";
    document.getElementById("form-hire-date").max = Utils.todayISO();

    showEmployeeModal();
    window.setTimeout(() => form.name.focus(), 30);
  }

  function showEmployeeModal() {
    elements.employeeModal.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeEmployeeModal(force = false) {
    if (isSaving && !force) return;
    elements.employeeModal.hidden = true;
    if (elements.deleteModal.hidden) document.body.classList.remove("modal-open");
    if (activeModalTrigger && activeModalTrigger.isConnected) {
      activeModalTrigger.focus();
    }
    activeModalTrigger = null;
  }

  function openDeleteModal(employee, trigger) {
    pendingDelete = employee;
    activeDeleteTrigger = trigger || document.activeElement;
    elements.deleteName.textContent = employee.name;
    elements.deleteNo.textContent = `工号 ${employee.employee_no}`;
    Utils.setAlert(elements.deleteError, "");
    elements.deleteModal.hidden = false;
    document.body.classList.add("modal-open");
    window.setTimeout(() => elements.cancelDelete.focus(), 30);
  }

  function closeDeleteModal(force = false) {
    if (isDeleting && !force) return;
    elements.deleteModal.hidden = true;
    pendingDelete = null;
    if (elements.employeeModal.hidden) document.body.classList.remove("modal-open");
    if (activeDeleteTrigger && activeDeleteTrigger.isConnected) {
      activeDeleteTrigger.focus();
    }
    activeDeleteTrigger = null;
  }

  async function handleSave(event) {
    event.preventDefault();
    if (isSaving) return;

    const payload = collectPayload();
    if (!validatePayload(payload)) return;

    const mode = elements.form.dataset.mode === "edit" ? "edit" : "create";
    isSaving = true;
    Utils.setAlert(elements.formAlert, "");
    Utils.setButtonLoading(elements.saveButton, true, "保存中…");

    try {
      if (mode === "edit" && editingEmployee) {
        await Api.updateEmployee(editingEmployee.id, payload);
      } else {
        await Api.createEmployee(payload);
      }

      isSaving = false;
      Utils.setButtonLoading(elements.saveButton, false);
      closeEmployeeModal(true);
      Utils.toast(mode === "edit" ? "员工资料已更新" : "员工已成功新增", "success");
      state.page = 1;
      await loadEmployees();
    } catch (error) {
      isSaving = false;
      Utils.setButtonLoading(elements.saveButton, false);
      if (error.status === 401) return;

      if (error.status === 409) {
        setFormFieldError("employee_no", "该工号已存在，请更换后重试");
        elements.form.elements.employee_no.focus();
        Utils.setAlert(elements.formAlert, error.message, "error");
      } else {
        Utils.setAlert(
          elements.formAlert,
          error.message || "保存失败，请稍后重试",
          "error"
        );
      }
    }
  }

  async function handleDelete() {
    if (isDeleting || !pendingDelete) return;

    isDeleting = true;
    Utils.setAlert(elements.deleteError, "");
    Utils.setButtonLoading(elements.confirmDelete, true, "正在删除…");

    try {
      await Api.deleteEmployee(pendingDelete.id);
      isDeleting = false;
      Utils.setButtonLoading(elements.confirmDelete, false);
      closeDeleteModal(true);
      Utils.toast("员工档案已删除", "success");

      if (state.items.length === 1 && state.page > 1) {
        state.page -= 1;
      }
      await loadEmployees();
    } catch (error) {
      isDeleting = false;
      Utils.setButtonLoading(elements.confirmDelete, false);
      if (error.status === 401) return;
      Utils.setAlert(
        elements.deleteError,
        error.message || "删除失败，请稍后重试",
        "error"
      );
    }
  }
})();
