/**
 * MCP Apps HTML resources for the medicine-order HTTP connector.
 * Served via GET /api/1.0/resources/read?uri=ui://…
 */

const APP_BRIDGE_HELPER = `
<script>
(function () {
  var nextId = 1;
  var pending = {};
  var teardownId = null;

  function post(msg) {
    window.parent.postMessage(msg, "*");
  }

  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.jsonrpc !== "2.0") return;
    if (!data.method && data.id != null && pending[data.id]) {
      var p = pending[data.id];
      delete pending[data.id];
      if (data.error) p.reject(new Error(data.error.message || "RPC error"));
      else p.resolve(data.result);
      finishTeardown();
      return;
    }
    if (data.method === "ui/resource-teardown") {
      teardownId = data.id;
      finishTeardown();
      return;
    }
    if (data.method === "ui/notifications/tool-input") {
      window.__onToolInput && window.__onToolInput(data.params || {});
    }
    if (data.method === "ui/notifications/tool-result") {
      window.__onToolResult && window.__onToolResult(data.params || {});
    }
  });

  function request(method, params) {
    var id = nextId++;
    return new Promise(function (resolve, reject) {
      pending[id] = { resolve: resolve, reject: reject };
      post({ jsonrpc: "2.0", id: id, method: method, params: params || {} });
    });
  }

  // Answers once the app's own requests, and any that follow from them, are done.
  function finishTeardown() {
    setTimeout(function () {
      if (teardownId == null || Object.keys(pending).length > 0) return;
      post({ jsonrpc: "2.0", id: teardownId, result: {} });
      teardownId = null;
    }, 0);
  }

  function reportSize() {
    var wrap = document.querySelector(".wrap");
    var h = wrap ? Math.ceil(wrap.getBoundingClientRect().height) : 0;
    if (h > 0) {
      post({ jsonrpc: "2.0", method: "ui/notifications/size-changed", params: { height: h } });
    }
  }

  function observeSize() {
    reportSize();
    var wrap = document.querySelector(".wrap");
    if (typeof window.ResizeObserver === "function" && wrap) {
      var ro = new ResizeObserver(function () { reportSize(); });
      ro.observe(wrap);
    } else {
      window.addEventListener("resize", reportSize);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", observeSize);
  } else {
    observeSize();
  }

  window.McpAppBridge = {
    callTool: function (name, args) {
      return request("tools/call", { name: name, arguments: args || {} }).then(function (result) {
        if (result && result.isError) {
          var block = (result.content || [])[0];
          throw new Error((block && block.text) || "Request failed");
        }
        return result;
      });
    },
    // Saves the details, then posts a user message so the agent answers.
    // If the chat cannot be reached, offers a retry that repeats only this.
    tellAgent: function (text, details) {
      var status = document.getElementById("status");
      function send() {
        return request("ui/update-model-context", {
          content: [{ type: "text", text: text }],
          structuredContent: details
        }).then(function () {
          return request("ui/message", {
            role: "user",
            content: [{ type: "text", text: text }]
          });
        }).then(function (result) {
          if (result && result.isError) throw new Error("The message was not sent");
        }).catch(function () {
          var row = document.createElement("div");
          row.style.marginTop = "8px";
          var note = document.createElement("div");
          note.className = "muted";
          note.textContent = text + " The assistant has not been told yet.";
          var retry = document.createElement("button");
          retry.type = "button";
          retry.className = "secondary";
          retry.style.marginTop = "8px";
          retry.textContent = "Tell the assistant";
          retry.onclick = function () {
            retry.disabled = true;
            send().then(function () { row.remove(); });
          };
          row.appendChild(note);
          row.appendChild(retry);
          // Outside the status element, so a later status does not remove it.
          status.parentNode.appendChild(row);
        });
      }
      return send();
    },
    notifySize: reportSize,
    ready: function () {
      return request("ui/initialize", {
        protocolVersion: "2026-01-26",
        appCapabilities: { availableDisplayModes: ["inline"] },
        appInfo: { name: "medicine-mcp-app", version: "1.0.0" },
      }).then(function (result) {
        post({ jsonrpc: "2.0", method: "ui/notifications/initialized" });
        return result;
      });
    }
  };
})();
</script>
`;

const SHARED_STYLES = `
<style>
  :root {
    color-scheme: light dark;
    --bg: #ffffff;
    --fg: #0f172a;
    --muted: #64748b;
    --border: #e2e8f0;
    --primary: #2563eb;
    --primary-fg: #ffffff;
    --card: #f8fafc;
    --danger: #dc2626;
    --ok: #16a34a;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0b1220;
      --fg: #e2e8f0;
      --muted: #94a3b8;
      --border: #1e293b;
      --primary: #3b82f6;
      --primary-fg: #ffffff;
      --card: #111827;
      --danger: #f87171;
      --ok: #4ade80;
    }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    background: var(--bg);
    color: var(--fg);
    font-size: 13px;
    line-height: 1.4;
  }
  .wrap { padding: 12px 14px 14px; }
  .muted { color: var(--muted); font-size: 12px; }
  .list { display: grid; gap: 8px; }
  .row-card {
    border: 1px solid var(--border);
    background: var(--card);
    border-radius: 8px;
    padding: 10px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .row-main { min-width: 0; flex: 1; }
  .row-name { font-weight: 600; font-size: 13px; }
  .row-desc {
    margin-top: 2px;
    color: var(--muted);
    font-size: 11px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .row-actions {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }
  .price { font-weight: 600; font-variant-numeric: tabular-nums; font-size: 13px; }
  .qty {
    display: inline-flex;
    align-items: center;
    gap: 0;
    border: 1px solid var(--border);
    border-radius: 6px;
    overflow: hidden;
    background: var(--bg);
  }
  .qty button {
    width: 28px;
    height: 28px;
    padding: 0;
    border-radius: 0;
    background: transparent;
    color: var(--fg);
    border: 0;
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    -webkit-user-select: none;
    user-select: none;
  }
  .qty button:hover:not(:disabled) { background: color-mix(in srgb, var(--primary) 12%, var(--bg)); }
  .qty button:disabled { opacity: 0.35; cursor: not-allowed; }
  .qty span {
    min-width: 28px;
    text-align: center;
    font-variant-numeric: tabular-nums;
    font-size: 12px;
    font-weight: 600;
  }
  .summary {
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .summary strong { font-size: 14px; font-variant-numeric: tabular-nums; }
  .fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
    margin-top: 10px;
  }
  input {
    width: 100%;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--fg);
    border-radius: 6px;
    padding: 8px 10px;
    font-size: 12px;
  }
  button.primary {
    width: 100%;
    margin-top: 10px;
    border: 0;
    border-radius: 6px;
    padding: 9px 12px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    background: var(--primary);
    color: var(--primary-fg);
  }
  button.secondary {
    padding: 8px 12px;
    background: transparent;
    color: var(--fg);
    border: 1px solid var(--border);
    border-radius: 8px;
    cursor: pointer;
  }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  .status { margin-top: 8px; font-size: 12px; }
  .status.ok { color: var(--ok); }
  .status.err { color: var(--danger); }
  .confirmation {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    border: 1px solid color-mix(in srgb, var(--ok) 35%, var(--border));
    border-radius: 8px;
    background: color-mix(in srgb, var(--ok) 8%, var(--bg));
    padding: 10px 12px;
  }
  .confirmation-mark {
    display: flex;
    width: 24px;
    height: 24px;
    flex: 0 0 24px;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    background: var(--ok);
    color: var(--primary-fg);
    font-weight: 700;
  }
  .empty {
    border: 1px dashed var(--border);
    border-radius: 8px;
    padding: 18px 12px;
    text-align: center;
    color: var(--muted);
  }
  @media (max-width: 480px) {
    .wrap { padding: 12px; }
    .fields { grid-template-columns: 1fr; }
  }
</style>
`;

function wrapHtml(title: string, body: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  ${SHARED_STYLES}
  ${APP_BRIDGE_HELPER}
</head>
<body>
  <div class="wrap">
    ${body}
  </div>
</body>
</html>`;
}

export const ORDER_HTML = wrapHtml(
  "Search Medicine",
  `
  <div class="list" id="list"></div>
  <div id="order-panel" style="display:none">
    <div class="summary">
      <span class="muted" id="item-count">0 items</span>
      <strong id="total">0.00</strong>
    </div>
    <div class="fields">
      <input id="name" autocomplete="name" placeholder="Your name" />
      <input id="email" type="email" autocomplete="email" placeholder="Your email" />
    </div>
    <button class="primary" id="order-btn" type="button">Place order</button>
  </div>
  <div class="status" id="status"></div>
  <script>
    var state = {
      medicines: [],
      qty: {},
      storeLabel: "",
      ordered: false,
      loadedKey: "",
      args: {}
    };

    function escapeHtml(value) {
      return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }

    function formatAmount(value) {
      var n = Number(value);
      if (!isFinite(n)) n = 0;
      return n.toFixed(2);
    }

    function medicineKey(medicines) {
      return medicines.map(function (med) { return String(med.id); }).join("|");
    }

    function parseResult(params) {
      var structured = params.structuredContent;
      if (
        structured &&
        typeof structured === "object" &&
        !Array.isArray(structured) &&
        (structured.medicines || structured.ok === true || structured.order_id)
      ) {
        return structured;
      }
      var content = params.content;
      if (Array.isArray(content)) {
        for (var i = 0; i < content.length; i++) {
          if (content[i] && content[i].type === "text" && content[i].text) {
            try { return JSON.parse(content[i].text); } catch (e) {}
          }
        }
      }
      if (structured && Array.isArray(structured.content)) {
        for (var j = 0; j < structured.content.length; j++) {
          var block = structured.content[j];
          if (block && block.type === "text" && block.text) {
            try { return JSON.parse(block.text); } catch (e) {}
          }
        }
      }
      return params;
    }

    function selectedItems() {
      var items = [];
      state.medicines.forEach(function (med) {
        var qty = state.qty[med.id] || 0;
        if (qty > 0) {
          items.push({
            medicine_id: med.id,
            quantity: qty,
            name: med.name,
            unit_amount: Number(med.amount) || 0,
            amount: (Number(med.amount) || 0) * qty
          });
        }
      });
      return items;
    }

    function totals() {
      var items = selectedItems();
      var totalQty = 0;
      var totalAmount = 0;
      items.forEach(function (item) {
        totalQty += item.quantity;
        totalAmount += item.amount;
      });
      return { items: items, totalQty: totalQty, totalAmount: totalAmount };
    }

    function stockOf(med) {
      return Math.max(0, Number(med.quantity) || 0);
    }

    function setQty(id, next) {
      var med = null;
      for (var i = 0; i < state.medicines.length; i++) {
        if (String(state.medicines[i].id) === String(id)) {
          med = state.medicines[i];
          break;
        }
      }
      if (!med) return;
      var max = stockOf(med);
      var value = Math.max(0, Math.min(max, Number(next) || 0));
      state.qty[String(id)] = value;
      render();
    }

    function showConfirmation(order, name) {
      document.getElementById("list").style.display = "none";
      document.getElementById("order-panel").style.display = "none";
      var total = formatAmount(order.total_amount);
      var status = document.getElementById("status");
      status.className = "status ok";
      status.innerHTML =
        '<div class="confirmation">' +
        '<span class="confirmation-mark" aria-hidden="true">✓</span>' +
        "<div>" +
        '<div style="font-weight:600">Order confirmed for ' + escapeHtml(name) + ".</div>" +
        '<div class="muted">Total ' + escapeHtml(total) +
        (order.order_id ? " · #" + escapeHtml(String(order.order_id).slice(0, 8)) : "") +
        "</div>" +
        "</div>" +
        "</div>";
      requestAnimationFrame(function () {
        window.McpAppBridge.notifySize && window.McpAppBridge.notifySize();
      });
    }

    function render() {
      if (state.ordered) return;
      var list = document.getElementById("list");
      var panel = document.getElementById("order-panel");
      list.innerHTML = "";

      if (!state.medicines.length) {
        panel.style.display = "none";
        list.innerHTML = '<div class="empty">No medicines matched. Try another search.</div>';
        requestAnimationFrame(function () {
          window.McpAppBridge.notifySize && window.McpAppBridge.notifySize();
        });
        return;
      }

      panel.style.display = "block";

      state.medicines.forEach(function (med) {
        var id = String(med.id);
        var qty = state.qty[id] || 0;
        var max = stockOf(med);
        var card = document.createElement("div");
        card.className = "row-card";
        card.innerHTML =
          '<div class="row-main">' +
          '<div class="row-name">' + escapeHtml(med.name) + "</div>" +
          (med.description
            ? '<div class="row-desc">' + escapeHtml(med.description) + "</div>"
            : "") +
          "</div>" +
          '<div class="row-actions">' +
          '<div class="price">' + formatAmount(med.amount) + "</div>" +
          '<div class="qty" data-id="' + escapeHtml(id) + '">' +
          '<button type="button" data-delta="-1" aria-label="Decrease quantity"' +
          (qty <= 0 ? " disabled" : "") + ">−</button>" +
          "<span>" + qty + "</span>" +
          '<button type="button" data-delta="1" aria-label="Increase quantity"' +
          (qty >= max || max <= 0 ? " disabled" : "") + ">+</button>" +
          "</div>" +
          "</div>";
        list.appendChild(card);
      });

      var t = totals();
      document.getElementById("item-count").textContent =
        t.totalQty === 1 ? "1 item" : t.totalQty + " items";
      document.getElementById("total").textContent = formatAmount(t.totalAmount);
      document.getElementById("order-btn").disabled = t.totalQty === 0;

      requestAnimationFrame(function () {
        window.McpAppBridge.notifySize && window.McpAppBridge.notifySize();
      });
    }

    document.getElementById("list").addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.getAttribute) return;
      var delta = target.getAttribute("data-delta");
      if (!delta) return;
      event.preventDefault();
      event.stopPropagation();
      var wrap = target.closest ? target.closest(".qty") : null;
      if (!wrap) return;
      var id = wrap.getAttribute("data-id");
      if (!id) return;
      var current = state.qty[id] || 0;
      setQty(id, current + Number(delta));
    });

    document.getElementById("order-btn").onclick = function () {
      var status = document.getElementById("status");
      status.className = "status";
      status.textContent = "";
      var t = totals();
      if (!t.items.length) {
        status.className = "status err";
        status.textContent = "Select at least one medicine.";
        return;
      }
      var name = document.getElementById("name").value.trim();
      var email = document.getElementById("email").value.trim();
      if (!name || !email) {
        status.className = "status err";
        status.textContent = "Name and email are required.";
        return;
      }
      var btn = document.getElementById("order-btn");
      btn.disabled = true;
      status.textContent = "Placing order…";
      window.McpAppBridge.callTool("order_medicines", {
        items: t.items.map(function (item) {
          return { medicine_id: item.medicine_id, quantity: item.quantity };
        }),
        name: name,
        email: email
      }).then(function (result) {
        var order = parseResult(result || {});
        state.ordered = true;
        showConfirmation(order, name);
        var summary =
          "Order placed for " + name + " totaling " +
          formatAmount(order.total_amount != null ? order.total_amount : t.totalAmount) + ".";
        return window.McpAppBridge.tellAgent(summary, {
          action: "medicine_ordered",
          order_id: order.order_id,
          name: name,
          email: email,
          total_amount: order.total_amount != null ? order.total_amount : t.totalAmount,
          items: order.items || t.items
        });
      }).catch(function (err) {
        status.className = "status err";
        status.textContent = err.message || "Order failed";
        btn.disabled = false;
      });
    };

    window.__onToolInput = function (params) {
      state.args = params.arguments || params || {};
    };

    window.__onToolResult = function (params) {
      var data = parseResult(params);
      // Ignore order_medicines (and other) results that aren't catalog search.
      if (!Array.isArray(data.medicines)) return;
      if (data.order_id) return;

      var medicines = data.medicines;
      var key = medicineKey(medicines);
      state.storeLabel = data.store_label || state.storeLabel || "";

      // Same catalog replay (e.g. host re-sends tool-result after resize):
      // keep the user's selected quantities instead of resetting.
      if (key && key === state.loadedKey && state.medicines.length > 0) {
        state.medicines = medicines;
        render();
        return;
      }

      state.medicines = medicines;
      state.loadedKey = key;
      state.qty = {};
      state.medicines.forEach(function (med) {
        var id = String(med.id);
        var requested = Number(med.requested_quantity);
        if (
          (!requested || requested <= 0) &&
          state.args &&
          state.args.quantity != null &&
          (!state.args.items || !state.args.items.length)
        ) {
          requested = Number(state.args.quantity) || 0;
        }
        var max = stockOf(med);
        state.qty[id] = requested > 0 ? Math.min(requested, max) : 0;
      });

      state.ordered = false;
      document.getElementById("list").style.display = "grid";
      document.getElementById("status").textContent = "";
      document.getElementById("status").className = "status";
      render();
    };

    window.McpAppBridge.ready().catch(function (err) {
      document.getElementById("status").className = "status err";
      document.getElementById("status").textContent = err.message || "Failed to initialize";
    });
  </script>
  `,
);
