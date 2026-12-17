const $ = (s) => document.querySelector(s);
const forms = {
  members: [["FirstName", "First name"], ["LastName", "Last name"], ["Age", "Age", "number"], ["City", "Area"]],
  plans: [["PlanName", "Plan name"], ["Fee", "Fee (₹)", "number"]],
  memberships: [["MemberID", "Member", "select"], ["PlanID", "Plan", "select"]]
};
const columns = {
  members: [["FirstName", "First name"], ["LastName", "Last name"], ["Age", "Age"], ["City", "Area"], ["JoinDate", "Joined"]],
  plans: [["PlanName", "Plan"], ["Fee", "Fee (₹)"]],
  memberships: [["Member", "Member"], ["PlanName", "Plan"], ["Fee", "Fee (₹)"]]
};
const keys = { members: "MemberID", plans: "PlanID", memberships: "MembershipID" };
let view = "dashboard", rows = [], sold = [], editing = null;

// Stops typed text from being treated as HTML
const safe = (v) => String(v ?? "-").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function api(path, method = "GET", body) {
  const res = await fetch(`/api/${path}`, {
    method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

function table(cols, list, actions) {
  if (!list.length) return "<p>No records yet.</p>";
  return `<div class="scroll"><table><tr>${cols.map((c) => `<th>${c[1]}</th>`).join("")}${actions ? "<th></th>" : ""}</tr>
  ${list.map((r) => `<tr>${cols.map((c) => `<td>${safe(r[c[0]])}</td>`).join("")}${actions
    ? `<td>${view === "memberships" ? "" : `<button data-edit="${r[keys[view]]}">Edit</button>`}
       <button data-delete="${r[keys[view]]}">Delete</button></td>` : ""}</tr>`).join("")}</table></div>`;
}

function draw() {
  const q = $("#search").value.toLowerCase();
  const list = rows.filter((r) => columns[view].some((c) => String(r[c[0]]).toLowerCase().includes(q)));
  if (view !== "plans" || !list.length) return ($("#content").innerHTML = table(columns[view], list, true));
  $("#content").innerHTML = `<div class="cards">${list.map((p) => {
    const joined = sold.filter((s) => s.PlanID === p.PlanID);
    return `<article><h3>${safe(p.PlanName)}</h3><p>₹${p.Fee}, ${joined.length} member(s)</p>
      <ul>${joined.map((s) => `<li>${safe(s.Member)}</li>`).join("") || "<li>No members yet</li>"}</ul>
      <button data-edit="${p.PlanID}">Edit</button> <button data-delete="${p.PlanID}">Delete</button></article>`;
  }).join("")}</div>`;
}

function chart(members) {
  const areas = {};
  members.forEach((m) => { const a = m.City || "Unassigned"; areas[a] = (areas[a] || 0) + 1; });
  const max = Math.max(1, ...Object.values(areas));
  return Object.entries(areas).sort((a, b) => b[1] - a[1]).map(([a, n]) =>
    `<div class="chart"><span>${safe(a)}</span><div><i style="width:${n / max * 100}%"></i></div><b>${n}</b></div>`
  ).join("") || "<p>Add a member to see this chart.</p>";
}

function toast(text, ok = true) {
  $("#message").textContent = text;
  $("#message").className = ok ? "ok" : "";
}

async function buildForm(record = {}) {
  editing = record[keys[view]] || null;
  const options = {};
  if (view === "memberships") {
    options.MemberID = (await api("members")).map((m) => [m.MemberID, `${m.FirstName} ${m.LastName}`]);
    options.PlanID = (await api("plans")).map((p) => [p.PlanID, p.PlanName]);
  }
  $("#form").innerHTML = forms[view].map(([name, label, type = "text"]) => `<label>${label}
    ${type === "select"
      ? `<select name="${name}" required>${options[name].map(([v, t]) => `<option value="${v}">${safe(t)}</option>`).join("")}</select>`
      : `<input name="${name}" type="${type}" value="${record[name] == null ? "" : safe(record[name])}" required>`}
    </label>`).join("") + `<button class="save">${editing ? "Save changes" : "Add"}</button>
    <button type="button" data-close>Cancel</button>`;
  $("#dialog-title").textContent = `${editing ? "Edit" : "Add"} ${view.slice(0, -1)}`;
}

async function show(name) {
  view = name;
  const home = view === "dashboard";
  $("#title").textContent = view[0].toUpperCase() + view.slice(1);
  $(".bar-row").hidden = home;
  $("#add").textContent = `Add ${view.slice(0, -1)}`;
  $("#search").value = "";
  document.querySelectorAll("nav button").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  if (home) {
    const [members, plans, joined] = await Promise.all([api("members"), api("plans"), api("memberships")]);
    const total = joined.reduce((sum, s) => sum + s.Fee, 0);
    $("#content").innerHTML = `<ul class="stats"><li><b>${members.length}</b> members</li>
      <li><b>${plans.length}</b> plans</li><li><b>${joined.length}</b> memberships</li>
      <li><b>₹${total}</b> total fees</li></ul><h3>Members by area</h3>${chart(members)}<h3>Newest members</h3>
      ${table(columns.members, members.slice(-5).reverse())}`;
  } else {
    [rows, sold] = await Promise.all([api(view), api("memberships")]);
    draw();
  }
}

const report = (e) => toast(e.message, false);
const go = (name, done = "") => show(name).then(() => toast(done)).catch(report);

async function openForm(record) {
  if (view === "memberships") {
    const [m, p] = await Promise.all([api("members"), api("plans")]);
    if (!m.length || !p.length) return toast(`Add a ${m.length ? "plan" : "member"} first.`, false);
  }
  await buildForm(record);
  $("#dialog").showModal();
}
$("#add").onclick = () => openForm().catch(report);
$("#form").onclick = (e) => "close" in e.target.dataset && $("#dialog").close();

document.querySelector("nav").onclick = (e) => e.target.dataset.view && go(e.target.dataset.view);
$("#search").oninput = draw;
$("#form").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api(editing ? `${view}/${editing}` : view, editing ? "PUT" : "POST",
      Object.fromEntries(new FormData(e.target)));
    $("#dialog").close();
    go(view, editing ? "Changes saved." : "Record added.");
  } catch (err) { $("#dialog").close(); report(err); }
};
$("#content").onclick = async (e) => {
  const { edit, delete: remove } = e.target.dataset;
  try {
    if (edit) await openForm(rows.find((r) => r[keys[view]] == edit));
    if (remove && confirm("Delete this record?")) {
      await api(`${view}/${remove}`, "DELETE");
      go(view, "Record deleted.");
    }
  } catch (err) { report(err); }
};
go("dashboard");
