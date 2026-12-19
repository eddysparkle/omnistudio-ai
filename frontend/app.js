/* ============================================================
   OMNISTUDIO AI
   Universal Creative Operating System
   Frontend Application
   Version: 3.0.1

   FEATURES
   - Existing navigation and workspace
   - Local project drafts
   - Wan 3.0 video generation
   - Founder-only test authorization
   - Video resolution and aspect ratio
   - Video duration controls
   - Generated video preview
   - Generation status and error handling

   SECURITY
   Founder key is never saved to localStorage,
   sessionStorage or source code.
============================================================ */

"use strict";

/* ============================================================
   CONFIGURATION
============================================================ */

const OMNISTUDIO = {
  name: "OMNISTUDIO AI",
  version: "3.0.1",
  tagline: "One Platform. Unlimited Possibilities.",

  api: {
    baseUrl: "https://omnistudio-ai.edialeeghonghon.workers.dev",
    generate: "/api/generate",
    health: "/api/health"
  },

  storage: {
    projects: "omnistudio_projects",
    preferences: "omnistudio_preferences"
  }
};

const AppState = {
  activePage: "Overview",
  selectedCreationType: "Image",
  projects: [],
  isGenerating: false,
  founderKey: "",
  generatedVideoUrl: null
};

/* ============================================================
   DOM UTILITIES
============================================================ */

const DOM = {
  get(selector, parent = document) {
    return parent.querySelector(selector);
  },

  getAll(selector, parent = document) {
    return Array.from(parent.querySelectorAll(selector));
  },

  create(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined) {
      element.textContent = text;
    }

    return element;
  }
};

/* ============================================================
   STORAGE
============================================================ */

const StorageManager = {
  get(key, fallback = null) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      console.error("Storage read error:", error);
      return fallback;
    }
  },

  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("Storage write error:", error);
      return false;
    }
  }
};

/* ============================================================
   NOTIFICATIONS
============================================================ */

const Notifications = {
  show(message, type = "info") {
    let container = DOM.get("#notification-container");

    if (!container) {
      container = DOM.create(
        "div",
        "notification-container"
      );

      container.id = "notification-container";
      document.body.appendChild(container);
    }

    const notification = DOM.create(
      "div",
      `app-notification ${type}`,
      message
    );

    container.appendChild(notification);

    requestAnimationFrame(() => {
      notification.classList.add("show");
    });

    setTimeout(() => {
      notification.classList.remove("show");

      setTimeout(() => notification.remove(), 300);
    }, 4000);
  }
};

/* ============================================================
   DYNAMIC WORKSPACE STYLES
============================================================ */

const WorkspaceStyles = {
  initialize() {
    if (DOM.get("#omni-dynamic-styles")) return;

    const style = document.createElement("style");
    style.id = "omni-dynamic-styles";

    style.textContent = `
      .omni-video-settings {
        margin: 20px 0;
        padding: 18px;
        border: 1px solid rgba(124,92,255,.25);
        border-radius: 14px;
        background: rgba(124,92,255,.045);
      }

      .omni-settings-title {
        font-weight: 700;
        margin-bottom: 14px;
      }

      .omni-settings-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 12px;
      }

      .omni-field {
        display: flex;
        flex-direction: column;
        gap: 7px;
      }

      .omni-field label {
        font-size: 12px;
        font-weight: 600;
        opacity: .8;
      }

      .omni-field input,
      .omni-field select {
        width: 100%;
        min-width: 0;
        padding: 12px;
        border: 1px solid rgba(140,140,160,.3);
        border-radius: 9px;
        background: #11131c;
        color: white;
        font: inherit;
      }

      .omni-security-note {
        margin-top: 12px;
        font-size: 12px;
        line-height: 1.6;
        opacity: .7;
      }

      .omni-result {
        margin-top: 20px;
        padding: 16px;
        border-radius: 13px;
        background: rgba(20,25,38,.9);
        border: 1px solid rgba(124,92,255,.3);
      }

      .omni-result video {
        display: block;
        width: 100%;
        max-height: 540px;
        margin-top: 12px;
        border-radius: 10px;
        background: #000;
      }

      .omni-result a {
        display: inline-block;
        margin-top: 12px;
        color: #a994ff;
        overflow-wrap: anywhere;
      }

      .omni-progress {
        margin-top: 14px;
        padding: 14px;
        border-radius: 10px;
        background: rgba(124,92,255,.09);
        line-height: 1.6;
      }

      .omni-error {
        color: #ff9292;
      }

      .omni-success {
        color: #7de5a8;
      }

      .omni-button-disabled {
        opacity: .55;
        pointer-events: none;
      }

      @media(max-width:650px) {
        .omni-settings-grid {
          grid-template-columns: 1fr;
        }
      }
    `;

    document.head.appendChild(style);
  }
};

/* ============================================================
   MOBILE NAVIGATION
============================================================ */

const Navigation = {
  initialize() {
    const menuButton = DOM.get("#menuButton");
    const sidebar = DOM.get("#sidebar");

    DOM.getAll(
      ".nav-item[data-page], .studio-card[data-page], .upgrade-button[data-page]"
    ).forEach(button => {
      button.addEventListener("click", () => {
        const page = button.dataset.page;

        if (page) {
          this.navigate(page);
        }
      });
    });

    if (!menuButton || !sidebar) {
      console.warn("Mobile navigation elements were not found.");
      return;
    }

    menuButton.setAttribute("aria-label", "Open navigation");
    menuButton.setAttribute("aria-expanded", "false");

    menuButton.addEventListener("click", event => {
      event.stopPropagation();
      this.toggleMobileMenu();
    });

    document.addEventListener("click", event => {
      const clickedSidebar = sidebar.contains(event.target);
      const clickedButton = menuButton.contains(event.target);

      if (!clickedSidebar && !clickedButton) {
        this.closeMobileMenu();
      }
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        this.closeMobileMenu();
      }
    });
  },

  toggleMobileMenu() {
    const sidebar = DOM.get("#sidebar");
    const button = DOM.get("#menuButton");

    if (!sidebar || !button) return;

    const opened = sidebar.classList.toggle("mobile-open");

    button.setAttribute("aria-expanded", String(opened));
    button.setAttribute(
      "aria-label",
      opened ? "Close navigation" : "Open navigation"
    );

    button.textContent = opened ? "✕" : "☰";
  },

  closeMobileMenu() {
    const sidebar = DOM.get("#sidebar");
    const button = DOM.get("#menuButton");

    if (sidebar) {
      sidebar.classList.remove("mobile-open");
    }

    if (button) {
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-label", "Open navigation");
      button.textContent = "☰";
    }
  },

  navigate(page) {
    AppState.activePage = page;

    const currentPage = DOM.get("#currentPage");

    if (currentPage) {
      currentPage.textContent = page;
    }

    DOM.getAll(".nav-item").forEach(item => {
      item.classList.toggle(
        "active",
        item.dataset.page === page
      );
    });

    this.closeMobileMenu();

    if (page === "Overview") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (
      page === "Universal Creation" ||
      page === "Video Studio"
    ) {
      if (page === "Video Studio") {
        CreationManager.selectType("Video");
      }

      DOM.get(".creation-panel")?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });

      return;
    }

    if (page === "My Projects") {
      DOM.get(".projects-section")?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
      return;
    }

    if (page === "Plans") {
      Notifications.show(
        "Plans and subscription options are being prepared.",
        "info"
      );
      return;
    }

    if (page === "Settings") {
      Notifications.show(
        "Settings panel is coming soon. Account and preference controls will live here.",
        "info"
      );
      return;
    }

    if (page === "Image Studio" || page === "3D Studio" || page === "Film Studio" ||
        page === "Character Studio" || page === "Voice Studio" || page === "Music Studio" ||
        page === "Model Arena") {
      Notifications.show(
        `${page} is on the OMNISTUDIO roadmap. Video Studio is live now — select Video and generate.`,
        "info"
      );
      // Still scroll to creation panel so the user can switch to Video immediately
      CreationManager.selectType("Video");
      DOM.get(".creation-panel")?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
      return;
    }

    Notifications.show(
      `${page} is part of the OMNISTUDIO creative roadmap.`,
      "info"
    );
  }
};

/* ============================================================
   VIDEO SETTINGS
============================================================ */

const VideoSettings = {
  initialize() {
    const panel = DOM.get(".creation-panel");

    if (!panel || DOM.get("#omniVideoSettings")) return;

    const section = DOM.create(
      "section",
      "omni-video-settings"
    );

    section.id = "omniVideoSettings";
    section.hidden = true;

    const title = DOM.create(
      "div",
      "omni-settings-title",
      "VIDEO GENERATION SETTINGS"
    );

    const grid = DOM.create(
      "div",
      "omni-settings-grid"
    );

    const resolution = this.createSelect(
      "omniResolution",
      "Resolution",
      [
        ["480P", "480P — Standard"],
        ["720P", "720P — HD"],
        ["1080P", "1080P — Full HD"]
      ]
    );

    const ratio = this.createSelect(
      "omniRatio",
      "Aspect Ratio",
      [
        ["adaptive", "Adaptive"],
        ["16:9", "16:9 — Landscape"],
        ["9:16", "9:16 — Vertical"],
        ["1:1", "1:1 — Square"],
        ["4:3", "4:3"],
        ["3:4", "3:4"]
      ]
    );

    const duration = this.createSelect(
      "omniDuration",
      "Duration",
      Array.from({ length: 15 }, (_, index) => {
        const seconds = index + 1;
        return [String(seconds), `${seconds} seconds`];
      })
    );

    duration.value = "5";

    grid.append(
      resolution.wrapper,
      ratio.wrapper,
      duration.wrapper
    );

    const keyWrapper = DOM.create("div", "omni-field");
    keyWrapper.style.marginTop = "16px";

    const keyLabel = DOM.create(
      "label",
      "",
      "Founder test key"
    );

    keyLabel.htmlFor = "omniFounderKey";

    const keyInput = document.createElement("input");
    keyInput.type = "password";
    keyInput.id = "omniFounderKey";
    keyInput.autocomplete = "off";
    keyInput.placeholder = "Enter your private test key";
    keyInput.spellcheck = false;

    keyWrapper.append(keyLabel, keyInput);

    const note = DOM.create(
      "p",
      "omni-security-note",
      "Temporary founder testing access. Your key is used only for this page session and is not saved to your browser storage or public source code. Never share it."
    );

    section.append(title, grid, keyWrapper, note);

    const controls = DOM.get(".creation-controls", panel);

    if (controls) {
      panel.insertBefore(section, controls);
    } else {
      panel.appendChild(section);
    }
  },

  createSelect(id, labelText, options) {
    const wrapper = DOM.create("div", "omni-field");

    const label = DOM.create("label", "", labelText);
    label.htmlFor = id;

    const select = document.createElement("select");
    select.id = id;

    options.forEach(([value, text]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      select.appendChild(option);
    });

    wrapper.append(label, select);

    return { wrapper, select };
  },

  show(visible) {
    const section = DOM.get("#omniVideoSettings");

    if (section) {
      section.hidden = !visible;
    }
  },

  getValues() {
    return {
      resolution: DOM.get("#omniResolution")?.value || "480P",
      ratio: DOM.get("#omniRatio")?.value || "adaptive",
      duration: Number(DOM.get("#omniDuration")?.value || 5)
    };
  },

  getFounderKey() {
    return DOM.get("#omniFounderKey")?.value.trim() || "";
  }
};

/* ============================================================
   GENERATION DISPLAY
============================================================ */

const GenerationDisplay = {
  initialize() {
    const panel = DOM.get(".creation-panel");

    if (!panel || DOM.get("#omniGenerationResult")) return;

    const result = DOM.create("div", "omni-result");
    result.id = "omniGenerationResult";
    result.hidden = true;

    panel.appendChild(result);
  },

  status(message, type = "progress") {
    const result = DOM.get("#omniGenerationResult");

    if (!result) return;

    result.hidden = false;
    result.innerHTML = "";

    const box = DOM.create(
      "div",
      type === "error"
        ? "omni-progress omni-error"
        : type === "success"
          ? "omni-progress omni-success"
          : "omni-progress",
      message
    );

    result.appendChild(box);
  },

  showVideo(videoUrl, settings) {
    const result = DOM.get("#omniGenerationResult");

    if (!result) return;

    result.hidden = false;
    result.innerHTML = "";

    const title = DOM.create(
      "div",
      "omni-settings-title",
      "Generated video"
    );

    const meta = DOM.create(
      "p",
      "omni-security-note",
      `${settings.resolution} · ${settings.ratio} · ${settings.duration}s`
    );

    const video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    video.src = videoUrl;

    const link = document.createElement("a");
    link.href = videoUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open or download generated video ↗";

    result.append(title, meta, video, link);
  }
};

/* ============================================================
   PROJECTS MANAGER
============================================================ */

const ProjectsManager = {
  initialize() {
    AppState.projects = StorageManager.get(
      OMNISTUDIO.storage.projects,
      []
    );

    this.render();
  },

  save(project) {
    AppState.projects.unshift(project);

    if (AppState.projects.length > 40) {
      AppState.projects = AppState.projects.slice(0, 40);
    }

    StorageManager.set(
      OMNISTUDIO.storage.projects,
      AppState.projects
    );

    this.render();
  },

  render() {
    const list = DOM.get("#projectsList") || DOM.get(".projects-list");

    if (!list) return;

    list.innerHTML = "";

    if (!AppState.projects.length) {
      const empty = DOM.create(
        "p",
        "omni-security-note",
        "No projects yet. Create your first idea above."
      );

      list.appendChild(empty);
      return;
    }

    AppState.projects.forEach(project => {
      const card = DOM.create("article", "project-card");

      const heading = DOM.create(
        "strong",
        "",
        project.type || "Project"
      );

      const prompt = DOM.create(
        "p",
        "",
        project.prompt || "No prompt"
      );

      const meta = DOM.create(
        "small",
        "",
        `${project.status || "Draft"} · ${new Date(
          project.createdAt || Date.now()
        ).toLocaleString()}`
      );

      card.append(heading, prompt, meta);

      if (project.videoUrl) {
        const link = document.createElement("a");
        link.href = project.videoUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "View generated video";
        card.appendChild(link);
      }

      list.appendChild(card);
    });
  }
};

/* ============================================================
   VIDEO GENERATION ENGINE
============================================================ */

const VideoGenerator = {
  async generate(prompt) {
    if (AppState.isGenerating) return;

    const founderKey = VideoSettings.getFounderKey();

    if (!founderKey) {
      Notifications.show(
        "Enter your founder test key before generating.",
        "warning"
      );

      DOM.get("#omniFounderKey")?.focus();
      return;
    }

    AppState.founderKey = founderKey;
    AppState.isGenerating = true;

    const button = DOM.get("#createButton");

    if (button) {
      button.disabled = true;
      button.textContent = "Generating video...";
      button.classList.add("omni-button-disabled");
    }

    GenerationDisplay.status(
      "Preparing your video request. Wan 3.0 generation may take some time."
    );

    const settings = VideoSettings.getValues();

    try {
      const response = await fetch(
        OMNISTUDIO.api.baseUrl + OMNISTUDIO.api.generate,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
            "X-Founder-Test-Key": founderKey
          },

          body: JSON.stringify({
            type: "video",
            prompt,
            resolution: settings.resolution,
            ratio: settings.ratio,
            duration: settings.duration
          })
        }
      );

      let result;

      try {
        result = await response.json();
      } catch {
        throw new Error(
          "The generation server returned an unreadable response."
        );
      }

      if (!response.ok || !result.success) {
        const message =
          result?.error?.message ||
          result?.message ||
          `Generation failed with HTTP ${response.status}.`;

        throw new Error(message);
      }

      const data = result.data || {};
      const videoUrl = data.videoUrl;

      if (!videoUrl) {
        throw new Error(
          "The server did not return a video URL."
        );
      }

      AppState.generatedVideoUrl = videoUrl;

      ProjectsManager.save({
        id: `video_${Date.now()}`,
        type: "Video",
        prompt,
        videoUrl,
        resolution: settings.resolution,
        ratio: settings.ratio,
        duration: settings.duration,
        createdAt: new Date().toISOString(),
        status: "Generated"
      });

      GenerationDisplay.showVideo(videoUrl, settings);

      Notifications.show(
        "Your video has been generated successfully!",
        "success"
      );

      return data;

    } catch (error) {
      console.error("Video generation error:", error);

      GenerationDisplay.status(
        error.message || "Video generation failed.",
        "error"
      );

      Notifications.show(
        error.message || "Video generation failed.",
        "error"
      );

    } finally {
      AppState.isGenerating = false;

      if (button) {
        button.disabled = false;
        button.classList.remove("omni-button-disabled");
        button.textContent = "Shape My Idea →";
      }
    }
  }
};

/* ============================================================
   CREATION WORKSPACE
============================================================ */

const CreationManager = {
  initialize() {
    VideoSettings.initialize();
    GenerationDisplay.initialize();

    const typeButtons = DOM.getAll(
      ".creation-types button[data-type]"
    );

    typeButtons.forEach(button => {
      button.addEventListener("click", () => {
        this.selectType(button.dataset.type);
      });
    });

    const createButton = DOM.get("#createButton");

    if (createButton) {
      createButton.addEventListener("click", () => {
        this.prepareCreation();
      });
    }

    const prompt = DOM.get("#creationPrompt");

    if (prompt) {
      prompt.addEventListener("input", () => {
        AppState.prompt = prompt.value;
      });
    }

    // Preserve the existing default selected type.
    this.selectType(AppState.selectedCreationType, false);
  },

  selectType(type, notify = true) {
    AppState.selectedCreationType = type;

    DOM.getAll(".creation-types button").forEach(button => {
      button.classList.toggle(
        "selected",
        button.dataset.type === type
      );
    });

    VideoSettings.show(
      String(type).toLowerCase() === "video"
    );

    if (notify) {
      Notifications.show(
        `${type} creation selected.`,
        "success"
      );
    }
  },

  async prepareCreation() {
    const prompt = DOM.get("#creationPrompt");
    const description = prompt?.value.trim() || "";

    if (!description) {
      Notifications.show(
        "Describe your creative idea before continuing.",
        "warning"
      );

      prompt?.focus();
      return;
    }

    if (AppState.isGenerating) return;

    AppState.prompt = description;

    if (
      String(AppState.selectedCreationType).toLowerCase() === "video"
    ) {
      await VideoGenerator.generate(description);
      return;
    }

    // Other generation engines are not connected yet — save as draft
    // and guide the user toward the live Video Studio.
    const project = {
      id: `project_${Date.now()}`,
      type: AppState.selectedCreationType,
      prompt: description,
      createdAt: new Date().toISOString(),
      status: "Draft"
    };

    ProjectsManager.save(project);

    const feedback = DOM.get("#promptFeedback");

    if (feedback) {
      feedback.hidden = false;
      feedback.textContent =
        `${AppState.selectedCreationType} idea saved as a draft. ` +
        "Only Video generation is live right now. Switch to Video to generate with Wan 3.0.";
    }

    Notifications.show(
      `${AppState.selectedCreationType} is not connected yet. Draft saved. Switch to Video to generate now.`,
      "info"
    );
  }
};

/* ============================================================
   CREATIVE STUDIO CARDS
============================================================ */

const StudioManager = {
  initialize() {
    DOM.getAll(".studio-card").forEach(card => {
      card.addEventListener("keydown", event => {
        if (
          event.key === "Enter" ||
          event.key === " "
        ) {
          event.preventDefault();
          card.click();
        }
      });
    });
  }
};

/* ============================================================
   HEADER
============================================================ */

const HeaderManager = {
  initialize() {
    const upgradeButton = DOM.get(".upgrade-button");

    if (upgradeButton) {
      upgradeButton.addEventListener("click", () => {
        Navigation.navigate("Plans");
      });
    }
  }
};

/* ============================================================
   APPLICATION INITIALIZATION
============================================================ */

const App = {
  initialize() {
    if (
      document.documentElement.dataset.omniInitialized === "true"
    ) {
      return;
    }

    document.documentElement.dataset.omniInitialized = "true";

    WorkspaceStyles.initialize();

    Navigation.initialize();
    ProjectsManager.initialize();
    StudioManager.initialize();
    HeaderManager.initialize();
    CreationManager.initialize();

    const year = DOM.get("#currentYear");

    if (year) {
      year.textContent = new Date().getFullYear();
    }

    console.info(
      `\( {OMNISTUDIO.name} v \){OMNISTUDIO.version} initialized.`
    );
  }
};

/* ============================================================
   START APPLICATION
============================================================ */

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    App.initialize();
  });
} else {
  App.initialize();
}
