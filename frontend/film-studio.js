/* ============================================================
   OMNISTUDIO AI — Film Studio (Phase 1)
   Multi-scene / multi-shot production UI
   Depends on: same origin as app.js, founder key field optional
   Version: 1.0.0
============================================================ */

"use strict";

const FilmStudio = {
  apiBase: "https://omnistudio-ai.edialeeghonghon.workers.dev",
  projectId: null,
  project: null,

  getFounderKey() {
    return (
      document.querySelector("#omniFounderKey")?.value?.trim() ||
      document.querySelector("#filmFounderKey")?.value?.trim() ||
      ""
    );
  },

  headers() {
    const key = this.getFounderKey();
    const h = { "Content-Type": "application/json" };
    if (key) h["X-Founder-Test-Key"] = key;
    return h;
  },

  async api(path, options = {}) {
    const res = await fetch(this.apiBase + path, {
      ...options,
      headers: { ...this.headers(), ...(options.headers || {}) }
    });
    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error("Invalid server response");
    }
    if (!res.ok || data.success === false) {
      const msg =
        data?.error?.message ||
        data?.message ||
        `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return data.data;
  },

  async createProject() {
    const title = document.querySelector("#filmTitle")?.value?.trim();
    const logline = document.querySelector("#filmLogline")?.value?.trim();
    const style = document.querySelector("#filmStyle")?.value?.trim();
    if (!title) {
      this.toast("Enter a film title.", "warning");
      return;
    }
    if (!this.getFounderKey()) {
      this.toast("Enter founder test key.", "warning");
      return;
    }
    try {
      const project = await this.api("/api/film/projects", {
        method: "POST",
        body: JSON.stringify({
          title,
          logline,
          style_bible: style
        })
      });
      this.projectId = project.id;
      this.toast("Film project created.", "success");
      await this.loadProject(project.id);
    } catch (e) {
      this.toast(e.message, "error");
    }
  },

  async autoBreakdown() {
    if (!this.projectId) {
      this.toast("Create a project first.", "warning");
      return;
    }
    try {
      const result = await this.api(
        `/api/film/projects/${this.projectId}/auto-breakdown`,
        { method: "POST", body: "{}" }
      );
      this.toast(
        `Created ${result.scenes_created} scenes with shots.`,
        "success"
      );
      await this.loadProject(this.projectId);
    } catch (e) {
      this.toast(e.message, "error");
    }
  },

  async loadProject(id) {
    try {
      const data = await this.api(`/api/film/projects/${id}`);
      this.project = data;
      this.projectId = id;
      this.render(data);
    } catch (e) {
      this.toast(e.message, "error");
    }
  },

  async generateShot(shotId) {
    if (!this.getFounderKey()) {
      this.toast("Enter founder test key.", "warning");
      return;
    }
    const btn = document.querySelector(`[data-gen-shot="${shotId}"]`);
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Generating…";
    }
    try {
      const result = await this.api(`/api/film/shots/${shotId}/generate`, {
        method: "POST",
        body: "{}"
      });
      this.toast("Shot generated.", "success");
      await this.loadProject(this.projectId);
      if (result.videoUrl) {
        this.preview(result.videoUrl);
      }
    } catch (e) {
      this.toast(e.message, "error");
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Generate shot";
      }
    }
  },

  preview(url) {
    const box = document.querySelector("#filmPreview");
    if (!box) return;
    box.hidden = false;
    box.innerHTML = "";
    const v = document.createElement("video");
    v.controls = true;
    v.playsInline = true;
    v.src = url;
    v.style.width = "100%";
    v.style.maxHeight = "420px";
    v.style.borderRadius = "12px";
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = "Open video ↗";
    box.append(v, a);
  },

  render(data) {
    const root = document.querySelector("#filmBoard");
    if (!root) return;
    root.innerHTML = "";

    const meta = document.createElement("div");
    meta.className = "film-meta";
    meta.innerHTML = `<strong>${escapeHtml(data.project.title)}</strong>
      <p>${escapeHtml(data.project.logline || "")}</p>
      <small>Status: ${escapeHtml(data.project.status)} · ID: ${escapeHtml(data.project.id)}</small>`;
    root.appendChild(meta);

    (data.scenes || []).forEach(scene => {
      const card = document.createElement("article");
      card.className = "film-scene-card";
      card.innerHTML = `<h3>Scene ${scene.scene_number}: ${escapeHtml(scene.title || "")}</h3>
        <p>${escapeHtml(scene.description || "")}</p>`;

      const shotsWrap = document.createElement("div");
      shotsWrap.className = "film-shots";

      (scene.shots || []).forEach(shot => {
        const row = document.createElement("div");
        row.className = "film-shot-row";
        row.innerHTML = `<div>
            <strong>Shot ${shot.shot_number}</strong>
            <span class="shot-status">${escapeHtml(shot.status)}</span>
            <p>${escapeHtml(shot.prompt || "")}</p>
          </div>`;

        if (shot.video_url) {
          const link = document.createElement("button");
          link.type = "button";
          link.textContent = "Play";
          link.onclick = () => this.preview(shot.video_url);
          row.appendChild(link);
        } else if (shot.status !== "processing") {
          const gen = document.createElement("button");
          gen.type = "button";
          gen.dataset.genShot = shot.id;
          gen.textContent = "Generate shot";
          gen.onclick = () => this.generateShot(shot.id);
          row.appendChild(gen);
        }

        if (shot.error_message) {
          const err = document.createElement("p");
          err.className = "film-error";
          err.textContent = shot.error_message;
          row.appendChild(err);
        }

        shotsWrap.appendChild(row);
      });

      card.appendChild(shotsWrap);
      root.appendChild(card);
    });
  },

  toast(message, type) {
    if (typeof Notifications !== "undefined" && Notifications.show) {
      Notifications.show(message, type);
      return;
    }
    alert(message);
  },

  initialize() {
    document.querySelector("#filmCreateBtn")?.addEventListener("click", () => {
      this.createProject();
    });
    document.querySelector("#filmBreakdownBtn")?.addEventListener("click", () => {
      this.autoBreakdown();
    });
  }
};

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => FilmStudio.initialize());
} else {
  FilmStudio.initialize();
}
'''
