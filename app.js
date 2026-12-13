"use strict";

(() => {
  const REGIONS = [
    "Ahafo", "Ashanti", "Bono", "Bono East", "Central", "Eastern",
    "Greater Accra", "North East", "Northern", "Oti", "Savannah",
    "Upper East", "Upper West", "Volta", "Western", "Western North"
  ];
  const SERVICES = [
    { name: "Electricians", icon: "ϟ" },
    { name: "Plumbers", icon: "⌁" },
    { name: "Mechanics", icon: "⚙" },
    { name: "Carpenters", icon: "⌂" },
    { name: "Painters", icon: "◒" },
    { name: "Cleaners", icon: "✧" },
    { name: "Hairdressers", icon: "〰" },
    { name: "Phone and computer repairers", icon: "▣" },
    { name: "Tailors", icon: "⌑" },
    { name: "AC technicians", icon: "❄" }
  ];
  const WORKERS_KEY = "ghanahelp.workers.v1";
  const REVIEWS_KEY = "ghanahelp.reviews.v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const normalizeSearch = (value) => String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\b([a-z]+)s\b/g, "$1");
  const readStore = (key, fallback) => {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      console.error(`Could not read ${key} from local storage.`, error);
      return fallback;
    }
  };
  const writeStore = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Could not save ${key} to local storage.`, error);
      return false;
    }
  };
  let workers = readStore(WORKERS_KEY, []);
  let reviews = readStore(REVIEWS_KEY, {});
  if (!Array.isArray(workers)) workers = [];
  if (!reviews || typeof reviews !== "object" || Array.isArray(reviews)) reviews = {};

  function populateSelects() {
    const regionOptions = REGIONS.map((region) => `<option value="${escapeHTML(region)}">${escapeHTML(region)}</option>`).join("");
    $("#region-search").insertAdjacentHTML("beforeend", regionOptions);
    $("#region-filter").insertAdjacentHTML("beforeend", regionOptions);
    $("#register-region").insertAdjacentHTML("beforeend", regionOptions);
    $("#service-filter").insertAdjacentHTML("beforeend", SERVICES.map(({ name }) => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join(""));
    $("#register-service").insertAdjacentHTML("beforeend", SERVICES.map(({ name }) => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join(""));
    $("#current-year").textContent = new Date().getFullYear();
  }

  function renderCategories() {
    $("#category-grid").innerHTML = SERVICES.map(({ name, icon }) => `
      <button class="category-card" type="button" data-category="${escapeHTML(name)}">
        <span class="category-icon" aria-hidden="true">${escapeHTML(icon)}</span>
        <span class="category-name">${escapeHTML(name)}</span>
      </button>`).join("");
  }

  function averageRating(workerId) {
    const entries = Array.isArray(reviews[workerId]) ? reviews[workerId] : [];
    if (!entries.length) return "No reviews yet";
    const average = entries.reduce((sum, item) => sum + Number(item.rating || 0), 0) / entries.length;
    return `${average.toFixed(1)} ★ (${entries.length} ${entries.length === 1 ? "review" : "reviews"})`;
  }

  function renderWorkers() {
    const query = normalizeSearch($("#directory-search").value);
    const service = $("#service-filter").value;
    const region = $("#region-filter").value;
    const town = $("#town-filter").value.trim().toLowerCase();
    const filtered = workers.filter((worker) => {
      const matchesQuery = !query || [worker.name, worker.service, worker.town, worker.region, worker.description].some((value) => normalizeSearch(value).includes(query));
      return matchesQuery && (!service || worker.service === service) && (!region || worker.region === region) && (!town || String(worker.town || "").toLowerCase().includes(town));
    });

    if (!filtered.length) {
      const hasSearch = Boolean(query || service || region || town);
      $("#worker-grid").innerHTML = `
        <div class="empty-state">
          <span class="empty-icon" aria-hidden="true">${hasSearch ? "⌕" : "＋"}</span>
          <h3>${hasSearch ? "No workers found for that search" : "Be the first to join in your area"}</h3>
          <p>${hasSearch ? "Try another service, region, or town. New providers can add their profile to this directory." : "There are no worker profiles in this browser yet. Register a provider profile to get started. Profiles in this preview are saved only on this device."}</p>
          <button class="button button-gold" type="button" data-open-register>${hasSearch ? "Register a worker" : "Add the first profile"} <span aria-hidden="true">→</span></button>
        </div>`;
      return;
    }

    $("#worker-grid").innerHTML = filtered.map((worker) => {
      const status = worker.verified === true
        ? '<span class="worker-status verified">Verified</span>'
        : '<span class="worker-status">Unverified</span>';
      const image = worker.photo
        ? `<img class="worker-photo" src="${escapeHTML(worker.photo)}" alt="Profile photograph of ${escapeHTML(worker.name)}">`
        : `<span class="worker-photo worker-photo-fallback" aria-hidden="true">${escapeHTML(worker.name.slice(0, 1).toUpperCase())}</span>`;
      return `<article class="worker-card">
        <div class="worker-card-top">${image}<div class="worker-main"><div class="worker-name">${escapeHTML(worker.name)}</div><div class="worker-service">${escapeHTML(worker.service)}</div>${status}</div></div>
        <p class="worker-description">${escapeHTML(worker.description)}</p>
        <div class="worker-meta"><span>⌖ ${escapeHTML(worker.town)}, ${escapeHTML(worker.region)}</span><span class="worker-price">GHS ${Number(worker.charge).toFixed(2)}+</span></div>
        <div class="worker-meta"><span>${escapeHTML(averageRating(worker.id))}</span><span>${escapeHTML(worker.phone)}</span></div>
        <div class="worker-card-actions"><button class="button button-outline" type="button" data-profile="${escapeHTML(worker.id)}">View profile</button><a class="button button-whatsapp" href="${whatsappURL(worker.whatsapp, `Hello ${worker.name}, I found your profile on GhanaHelp and would like to request your ${worker.service} service. Please let me know your availability and confirm the final price.`)}" target="_blank" rel="noopener noreferrer">Request service ↗</a></div>
      </article>`;
    }).join("");
  }

  function whatsappURL(number, message) {
    const digits = String(number || "").replace(/\D/g, "");
    const international = digits.length === 10 && digits.startsWith("0")
      ? `233${digits.slice(1)}`
      : digits;
    return `https://wa.me/${international}?text=${encodeURIComponent(message)}`;
  }

  function openDialog(dialog) {
    if (dialog.open) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function showMessage(element, message, isError = false) {
    element.textContent = message;
    element.classList.add("is-visible");
    element.classList.toggle("is-error", isError);
  }

  function compressPhoto(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) {
        reject(new Error("Choose an image file for your profile photograph."));
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        reject(new Error("That image is larger than 5 MB. Choose a smaller image."));
        return;
      }
      const image = new Image();
      const objectURL = URL.createObjectURL(file);
      image.onload = () => {
        URL.revokeObjectURL(objectURL);
        const maxSize = 480;
        const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Your browser could not process that photograph. Try another image."));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      image.onerror = () => {
        URL.revokeObjectURL(objectURL);
        reject(new Error("This photograph could not be opened. Try a different image."));
      };
      image.src = objectURL;
    });
  }

  function renderProfile(workerId) {
    const worker = workers.find((item) => item.id === workerId);
    if (!worker) return;
    $("#profile-title").textContent = worker.name;
    const status = worker.verified === true
      ? '<span class="worker-status verified">Verified</span>'
      : '<span class="worker-status">Unverified</span>';
    const photo = worker.photo
      ? `<img class="worker-photo" src="${escapeHTML(worker.photo)}" alt="Profile photograph of ${escapeHTML(worker.name)}">`
      : `<span class="worker-photo worker-photo-fallback">${escapeHTML(worker.name.slice(0, 1).toUpperCase())}</span>`;
    const profileReviews = Array.isArray(reviews[workerId]) ? reviews[workerId] : [];
    const reviewHTML = profileReviews.length
      ? profileReviews.map((review) => `<article class="review-item"><strong>${escapeHTML(review.name || "GhanaHelp visitor")}</strong><span>${"★".repeat(Number(review.rating))}${"☆".repeat(5 - Number(review.rating))}</span><p>${escapeHTML(review.text)}</p></article>`).join("")
      : '<p class="section-intro">No reviews yet. Reviews are stored only in this browser.</p>';
    $("#profile-content").innerHTML = `
      <div class="profile-top">${photo}<div><div class="worker-name">${escapeHTML(worker.name)}</div><div class="worker-service">${escapeHTML(worker.service)}</div>${status}</div></div>
      <p class="profile-copy">${escapeHTML(worker.description)}</p>
      <div class="profile-information"><div>Location<b>${escapeHTML(worker.town)}, ${escapeHTML(worker.region)}</b></div><div>Starting charge<b>GHS ${Number(worker.charge).toFixed(2)}</b></div><div>Phone<b>${escapeHTML(worker.phone)}</b></div><div>Rating<b>${escapeHTML(averageRating(worker.id))}</b></div></div>
      <div class="review-area"><h3>Customer reviews</h3><div class="review-list">${reviewHTML}</div>
        <form class="review-form" data-review-form="${escapeHTML(worker.id)}">
          <label>Rating<select name="rating" required><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Poor</option><option value="1">1 — Bad</option></select></label>
          <label>Your review<input name="text" required maxlength="240" placeholder="Share your experience"></label>
          <button class="button button-outline" type="submit">Add review</button>
        </form>
        <p class="legal-notice">Reviews in this preview are not verified and are only visible in this browser. Do not rely on them as a safety check.</p>
      </div>
      <a class="button button-whatsapp profile-contact" href="${whatsappURL(worker.whatsapp, `Hello ${worker.name}, I found your profile on GhanaHelp and would like to request your ${worker.service} service. Please let me know your availability and confirm the final price.`)}" target="_blank" rel="noopener noreferrer">Request this service on WhatsApp ↗</a>`;
    openDialog($("#profile-dialog"));
  }

  function bindEvents() {
    const menuToggle = $(".menu-toggle");
    const nav = $("#primary-nav");
    menuToggle.addEventListener("click", () => {
      const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
      menuToggle.setAttribute("aria-expanded", String(!isOpen));
      menuToggle.setAttribute("aria-label", isOpen ? "Open menu" : "Close menu");
      nav.classList.toggle("is-open", !isOpen);
    });
    $$("a", nav).forEach((link) => link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open menu");
    }));

    document.addEventListener("click", (event) => {
      const registerButton = event.target.closest("[data-open-register]");
      if (registerButton) {
        $("#register-message").className = "form-full form-message";
        openDialog($("#register-dialog"));
      }
      const closeButton = event.target.closest("[data-close-dialog]");
      if (closeButton) closeButton.closest("dialog").close();
      const categoryButton = event.target.closest("[data-category]");
      if (categoryButton) {
        $("#service-filter").value = categoryButton.dataset.category;
        $("#directory-search").value = "";
        renderWorkers();
        $("#workers").scrollIntoView({ behavior: "smooth" });
      }
      const profileButton = event.target.closest("[data-profile]");
      if (profileButton) renderProfile(profileButton.dataset.profile);
    });

    $$(".modal").forEach((dialog) => dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    }));
    $("#search-form").addEventListener("submit", (event) => {
      event.preventDefault();
      $("#directory-search").value = $("#service-search").value.trim();
      $("#region-filter").value = $("#region-search").value;
      renderWorkers();
      $("#workers").scrollIntoView({ behavior: "smooth" });
    });
    ["directory-search", "service-filter", "region-filter", "town-filter"].forEach((id) => {
      $(`#${id}`).addEventListener("input", renderWorkers);
      $(`#${id}`).addEventListener("change", renderWorkers);
    });

    $("#register-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const message = $("#register-message");
      message.className = "form-full form-message";
      if (!form.reportValidity()) return;
      const formData = new FormData(form);
      const phone = String(formData.get("phone")).trim();
      const whatsapp = String(formData.get("whatsapp")).trim();
      const isGhanaNumber = (value) => {
        const digits = value.replace(/\D/g, "");
        return (digits.length === 10 && digits.startsWith("0")) || (digits.length === 12 && digits.startsWith("233"));
      };
      if (!isGhanaNumber(phone) || !isGhanaNumber(whatsapp)) {
        showMessage(message, "Enter a Ghana number in 0XX XXX XXXX or +233 XX XXX XXXX format.", true);
        return;
      }
      const submit = $('button[type="submit"]', form);
      submit.disabled = true;
      submit.textContent = "Saving profile…";
      try {
        const photo = await compressPhoto(formData.get("photo"));
        const worker = {
          id: `worker-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: String(formData.get("name")).trim(),
          phone,
          whatsapp,
          region: String(formData.get("region")),
          town: String(formData.get("town")).trim(),
          service: String(formData.get("service")),
          description: String(formData.get("description")).trim(),
          charge: Number(formData.get("charge")),
          photo,
          verified: false,
          createdAt: new Date().toISOString()
        };
        workers = [worker, ...workers];
        if (!writeStore(WORKERS_KEY, workers)) {
          workers = workers.filter((item) => item.id !== worker.id);
          throw new Error("Your browser could not save this profile. Free up browser storage and try again.");
        }
        form.reset();
        showMessage(message, "Your profile is saved in this browser and marked Unverified. In this preview, other people will not see it on their devices.");
        renderWorkers();
        setTimeout(() => {
          $("#register-dialog").close();
          $("#workers").scrollIntoView({ behavior: "smooth" });
        }, 1700);
      } catch (error) {
        showMessage(message, error.message || "Your profile could not be saved. Please try again.", true);
      } finally {
        submit.disabled = false;
        submit.textContent = "Save my profile";
      }
    });

    $("#profile-content").addEventListener("submit", (event) => {
      const form = event.target.closest("[data-review-form]");
      if (!form) return;
      event.preventDefault();
      const formData = new FormData(form);
      const workerId = form.dataset.reviewForm;
      const entry = {
        name: "GhanaHelp visitor",
        rating: Number(formData.get("rating")),
        text: String(formData.get("text")).trim(),
        createdAt: new Date().toISOString()
      };
      if (!entry.text || entry.rating < 1 || entry.rating > 5) return;
      reviews[workerId] = [...(Array.isArray(reviews[workerId]) ? reviews[workerId] : []), entry];
      if (!writeStore(REVIEWS_KEY, reviews)) {
        reviews[workerId].pop();
        showMessage(form, "Your review could not be saved in this browser.", true);
        return;
      }
      renderProfile(workerId);
      renderWorkers();
    });

    renderWorkers();
  }

  populateSelects();
  renderCategories();
  bindEvents();
})();
