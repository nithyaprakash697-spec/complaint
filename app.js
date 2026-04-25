const STORAGE_KEYS = {
  users: "scs_users",
  sessionUserId: "scs_session_user_id",
  complaints: "scs_complaints",
  voteRegistry: "scs_vote_registry",
  postRateLimits: "scs_post_rate_limits",
  reportRegistry: "scs_report_registry",
};

const STATUS_OPTIONS = ["Submitted", "Under Review", "Assigned", "Resolved"];
const MAX_POSTS_PER_WINDOW = 3;
const POST_WINDOW_MS = 60 * 60 * 1000; // 1 hour

const state = {
  users: [],
  currentUser: null,
  complaints: [],
  voteRegistry: {},
  postRateLimits: {},
  reportRegistry: {},
};

const el = {
  authUsername: document.getElementById("auth-username"),
  authPassword: document.getElementById("auth-password"),
  loginBtn: document.getElementById("login-btn"),
  signupBtn: document.getElementById("signup-btn"),
  logoutBtn: document.getElementById("logout-btn"),
  authMessage: document.getElementById("auth-message"),
  sessionInfo: document.getElementById("session-info"),
  complaintForm: document.getElementById("complaint-form"),
  complaintTitle: document.getElementById("complaint-title"),
  complaintDescription: document.getElementById("complaint-description"),
  complaintCategory: document.getElementById("complaint-category"),
  complaintLocation: document.getElementById("complaint-location"),
  complaintImage: document.getElementById("complaint-image"),
  complaintMessage: document.getElementById("complaint-message"),
  feed: document.getElementById("complaints-feed"),
  adminPanel: document.getElementById("admin-panel"),
  adminList: document.getElementById("admin-list"),
};

function uid(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2, 9)}`;
}

function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

function sanitize(value) {
  return String(value || "").trim();
}

function setFeedback(node, message, isError = false) {
  node.textContent = message;
  node.classList.toggle("error", isError);
  node.classList.toggle("success", !isError && Boolean(message));
}

function persistAll() {
  save(STORAGE_KEYS.users, state.users);
  save(STORAGE_KEYS.complaints, state.complaints);
  save(STORAGE_KEYS.voteRegistry, state.voteRegistry);
  save(STORAGE_KEYS.postRateLimits, state.postRateLimits);
  save(STORAGE_KEYS.reportRegistry, state.reportRegistry);
  save(STORAGE_KEYS.sessionUserId, state.currentUser ? state.currentUser.id : null);
}

function ensureSeedData() {
  const seededUsers = load(STORAGE_KEYS.users, []);
  const users = Array.isArray(seededUsers) ? seededUsers : [];
  const hasAdmin = users.some((user) => user.role === "admin");
  if (!hasAdmin) {
    users.push({
      id: uid("user"),
      username: "admin",
      password: "admin123",
      role: "admin",
      createdAt: new Date().toISOString(),
    });
  }
  state.users = users;
  state.complaints = load(STORAGE_KEYS.complaints, []);
  state.voteRegistry = load(STORAGE_KEYS.voteRegistry, {});
  state.postRateLimits = load(STORAGE_KEYS.postRateLimits, {});
  state.reportRegistry = load(STORAGE_KEYS.reportRegistry, {});

  const sessionUserId = load(STORAGE_KEYS.sessionUserId, null);
  state.currentUser = state.users.find((user) => user.id === sessionUserId) || null;
  persistAll();
}

function getStatusClass(status) {
  if (status === "Under Review") return "status-under-review";
  if (status === "Assigned") return "status-assigned";
  if (status === "Resolved") return "status-resolved";
  return "status-submitted";
}

function formatDate(isoString) {
  const date = new Date(isoString);
  return date.toLocaleString();
}

function getSortedComplaints() {
  const now = Date.now();
  const clone = [...state.complaints];
  clone.sort((a, b) => {
    const aAgeHours = Math.max(0, (now - new Date(a.createdAt).getTime()) / (1000 * 60 * 60));
    const bAgeHours = Math.max(0, (now - new Date(b.createdAt).getTime()) / (1000 * 60 * 60));
    const aPriority = a.upvotes * 10 - aAgeHours;
    const bPriority = b.upvotes * 10 - bAgeHours;
    if (aPriority !== bPriority) return bPriority - aPriority;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
  return clone;
}

function canCurrentUserPost() {
  if (!state.currentUser) return { ok: false, message: "Please login first." };
  const userId = state.currentUser.id;
  const now = Date.now();
  const history = (state.postRateLimits[userId] || []).filter(
    (timestamp) => now - timestamp <= POST_WINDOW_MS
  );
  state.postRateLimits[userId] = history;
  if (history.length >= MAX_POSTS_PER_WINDOW) {
    return {
      ok: false,
      message: "Post limit reached. Try again after some time.",
    };
  }
  return { ok: true };
}

function registerPostForCurrentUser() {
  const userId = state.currentUser.id;
  const now = Date.now();
  const history = state.postRateLimits[userId] || [];
  history.push(now);
  state.postRateLimits[userId] = history;
}

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve("");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read selected image."));
    reader.readAsDataURL(file);
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderSession() {
  if (!state.currentUser) {
    el.sessionInfo.innerHTML = '<span class="muted">Not logged in</span>';
    el.logoutBtn.classList.add("hidden");
    return;
  }
  el.sessionInfo.innerHTML = `
    <span>Logged in as <strong>${escapeHtml(state.currentUser.username)}</strong></span>
    <span class="badge ${state.currentUser.role === "admin" ? "status-assigned" : "status-submitted"}">
      ${state.currentUser.role}
    </span>
  `;
  el.logoutBtn.classList.remove("hidden");
}

function renderFeed() {
  const complaints = getSortedComplaints();
  if (complaints.length === 0) {
    el.feed.innerHTML = '<p class="muted">No complaints posted yet.</p>';
    return;
  }

  el.feed.innerHTML = complaints
    .map((complaint) => {
      const vote = state.currentUser
        ? state.voteRegistry[complaint.id]?.[state.currentUser.id] || 0
        : 0;
      const imageHtml = complaint.imageDataUrl
        ? `<img class="complaint-image" src="${complaint.imageDataUrl}" alt="Complaint image" />`
        : "";

      return `
      <article class="complaint-card">
        ${imageHtml}
        <div class="complaint-body">
          <div class="row">
            <h3>${escapeHtml(complaint.title)}</h3>
            <span class="badge ${getStatusClass(complaint.status)}">${escapeHtml(complaint.status)}</span>
          </div>
          <p>${escapeHtml(complaint.description)}</p>
          <div class="meta">
            <span><strong>Category:</strong> ${escapeHtml(complaint.category)}</span>
            <span><strong>Location:</strong> ${escapeHtml(complaint.location)}</span>
            <span><strong>By:</strong> ${escapeHtml(complaint.username)}</span>
            <span><strong>Posted:</strong> ${formatDate(complaint.createdAt)}</span>
            <span><strong>Reports:</strong> ${complaint.reports || 0}</span>
          </div>
          <div class="card-actions">
            <button class="btn btn-vote ${vote === 1 ? "active" : ""}" data-action="upvote" data-id="${complaint.id}">Upvote</button>
            <button class="btn btn-vote ${vote === -1 ? "active" : ""}" data-action="downvote" data-id="${complaint.id}">Downvote</button>
            <span class="vote-count">Score: ${complaint.upvotes}</span>
            <button class="btn btn-ghost" data-action="report" data-id="${complaint.id}">Report</button>
          </div>
        </div>
      </article>
      `;
    })
    .join("");
}

function renderAdminPanel() {
  const isAdmin = state.currentUser?.role === "admin";
  el.adminPanel.classList.toggle("hidden", !isAdmin);
  if (!isAdmin) return;

  const complaints = getSortedComplaints();
  if (complaints.length === 0) {
    el.adminList.innerHTML = '<p class="muted">No complaints available.</p>';
    return;
  }

  el.adminList.innerHTML = complaints
    .map(
      (complaint) => `
      <div class="admin-item">
        <div>
          <strong>${escapeHtml(complaint.title)}</strong>
          <p class="muted">${escapeHtml(complaint.category)} • ${escapeHtml(complaint.location)} • Score ${complaint.upvotes}</p>
        </div>
        <div class="admin-actions">
          <select data-action="status" data-id="${complaint.id}">
            ${STATUS_OPTIONS.map(
              (status) =>
                `<option value="${status}" ${complaint.status === status ? "selected" : ""}>${status}</option>`
            ).join("")}
          </select>
          <button class="btn btn-danger" data-action="delete" data-id="${complaint.id}">
            Delete
          </button>
        </div>
      </div>
    `
    )
    .join("");
}

function rerender() {
  renderSession();
  renderFeed();
  renderAdminPanel();
}

function handleSignup() {
  const username = sanitize(el.authUsername.value);
  const password = sanitize(el.authPassword.value);

  if (username.length < 3 || password.length < 5) {
    setFeedback(el.authMessage, "Username or password is too short.", true);
    return;
  }
  if (state.users.some((user) => user.username.toLowerCase() === username.toLowerCase())) {
    setFeedback(el.authMessage, "Username already exists.", true);
    return;
  }

  const user = {
    id: uid("user"),
    username,
    password,
    role: "user",
    createdAt: new Date().toISOString(),
  };
  state.users.push(user);
  state.currentUser = user;
  persistAll();
  setFeedback(el.authMessage, "Signup successful. You are now logged in.");
  rerender();
}

function handleLogin() {
  const username = sanitize(el.authUsername.value);
  const password = sanitize(el.authPassword.value);
  const user = state.users.find(
    (candidate) =>
      candidate.username.toLowerCase() === username.toLowerCase() &&
      candidate.password === password
  );

  if (!user) {
    setFeedback(el.authMessage, "Invalid username or password.", true);
    return;
  }

  state.currentUser = user;
  persistAll();
  setFeedback(el.authMessage, "Login successful.");
  rerender();
}

function handleLogout() {
  state.currentUser = null;
  persistAll();
  setFeedback(el.authMessage, "Logged out successfully.");
  rerender();
}

async function handleComplaintSubmit(event) {
  event.preventDefault();

  const postingCheck = canCurrentUserPost();
  if (!postingCheck.ok) {
    setFeedback(el.complaintMessage, postingCheck.message, true);
    return;
  }

  const title = sanitize(el.complaintTitle.value);
  const description = sanitize(el.complaintDescription.value);
  const category = sanitize(el.complaintCategory.value);
  const location = sanitize(el.complaintLocation.value);
  const imageFile = el.complaintImage.files?.[0];

  if (!title || !description || !category || !location) {
    setFeedback(el.complaintMessage, "All required fields must be filled.", true);
    return;
  }

  try {
    const imageDataUrl = await readImageAsDataUrl(imageFile);
    const complaint = {
      id: uid("complaint"),
      title,
      description,
      category,
      location,
      imageDataUrl,
      status: "Submitted",
      upvotes: 0,
      reports: 0,
      createdAt: new Date().toISOString(),
      createdBy: state.currentUser.id,
      username: state.currentUser.username,
    };
    state.complaints.push(complaint);
    registerPostForCurrentUser();
    persistAll();
    el.complaintForm.reset();
    setFeedback(el.complaintMessage, "Complaint submitted successfully.");
    rerender();
  } catch (error) {
    setFeedback(el.complaintMessage, error.message, true);
  }
}

function ensureVoteRegistryForComplaint(complaintId) {
  if (!state.voteRegistry[complaintId]) {
    state.voteRegistry[complaintId] = {};
  }
}

function handleVote(complaintId, direction) {
  if (!state.currentUser) {
    setFeedback(el.complaintMessage, "Please login to vote.", true);
    return;
  }
  const complaint = state.complaints.find((entry) => entry.id === complaintId);
  if (!complaint) return;

  ensureVoteRegistryForComplaint(complaintId);
  const userId = state.currentUser.id;
  const existing = state.voteRegistry[complaintId][userId] || 0;
  if (existing === direction) {
    setFeedback(el.complaintMessage, "Duplicate vote blocked.");
    return;
  }

  complaint.upvotes -= existing;
  complaint.upvotes += direction;
  state.voteRegistry[complaintId][userId] = direction;
  persistAll();
  rerender();
}

function handleReport(complaintId) {
  if (!state.currentUser) {
    setFeedback(el.complaintMessage, "Please login to report complaints.", true);
    return;
  }
  const complaint = state.complaints.find((entry) => entry.id === complaintId);
  if (!complaint) return;

  if (!state.reportRegistry[complaintId]) {
    state.reportRegistry[complaintId] = {};
  }
  const userId = state.currentUser.id;
  if (state.reportRegistry[complaintId][userId]) {
    setFeedback(el.complaintMessage, "You already reported this complaint.");
    return;
  }
  state.reportRegistry[complaintId][userId] = Date.now();
  complaint.reports = (complaint.reports || 0) + 1;
  persistAll();
  setFeedback(el.complaintMessage, "Complaint reported.");
  rerender();
}

function handleAdminStatusChange(complaintId, newStatus) {
  if (state.currentUser?.role !== "admin") return;
  const complaint = state.complaints.find((entry) => entry.id === complaintId);
  if (!complaint || !STATUS_OPTIONS.includes(newStatus)) return;
  complaint.status = newStatus;
  persistAll();
  rerender();
}

function handleAdminDelete(complaintId) {
  if (state.currentUser?.role !== "admin") return;
  state.complaints = state.complaints.filter((entry) => entry.id !== complaintId);
  delete state.voteRegistry[complaintId];
  delete state.reportRegistry[complaintId];
  persistAll();
  rerender();
}

function bindEvents() {
  el.signupBtn.addEventListener("click", handleSignup);
  el.loginBtn.addEventListener("click", handleLogin);
  el.logoutBtn.addEventListener("click", handleLogout);
  el.complaintForm.addEventListener("submit", handleComplaintSubmit);

  el.feed.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const action = button.getAttribute("data-action");
    const complaintId = button.getAttribute("data-id");
    if (!complaintId) return;

    if (action === "upvote") handleVote(complaintId, 1);
    if (action === "downvote") handleVote(complaintId, -1);
    if (action === "report") handleReport(complaintId);
  });

  el.adminList.addEventListener("change", (event) => {
    const select = event.target.closest('select[data-action="status"]');
    if (!select) return;
    handleAdminStatusChange(select.getAttribute("data-id"), select.value);
  });

  el.adminList.addEventListener("click", (event) => {
    const button = event.target.closest('button[data-action="delete"]');
    if (!button) return;
    handleAdminDelete(button.getAttribute("data-id"));
  });
}

function init() {
  ensureSeedData();
  bindEvents();
  rerender();
}

init();
