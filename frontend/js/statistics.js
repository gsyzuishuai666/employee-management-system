(function () {
  "use strict";

  const state = {
    loading: false,
    data: null,
  };

  let elements = {};

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    elements = {
      refreshButton: document.getElementById("refresh-stats-btn"),
      alert: document.getElementById("stats-alert"),
      chartBody: document.getElementById("chart-body"),
      chartUpdated: document.getElementById("chart-updated"),
      tableBody: document.getElementById("department-table-body"),
      total: document.getElementById("stat-total"),
      totalFoot: document.getElementById("stat-total-foot"),
      active: document.getElementById("stat-active"),
      activeFoot: document.getElementById("stat-active-foot"),
      departments: document.getElementById("stat-departments"),
      departmentsFoot: document.getElementById("stat-departments-foot"),
      tenure: document.getElementById("stat-tenure"),
      tenureFoot: document.getElementById("stat-tenure-foot"),
    };

    elements.refreshButton.addEventListener("click", () => loadStats({ refresh: true }));
    loadStats();
  }

  async function loadStats(options = {}) {
    if (state.loading) return;
    state.loading = true;
    Utils.setAlert(elements.alert, "");
    if (options.refresh) {
      Utils.setButtonLoading(elements.refreshButton, true, "刷新中…");
    }

    try {
      const data = await Api.getDepartmentStats();
      if (!data || !data.summary || !Array.isArray(data.departments)) {
        throw new Error("统计数据格式异常");
      }
      state.data = data;
      renderSummary(data);
      renderChart(data.departments);
      renderTable(data.departments);
      updateTimestamp(data.generated_at);
      Utils.setAlert(elements.alert, "");
      if (options.refresh) {
        Utils.toast("统计数据已更新", "success");
      }
    } catch (error) {
      if (error.status === 401) return;
      const message = error.message || "统计数据加载失败，请稍后重试";
      Utils.setAlert(elements.alert, message, "error");
      if (state.data) {
        Utils.toast(message, "error", "刷新失败");
      } else {
        renderLoadFailure(message);
      }
    } finally {
      state.loading = false;
      if (options.refresh) {
        Utils.setButtonLoading(elements.refreshButton, false);
      }
    }
  }

  function compactTenure(months) {
    if (months === null || months === undefined || Number.isNaN(Number(months))) {
      return "—";
    }
    const total = Math.max(0, Number(months));
    if (total < 1) return "不足 1 个月";
    if (total < 12) return `${Math.round(total)} 个月`;
    return `${(total / 12).toFixed(1)} 年`;
  }

  function setStat(element, value, unit) {
    element.replaceChildren();
    const number = document.createTextNode(String(value));
    element.appendChild(number);
    if (unit) {
      const unitNode = document.createElement("span");
      unitNode.className = "stat-unit";
      unitNode.textContent = unit;
      element.appendChild(unitNode);
    }
  }

  function renderSummary(data) {
    const summary = data.summary;
    const total = Number(summary.total_employees) || 0;
    const active = Number(summary.active_employees) || 0;
    const resigned = Number(summary.resigned_employees) || 0;
    const departmentCount = Number(summary.department_count) || 0;
    const activeRate = total ? Math.round((active / total) * 100) : 0;

    setStat(elements.total, total, "人");
    elements.totalFoot.textContent = `在职 ${active} 人 · 离职 ${resigned} 人`;

    setStat(elements.active, active, "人");
    elements.activeFoot.textContent = total
      ? `在职率 ${activeRate}% · 占员工总数`
      : "暂无员工数据";

    setStat(elements.departments, departmentCount, "个");
    const largest = data.departments.reduce(
      (current, department) =>
        !current || department.headcount > current.headcount ? department : current,
      null
    );
    elements.departmentsFoot.textContent = largest
      ? `人数最多：${largest.department}`
      : "暂无部门数据";

    elements.tenure.classList.add("stat-value--text");
    elements.tenure.textContent = compactTenure(summary.avg_tenure_months);
    elements.tenureFoot.textContent = active
      ? `按 ${active} 位在职员工计算`
      : "暂无可计算的在职员工";
  }

  function renderChart(departments) {
    if (!departments.length) {
      elements.chartBody.innerHTML = `
        <div class="chart-empty">
          <strong>暂无部门数据</strong>
          新增员工后，这里会自动生成部门分布。
        </div>
      `;
      return;
    }

    const max = Math.max(...departments.map((item) => item.headcount), 1);
    elements.chartBody.innerHTML = departments
      .map((item) => {
        const percentage = Math.max(
          (Number(item.headcount) / max) * 100,
          item.headcount > 0 ? 2 : 0
        );
        const tenure = Utils.formatTenure(item.avg_tenure_months);
        const tooltip = `在职 ${item.active_count} 人 · 离职 ${item.resigned_count} 人 · 平均在职 ${tenure}`;
        const label = `${item.department}：总人数 ${item.headcount} 人，在职 ${item.active_count} 人，离职 ${item.resigned_count} 人，平均在职时长 ${tenure}`;
        return `
          <div class="bar-row" tabindex="0" role="img" aria-label="${Utils.escapeHtml(
            label
          )}" data-tooltip="${Utils.escapeHtml(tooltip)}">
            <span class="bar-label">${Utils.escapeHtml(item.department)}</span>
            <div class="bar-track">
              <div class="bar-fill" data-width="${percentage.toFixed(2)}"></div>
            </div>
            <span class="bar-value">${Number(item.headcount)}</span>
          </div>
        `;
      })
      .join("");

    const fills = elements.chartBody.querySelectorAll(".bar-fill");
    requestAnimationFrame(() => {
      fills.forEach((fill) => {
        fill.style.width = `${fill.dataset.width}%`;
      });
    });
  }

  function renderTable(departments) {
    if (!departments.length) {
      elements.tableBody.innerHTML = `
        <tr>
          <td colspan="4">
            <div class="chart-empty">
              <strong>暂无部门数据</strong>
              员工入职后即可查看部门明细。
            </div>
          </td>
        </tr>
      `;
      return;
    }

    elements.tableBody.innerHTML = departments
      .map(
        (item) => `
        <tr>
          <td><span class="stats-dept">${Utils.escapeHtml(item.department)}</span></td>
          <td><span class="stats-number">${Number(item.headcount)}</span></td>
          <td>
            <span class="count-split">
              <span><i class="is-active-dot"></i>${Number(item.active_count)} 在职</span>
              <span><i></i>${Number(item.resigned_count)} 离职</span>
            </span>
          </td>
          <td><span class="tenure-value">${Utils.escapeHtml(
            Utils.formatTenure(item.avg_tenure_months)
          )}</span></td>
        </tr>
      `
      )
      .join("");
  }

  function formatTimestamp(value) {
    if (!value) return "时间未知";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    const pad = (part) => String(part).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
      date.getDate()
    )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function updateTimestamp(generatedAt) {
    const formatted = formatTimestamp(generatedAt);
    elements.chartUpdated.textContent = `数据截至 ${formatted}`;
  }

  function renderLoadFailure(message) {
    elements.total.replaceChildren(document.createTextNode("—"));
    elements.active.replaceChildren(document.createTextNode("—"));
    elements.departments.replaceChildren(document.createTextNode("—"));
    elements.tenure.textContent = "—";
    elements.totalFoot.textContent = "数据暂不可用";
    elements.activeFoot.textContent = "数据暂不可用";
    elements.departmentsFoot.textContent = "数据暂不可用";
    elements.tenureFoot.textContent = "数据暂不可用";
    elements.chartUpdated.textContent = "加载失败";
    elements.chartBody.innerHTML = `
      <div class="chart-empty">
        <strong>部门数据加载失败</strong>
        ${Utils.escapeHtml(message)}
      </div>
    `;
    elements.tableBody.innerHTML = `
      <tr>
        <td colspan="4">
          <div class="chart-empty">
            <strong>暂无可用数据</strong>
            请点击右上角「刷新数据」重试。
          </div>
        </td>
      </tr>
    `;
  }
})();
