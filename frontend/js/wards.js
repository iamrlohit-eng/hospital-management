(() => {
  const form = document.querySelector("#admitForm");
  const message = document.querySelector("#wardMessage");
  const wardGrid = document.querySelector("#wardGrid");
  const wardSelect = document.querySelector("#admitWard");
  const patientSelect = document.querySelector("#admitPatient");
  const admittedRows = document.querySelector("#admittedRows");
  const admitButton = document.querySelector("#admitButton");
  let wards = [];
  let patients = [];

  function showMessage(text, kind) {
    message.textContent = text;
    message.dataset.kind = kind || "";
  }

  function makeCell(row, text) {
    const cell = document.createElement("td");
    cell.textContent = text;
    row.append(cell);
    return cell;
  }

  function renderWards() {
    wardGrid.replaceChildren();
    wardSelect.replaceChildren();
    wards.forEach((ward) => {
      const card = document.createElement("article");
      card.className = "hm-card hm-ward-card";
      const title = document.createElement("h3");
      title.textContent = ward.name;
      const count = document.createElement("p");
      count.className = "hm-ward-count";
      count.textContent = `${ward.occupied}/${ward.capacity} beds occupied · INR ${Number(ward.dailyCharge).toLocaleString()} per day`;
      const progress = document.createElement("div");
      progress.className = "hm-progress";
      progress.setAttribute("role", "progressbar");
      progress.setAttribute("aria-label", `${ward.name} ward occupancy`);
      progress.setAttribute("aria-valuemin", "0");
      progress.setAttribute("aria-valuemax", String(ward.capacity));
      progress.setAttribute("aria-valuenow", String(ward.occupied));
      progress.style.setProperty(
        "--progress",
        `${ward.capacity ? (ward.occupied / ward.capacity) * 100 : 0}%`
      );
      progress.append(document.createElement("span"));
      card.append(title, count, progress);
      if (ward.availableBeds === 0) {
        const full = document.createElement("p");
        full.className = "hm-alert";
        full.dataset.kind = "error";
        full.textContent = "This ward is at full capacity.";
        card.append(full);
      }
      wardGrid.append(card);

      const option = document.createElement("option");
      option.value = ward.name;
      option.textContent = `${ward.name} · ${ward.availableBeds} bed(s) available`;
      option.disabled = ward.availableBeds === 0;
      wardSelect.append(option);
    });
    admitButton.disabled = wards.length === 0 || wards.every((ward) => ward.availableBeds === 0);
  }

  function renderPatientOptions() {
    patientSelect.replaceChildren();
    const pending = patients.filter((patient) => !patient.admitted && !patient.discharged);
    if (pending.length === 0) {
      const empty = document.createElement("option");
      empty.value = "";
      empty.textContent = "No patients awaiting admission";
      empty.disabled = true;
      empty.selected = true;
      patientSelect.append(empty);
      admitButton.disabled = true;
      return;
    }
    pending.forEach((patient) => {
      const option = document.createElement("option");
      option.value = patient.id;
      option.textContent = `#${patient.id} · ${patient.name}`;
      patientSelect.append(option);
    });
    admitButton.disabled = wards.length === 0 || wards.every((ward) => ward.availableBeds === 0);
  }

  function renderAdmissions() {
    admittedRows.replaceChildren();
    const admitted = patients.filter((patient) => patient.admitted);
    if (admitted.length === 0) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 6;
      cell.className = "hm-empty";
      cell.textContent = "No patients are currently admitted.";
      row.append(cell);
      admittedRows.append(row);
      return;
    }

    admitted.forEach((patient) => {
      const row = document.createElement("tr");
      makeCell(row, patient.name);
      makeCell(row, String(patient.id));
      makeCell(row, patient.ward);
      makeCell(row, `${patient.days} day(s)`);
      makeCell(row, patient.doctor ? patient.doctor.name : "Not assigned");
      const actionCell = document.createElement("td");
      const button = document.createElement("button");
      button.className = "hm-button hm-button-danger";
      button.type = "button";
      button.textContent = "Discharge";
      button.dataset.patientId = patient.id;
      actionCell.append(button);
      row.append(actionCell);
      admittedRows.append(row);
    });
  }

  async function reload() {
    try {
      [wards, patients] = await Promise.all([
        HospitalAPI.getWards(),
        HospitalAPI.getPatients()
      ]);
      renderWards();
      renderPatientOptions();
      renderAdmissions();
    } catch (error) {
      showMessage(error.message, "error");
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const patientId = Number(patientSelect.value);
    const ward = wardSelect.value;
    const days = Number(document.querySelector("#stayDays").value);
    try {
      const patient = await HospitalAPI.admitPatient(patientId, { ward, days });
      showMessage(`${patient.name} admitted to ${patient.ward}.`, "");
      await reload();
    } catch (error) {
      showMessage(error.message, "error");
      await reload();
    }
  });

  admittedRows.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-patient-id]");
    if (!button) return;
    button.disabled = true;
    try {
      const patient = await HospitalAPI.dischargePatient(Number(button.dataset.patientId));
      showMessage(`${patient.name} discharged. The ward bed and assigned doctor are now available.`, "");
      await reload();
    } catch (error) {
      showMessage(error.message, "error");
      button.disabled = false;
    }
  });

  reload();
})();
