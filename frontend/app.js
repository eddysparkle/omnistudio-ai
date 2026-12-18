/* =========================================================
OMNISTUDIO AI
Universal Creative Operating System
Frontend Application
Compatible with the existing index.html
========================================================= */

"use strict";

/* =========================================================
CONFIGURATION
========================================================= */

const OMNISTUDIO = {
name: "OMNISTUDIO AI",
version: "2.0.0",
tagline: "One Platform. Unlimited Possibilities.",
storage: {
projects: "omnistudio_projects",
preferences: "omnistudio_preferences"
}
};

const AppState = {
activePage: "Overview",
selectedCreationType: "Image",
projects: [],
isGenerating: false
};

/* =========================================================
DOM UTILITIES
========================================================= */

const DOM = {
get(selector, parent = document) {
return parent.querySelector(selector);
},

getAll(selector, parent = document) {
return Array.from(parent.querySelectorAll(selector));
}
};

/* =========================================================
STORAGE
========================================================= */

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

/* =========================================================
NOTIFICATIONS
========================================================= */

const Notifications = {
show(message, type = "info") {
let container = DOM.get("#notification-container");

if (!container) {
  container = document.createElement("div");
  container.id = "notification-container";
  container.className = "notification-container";
  document.body.appendChild(container);
}

const notification = document.createElement("div");
notification.className = `app-notification ${type}`;
notification.textContent = message;

container.appendChild(notification);

requestAnimationFrame(() => {
  notification.classList.add("show");
});

setTimeout(() => {
  notification.classList.remove("show");

  setTimeout(() => notification.remove(), 300);
}, 3500);

}
};

/* =========================================================
MOBILE NAVIGATION
========================================================= */

const Navigation = {
initialize() {
const menuButton = DOM.get("#menuButton");
const sidebar = DOM.get("#sidebar");

DOM.getAll(".nav-item[data-page], .studio-card[data-page], .upgrade-button[data-page]")
  .forEach(button => {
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

if (page === "Universal Creation") {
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

Notifications.show(
  `${page} is part of the OMNISTUDIO creative roadmap.`,
  "info"
);

}
};

/* =========================================================
CREATION WORKSPACE
========================================================= */

const CreationManager = {
initialize() {
const typeButtons = DOM.getAll(".creation-types button[data-type]");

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

},

selectType(type) {
AppState.selectedCreationType = type;

DOM.getAll(".creation-types button").forEach(button => {
  button.classList.toggle(
    "selected",
    button.dataset.type === type
  );
});

Notifications.show(`${type} creation selected.`, "success");

},

prepareCreation() {
const prompt = DOM.get("#creationPrompt");
const feedback = DOM.get("#promptFeedback");
const createButton = DOM.get("#createButton");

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

const project = {
  id: `project_${Date.now()}`,
  type: AppState.selectedCreationType,
  prompt: description,
  createdAt: new Date().toISOString(),
  status: "draft"
};

AppState.projects.unshift(project);

StorageManager.set(
  OMNISTUDIO.storage.projects,
  AppState.projects
);

if (feedback) {
  feedback.hidden = false;
  feedback.textContent =
    `${AppState.selectedCreationType} idea saved to your workspace. ` +
    "AI generation will become available when a generation provider is connected.";
}

if (createButton) {
  createButton.textContent = "Idea Saved ✓";

  setTimeout(() => {
    createButton.textContent = "Shape My Idea →";
  }, 2500);
}

ProjectsManager.render();

Notifications.show(
  "Your creative idea has been saved.",
  "success"
);

}
};

/* =========================================================
PROJECT MANAGEMENT
========================================================= */

const ProjectsManager = {
initialize() {
const stored = StorageManager.get(
OMNISTUDIO.storage.projects,
[]
);

AppState.projects = Array.isArray(stored) ? stored : [];

this.render();

},

render() {
const container = DOM.get(".projects-grid");

if (!container) return;

container.innerHTML = "";

if (!AppState.projects.length) {
  const empty = document.createElement("div");
  empty.className = "empty-projects";
  empty.textContent = "Your creative projects will appear here.";

  container.appendChild(empty);
  return;
}

AppState.projects.forEach(project => {
  const card = document.createElement("article");
  card.className = "project-item";

  const title = document.createElement("h4");
  title.textContent = `${project.type} Project`;

  const description = document.createElement("p");
  description.textContent = project.prompt;

  const status = document.createElement("span");
  status.className = "project-status";
  status.textContent = "Draft";

  card.append(title, description, status);
  container.appendChild(card);
});

}
};

/* =========================================================
CREATIVE STUDIO CARDS
========================================================= */

const StudioManager = {
initialize() {
DOM.getAll(".studio-card").forEach(card => {
card.addEventListener("keydown", event => {
if (event.key === "Enter" || event.key === " ") {
event.preventDefault();
card.click();
}
});
});
}
};

/* =========================================================
HEADER
========================================================= */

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

/* =========================================================
APPLICATION INITIALIZATION
========================================================= */

const App = {
initialize() {
if (document.documentElement.dataset.omniInitialized === "true") {
return;
}

document.documentElement.dataset.omniInitialized = "true";

Navigation.initialize();
CreationManager.initialize();
ProjectsManager.initialize();
StudioManager.initialize();
HeaderManager.initialize();

const year = DOM.get("#currentYear");

if (year) {
  year.textContent = new Date().getFullYear();
}

console.info(
  `${OMNISTUDIO.name} v${OMNISTUDIO.version} initialized.`
);

}
};

/* =========================================================
START APPLICATION
========================================================= */

if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", () => {
App.initialize();
});
} else {
App.initialize();
}
