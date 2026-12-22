(() => {
  const form = document.querySelector("#patientForm");
  const message = document.querySelector("#patientMessage");
  const search = document.querySelector("#patientSearch");
  const searchMessage = document.querySelector("#searchMessage");
  const rows = document.querySelector("#patientRows");
  let patients = [];

  function showMessage(target, text, kind) {
    target.textContent = text;
    target.dataset.kind = kind || "";
  }

  function statusText(patient) {
    if (patient.admitted) return "Admitted";
    if (patient.discharged) return "Discharged";
    return "Awaiting admission";
  }

  function renderPatients() {
    const query = search.value.trim();
    const matches = query
      ? patients.filter((patient) => String(patient.id) === query)
      : patients;
    rows.replaceChildren();

    if (matches.length === 0) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 6;
      cell.className = "hm-empty";
      cell.textContent = query ? `No patient found with ID ${query}.` : "No patient records yet.";
      row.append(cell);
      rows.append(row);
      showMessage(searchMessage, query ? `Patient ID ${query} was not found.` : "", query ? "error" : "");
      return;
    }

    showMessage(searchMessage, "", "");
    matches.forEach((patient) => {
      const row = document.createElement("tr");
      [
        patient.id,
        patient.name,
        patient.age,
        patient.ward || "—",
        patient.doctor ? patient.doctor.name : "Not assigned",
        statusText(patient)
      ].forEach((value) => {
        const cell = document.createElement("td");
        cell.textContent = String(value);
        row.append(cell);
      });
      rows.append(row);
    });
  }

  async function loadPatients() {
    try {
      patients = await HospitalAPI.getPatients();
      renderPatients();
    } catch (error) {
      showMessage(message, error.message, "error");
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const patient = {
      name: String(formData.get("name")).trim(),
      age: Number(formData.get("age"))
    };
    try {
      const created = await HospitalAPI.addPatient(patient);
      form.reset();
      showMessage(message, `Patient registered. ID: ${created.id}`, "");
      await loadPatients();
    } catch (error) {
      showMessage(message, error.message, "error");
    }
  });

  search.addEventListener("input", renderPatients);
  loadPatients();
})();
