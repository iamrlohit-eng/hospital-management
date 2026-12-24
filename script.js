// Keep the app simple: change the visible section when the URL hash changes.
const views = document.querySelectorAll(".view");
const navLinks = document.querySelectorAll(".nav-link");
const menuButton = document.querySelector(".menu-button");
const navLinksBox = document.querySelector(".nav-links");
const appStartup = document.querySelector("#appStartup");
const heroBackgroundVideo = document.querySelector(".hero-background-video");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (appStartup) appStartup.classList.add("is-ready");

function updatePreviewPlayback() {
  if (!heroBackgroundVideo) return;
  if (reducedMotion.matches || document.querySelector("#home").hidden) {
    heroBackgroundVideo.pause();
    return;
  }

  heroBackgroundVideo.play().catch(() => {});
}

function showPage() {
  const page = window.location.hash.slice(1) || "home";
  let found = false;

  views.forEach((view) => {
    const active = view.id === page;
    view.classList.toggle("active", active);
    view.hidden = !active;
    if (active) found = true;
  });

  if (!found) {
    document.querySelector("#home").hidden = false;
    document.querySelector("#home").classList.add("active");
  }

  navLinks.forEach((link) => {
    link.classList.toggle("active", link.hash === "#" + page);
  });

  setMenuOpen(false);
  updatePreviewPlayback();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setMenuOpen(open) {
  navLinksBox.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

window.addEventListener("hashchange", showPage);
showPage();
reducedMotion.addEventListener("change", updatePreviewPlayback);

menuButton.addEventListener("click", () => {
  setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
});

navLinksBox.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenuOpen(false);
});

document.addEventListener("click", (event) => {
  if (!navLinksBox.contains(event.target) && !menuButton.contains(event.target)) {
    setMenuOpen(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setMenuOpen(false);
});

document.querySelectorAll(".faq-item button").forEach((button) => {
  button.addEventListener("click", () => {
    const item = button.closest(".faq-item");
    const open = item.classList.toggle("open");
    button.setAttribute("aria-expanded", String(open));
  });
});

const mediaDialog = document.querySelector("#mediaDialog");
const mediaDialogImage = document.querySelector("#mediaDialogImage");
const mediaDialogCaption = document.querySelector("#mediaDialogCaption");
const mediaDialogClose = document.querySelector("#mediaDialogClose");

if (mediaDialog && mediaDialogImage && mediaDialogCaption && mediaDialogClose) {
  document.querySelectorAll(".media-image-button").forEach((button) => {
    button.addEventListener("click", () => {
      const image = button.querySelector("img");
      const caption = button.closest(".media-card").querySelector("figcaption");
      mediaDialogImage.src = button.dataset.mediaSrc;
      mediaDialogImage.alt = button.dataset.mediaAlt;
      mediaDialogCaption.textContent = caption.textContent;
      mediaDialog.showModal();
    });
  });

  mediaDialogClose.addEventListener("click", () => mediaDialog.close());
  mediaDialog.addEventListener("click", (event) => {
    if (event.target === mediaDialog) mediaDialog.close();
  });
  mediaDialog.addEventListener("close", () => mediaDialogImage.removeAttribute("src"));
}

// Patient workspace
let patients = [];
let doctors = [];
let selectedPatientId = null;
const api = "http://localhost:8080";
const wardCharges = {
  GENERAL: 1500,
  PRIVATE: 5000,
  ICU: 8000,
  EMERGENCY: 3000
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const patientForm = document.querySelector("#patientForm");
const doctorForm = document.querySelector("#doctorForm");
const patientList = document.querySelector("#patientList");
const doctorList = document.querySelector("#doctorList");
const billOutput = document.querySelector("#billOutput");
const billStatus = document.querySelector("#billStatus");
const calculateButton = document.querySelector("#calculateBill");
const progressBar = document.querySelector("#progressBar");

function setFieldError(input, message) {
  const field = input.closest(".field");
  field.classList.toggle("invalid", Boolean(message));
  field.querySelector(".field-error").textContent = message;
}

function validatePatientForm() {
  const name = document.querySelector("#patientName");
  const age = document.querySelector("#patientAge");
  const days = document.querySelector("#stayDays");
  let valid = true;

  if (name.value.trim().length < 2) {
    setFieldError(name, "Enter at least 2 characters.");
    valid = false;
  } else setFieldError(name, "");

  const ageValue = Number(age.value);
  if (!age.value || ageValue < 0 || ageValue > 120) {
    setFieldError(age, "Enter an age from 0 to 120.");
    valid = false;
  } else setFieldError(age, "");

  const dayValue = Number(days.value);
  if (!days.value || dayValue < 1 || dayValue > 3650) {
    setFieldError(days, "Enter 1 to 3650 days.");
    valid = false;
  } else setFieldError(days, "");

  return valid;
}

patientForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!validatePatientForm()) return;

  const name = document.querySelector("#patientName").value.trim();
  const age = Number(document.querySelector("#patientAge").value);
  const ward = document.querySelector("#patientWard").value;
  const days = Number(document.querySelector("#stayDays").value);

  try {
    const response = await fetch(api + "/api/patients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, age, ward, days })
    });
    const patient = await response.json();
    if (!response.ok) throw new Error(patient.error || "Could not register patient.");

    await loadPatients();
    selectedPatientId = patient.id;
    renderBill(patient);
    progressBar.style.width = "100%";
    patientForm.reset();
    document.querySelector("#stayDays").value = "3";
    showToast("Patient registered", name + " was added as patient #" + patient.id + ".");
  } catch (error) {
    showToast("Registration failed", error.message);
  }
});

doctorForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const nameInput = document.querySelector("#doctorName");
  const ageInput = document.querySelector("#doctorAge");
  const specializationInput = document.querySelector("#doctorSpecialization");
  const feeInput = document.querySelector("#doctorFee");
  const name = nameInput.value.trim();
  const age = Number(ageInput.value);
  const specialization = specializationInput.value.trim();
  const fee = Number(feeInput.value);
  let valid = true;

  [
    [nameInput, name.length >= 2, "Enter at least 2 characters."],
    [ageInput, ageInput.value !== "" && age >= 0 && age <= 120, "Enter an age from 0 to 120."],
    [specializationInput, specialization.length > 0, "Enter a specialization."],
    [feeInput, feeInput.value !== "" && Number.isFinite(fee) && fee >= 0, "Enter a valid non-negative fee."]
  ].forEach(([input, isValid, message]) => {
    setFieldError(input, isValid ? "" : message);
    if (!isValid) valid = false;
  });

  if (!valid) return;

  try {
    const response = await fetch(api + "/api/doctors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, age, specialization, fee })
    });
    const doctor = await response.json();
    if (!response.ok) throw new Error(doctor.error || "Could not add doctor.");

    doctorForm.reset();
    await loadDoctors();
    showToast("Doctor added", doctor.name + " is available for assignment.");
  } catch (error) {
    showToast("Doctor registration failed", error.message);
  }
});

function renderPatients() {
  if (patients.length === 0) {
    patientList.innerHTML = '<div class="empty-state"><span class="empty-icon">+</span><p>No patients added yet</p></div>';
    progressBar.style.width = "0";
    return;
  }

  patientList.innerHTML = patients.map((patient) => `
    <div class="patient-row">
      <span class="patient-avatar">${escapeHtml(patient.name.charAt(0).toUpperCase())}</span>
      <div>
        <strong>${escapeHtml(patient.name)}</strong>
        <small>#${patient.id} · ${patient.ward} · ${patient.days} day(s)</small>
      </div>
      <button type="button" data-patient="${patient.id}">
        ${patient.doctor ? "Assigned" : "Assign"}
      </button>
    </div>
  `).join("");

  patientList.querySelectorAll("[data-patient]").forEach((button) => {
    button.addEventListener("click", () => {
      const patient = patients.find((item) => item.id === Number(button.dataset.patient));
      assignDoctor(patient, button);
    });
  });
}

function renderDoctors() {
  if (doctors.length === 0) {
    doctorList.innerHTML = '<p class="muted-copy">No doctors registered.</p>';
    return;
  }

  doctorList.innerHTML = doctors.map((doctor) => `
    <div class="doctor-row">
      <strong>${escapeHtml(doctor.name)}</strong>
      <small>${escapeHtml(doctor.specialization)} · INR ${Number(doctor.fee).toLocaleString()}</small>
      <span>${doctor.available ? "Available" : "Assigned"}</span>
    </div>
  `).join("");
}

async function loadPatients() {
  try {
    const response = await fetch(api + "/api/patients");
    if (!response.ok) throw new Error("Could not load patient records.");
    patients = await response.json();
    renderPatients();
  } catch (error) {
    showToast("Java server offline", "Start the Java server on port 8080.");
  }
}

async function loadDoctors() {
  try {
    const response = await fetch(api + "/api/doctors");
    if (!response.ok) throw new Error("Could not load doctor records.");
    doctors = await response.json();
    renderDoctors();
  } catch (error) {
    showToast("Doctor list unavailable", error.message);
  }
}

async function assignDoctor(patient, button) {
  if (patient.doctor) {
    selectedPatientId = patient.id;
    renderBill(patient);
    calculateButton.disabled = false;
    return;
  }

  try {
    const response = await fetch(api + "/api/patients/" + patient.id + "/assign", {
      method: "POST"
    });
    const updated = await response.json();
    if (!response.ok) throw new Error(updated.error || "Could not assign doctor.");

    await loadPatients();
    await loadDoctors();
    button.textContent = "Assigned";
    selectedPatientId = updated.id;
    renderBill(updated);
    calculateButton.disabled = false;
    showToast("Doctor assigned", updated.doctor.name + " was assigned to " + updated.name + ".");
  } catch (error) {
    showToast("Assignment failed", error.message);
  }
}

function renderBill(patient) {
  billStatus.textContent = patient.doctor ? "Ready" : "Doctor needed";
  billOutput.innerHTML = `
    <div class="bill-lines">
      <div class="bill-line"><span>Patient</span><strong>${escapeHtml(patient.name)}</strong></div>
      <div class="bill-line"><span>Ward (${patient.days} day(s))</span><strong>INR ${(wardCharges[patient.ward] * patient.days).toLocaleString()}</strong></div>
      <div class="bill-line"><span>Doctor</span><strong>${patient.doctor ? escapeHtml(patient.doctor.name) : "Not assigned"}</strong></div>
      ${patient.doctor ? `<div class="bill-line"><span>Consultation</span><strong>INR ${patient.doctor.fee.toLocaleString()}</strong></div>` : ""}
    </div>
  `;
  calculateButton.disabled = !patient.doctor;
}

calculateButton.addEventListener("click", async () => {
  const patient = patients.find((item) => item.id === selectedPatientId);
  if (!patient || !patient.doctor) return;

  calculateButton.textContent = "Calculating...";
  calculateButton.disabled = true;

  try {
    const response = await fetch(api + "/api/patients/" + patient.id + "/bill");
    const bill = await response.json();
    if (!response.ok) throw new Error(bill.error || "Could not calculate bill.");

    await new Promise((resolve) => setTimeout(resolve, 600));
    billOutput.innerHTML = `
      <div class="bill-lines">
        <div class="bill-line"><span>Ward charges</span><strong>INR ${Number(bill.wardCharge).toLocaleString()}</strong></div>
        <div class="bill-line"><span>Doctor fee</span><strong>INR ${Number(bill.doctorFee).toLocaleString()}</strong></div>
        <div class="bill-line"><span>Tax (5%)</span><strong>INR ${Number(bill.tax).toLocaleString()}</strong></div>
        <div class="bill-line total"><span>Total</span><strong>INR ${Number(bill.total).toLocaleString()}</strong></div>
      </div>
    `;
    billStatus.textContent = "Calculated";
    calculateButton.textContent = "Calculate bill";
    calculateButton.disabled = false;
    showToast("Bill calculated", "The total bill is INR " + Number(bill.total).toLocaleString() + ".");
  } catch (error) {
    calculateButton.textContent = "Calculate bill";
    calculateButton.disabled = false;
    showToast("Billing failed", error.message);
  }
});

document.querySelector("#clearRecords").addEventListener("click", async () => {
  try {
    const response = await fetch(api + "/api/reset", { method: "POST" });
    if (!response.ok) throw new Error("Could not reset workspace.");
    patients = [];
    await loadDoctors();
    selectedPatientId = null;
    renderPatients();
    billStatus.textContent = "Waiting";
    billOutput.innerHTML = "<p>Register a patient to calculate a bill.</p>";
    calculateButton.disabled = true;
    showToast("Workspace reset", "All demo records were cleared.");
  } catch (error) {
    showToast("Reset failed", error.message);
  }
});

// Feature tabs
const featureContent = {
  patients: {
    eyebrow: "Patient management",
    title: "Clean records from the start",
    text: "Add essential patient details once and keep them available for doctor assignment and billing.",
    label: "Show ID numbers",
    status: "Registered"
  },
  doctors: {
    eyebrow: "Doctor assignment",
    title: "Match care to availability",
    text: "See available doctors and assign the right specialist to each patient.",
    label: "Show availability",
    status: "Available"
  },
  wards: {
    eyebrow: "Ward overview",
    title: "Choose the right level of care",
    text: "Compare General, Private, ICU, and Emergency wards with clear daily rates.",
    label: "Show bed status",
    status: "Normal"
  },
  billing: {
    eyebrow: "Smart billing",
    title: "Make every total clear",
    text: "Combine ward days and consultation fees, then calculate tax without manual work.",
    label: "Include tax",
    status: "Calculated"
  }
};

document.querySelectorAll(".feature-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".feature-tab").forEach((item) => {
      item.classList.remove("active");
      item.setAttribute("aria-selected", "false");
    });
    tab.classList.add("active");
    tab.setAttribute("aria-selected", "true");

    const content = featureContent[tab.dataset.feature];
    document.querySelector("#featureDetail").innerHTML = `
      <div class="detail-copy">
        <span class="eyebrow">${content.eyebrow}</span>
        <h2>${content.title}</h2>
        <p>${content.text}</p>
        <label class="toggle-row">
          <span>${content.label}</span>
          <input type="checkbox" checked>
          <span class="toggle"></span>
        </label>
      </div>
      <div class="detail-visual">
        <div class="mini-row"><span>Patient ID</span><strong class="detail-id">#1001</strong></div>
        <div class="mini-row"><span>Status</span><strong class="green-text">${content.status}</strong></div>
        <div class="mini-row"><span>Updated</span><strong>Just now</strong></div>
      </div>
    `;

    const toggle = document.querySelector("#featureDetail input");
    toggle.addEventListener("change", () => {
      document.querySelector(".detail-id").style.opacity = toggle.checked ? "1" : "0";
    });
  });
});

// Initial toggle behavior
document.querySelector("#detailToggle").addEventListener("change", (event) => {
  document.querySelector("#detailId").style.opacity = event.target.checked ? "1" : "0";
});

// Pricing toggle
document.querySelectorAll(".billing-toggle button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".billing-toggle button").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    const period = button.dataset.period;

    document.querySelectorAll(".price").forEach((price) => {
      price.style.opacity = "0";
      price.style.transform = "translateY(5px)";
      setTimeout(() => {
        const value = price.dataset[period];
        price.textContent = Number(value).toLocaleString();
        price.style.opacity = "1";
        price.style.transform = "translateY(0)";
      }, 150);
    });
  });
});

// Contact form validation
const contactForm = document.querySelector("#contactForm");

contactForm.addEventListener("submit", (event) => {
  event.preventDefault();
  let valid = true;
  const fields = [
    { input: document.querySelector("#contactName"), test: (value) => value.trim().length >= 2, message: "Enter at least 2 characters." },
    { input: document.querySelector("#contactEmail"), test: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), message: "Enter a valid email address." },
    { input: document.querySelector("#organization"), test: (value) => value.trim().length >= 2, message: "Enter your organization name." },
    { input: document.querySelector("#message"), test: (value) => value.trim().length >= 10, message: "Enter at least 10 characters." }
  ];

  fields.forEach((field) => {
    const value = field.input.value;
    const message = field.test(value) ? "" : field.message;
    setFieldError(field.input, message);
    if (message) valid = false;
  });

  if (!valid) {
    showToast("Please check the form", "A few fields need your attention.");
    return;
  }

  contactForm.reset();
  showToast("Form validated", "This demo does not send or store contact requests.");
});

let toastTimer;
function showToast(title, message) {
  const toast = document.querySelector("#toast");
  const icon = document.querySelector("#toastIcon");
  const lowerTitle = title.toLowerCase();
  const kind = lowerTitle.includes("failed") || lowerTitle.includes("error")
    ? "error"
    : lowerTitle.includes("check") || lowerTitle.includes("offline") || lowerTitle.includes("unavailable")
      ? "warning"
      : "success";
  toast.dataset.kind = kind;
  icon.src = kind === "error"
    ? "assets/media/icon-2.svg"
    : kind === "warning"
      ? "assets/media/exclamation-mark-bba2dbca836cf311.svg"
      : "assets/media/icon.svg";
  document.querySelector("#toastTitle").textContent = title;
  document.querySelector("#toastMessage").textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3500);
}

loadPatients();
loadDoctors();
