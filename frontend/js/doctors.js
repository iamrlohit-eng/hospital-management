(() => {
  const doctorForm = document.querySelector("#doctorForm");
  const doctorMessage = document.querySelector("#doctorMessage");
  const assignmentForm = document.querySelector("#assignmentForm");
  const assignmentMessage = document.querySelector("#assignmentMessage");
  const assignmentPatient = document.querySelector("#assignmentPatient");
  const assignButton = document.querySelector("#assignButton");
  const doctorRows = document.querySelector("#doctorRows");
  let doctors = [];
  let patients = [];

  function showMessage(target, text, kind) {
    target.textContent = text;
    target.dataset.kind = kind || "";
  }

  function addCell(row, text) {
    const cell = document.createElement("td");
    cell.textContent = text;
    row.append(cell);
    return cell;
  }

  function renderDoctors() {
    doctorRows.replaceChildren();
    if (doctors.length === 0) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 6;
      cell.className = "hm-empty";
      cell.textContent = "No doctors registered.";
      row.append(cell);
      doctorRows.append(row);
      return;
    }

    doctors.forEach((doctor) => {
      const row = document.createElement("tr");
      addCell(row, String(doctor.id));
      addCell(row, doctor.name);
      addCell(row, doctor.specialization);
      addCell(row, `INR ${Number(doctor.fee).toLocaleString()}`);
      const statusCell = addCell(row, "");
      const status = document.createElement("span");
      status.className = doctor.available ? "hm-status hm-status-good" : "hm-status";
      status.textContent = doctor.available ? "Available" : "Unavailable";
      statusCell.append(status);
      const action = addCell(row, "");
      const button = document.createElement("button");
      button.className = "hm-button hm-button-secondary";
      button.type = "button";
      button.dataset.doctorId = doctor.id;
      button.dataset.nextAvailability = String(!doctor.available);
      button.textContent = doctor.available ? "Mark unavailable" : "Mark available";
      action.append(button);
      doctorRows.append(row);
    });
  }

  function renderAssignmentOptions() {
    assignmentPatient.replaceChildren();
    const pending = patients.filter((patient) =>
      patient.admitted && !patient.doctor
    );
    if (pending.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "No admitted patients need a doctor";
      option.disabled = true;
      option.selected = true;
      assignmentPatient.append(option);
      assignButton.disabled = true;
      return;
    }
    pending.forEach((patient) => {
      const option = document.createElement("option");
      option.value = patient.id;
      option.textContent = `#${patient.id} · ${patient.name} · ${patient.ward}`;
      assignmentPatient.append(option);
    });
    assignButton.disabled = !doctors.some((doctor) => doctor.available);
  }

  async function reload() {
    try {
      [doctors, patients] = await Promise.all([
        HospitalAPI.getDoctors(),
        HospitalAPI.getPatients()
      ]);
      renderDoctors();
      renderAssignmentOptions();
    } catch (error) {
      showMessage(doctorMessage, error.message, "error");
      showMessage(assignmentMessage, error.message, "error");
    }
  }

  doctorForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = new FormData(doctorForm);
    const doctor = {
      name: String(values.get("name")).trim(),
      age: Number(values.get("age")),
      specialization: String(values.get("specialization")).trim(),
      fee: Number(values.get("fee"))
    };
    try {
      const added = await HospitalAPI.addDoctor(doctor);
      doctorForm.reset();
      showMessage(doctorMessage, `${added.name} added and available for assignment.`, "");
      await reload();
    } catch (error) {
      showMessage(doctorMessage, error.message, "error");
    }
  });

  assignmentForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    assignButton.disabled = true;
    try {
      const patient = await HospitalAPI.assignDoctor(Number(assignmentPatient.value));
      showMessage(
        assignmentMessage,
        `${patient.doctor.name} assigned to ${patient.name}.`,
        ""
      );
      await reload();
    } catch (error) {
      showMessage(assignmentMessage, error.message, "error");
      await reload();
    }
  });

  doctorRows.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-doctor-id]");
    if (!button) return;
    button.disabled = true;
    try {
      const doctor = await HospitalAPI.setDoctorAvailability(
        Number(button.dataset.doctorId),
        button.dataset.nextAvailability === "true"
      );
      showMessage(
        doctorMessage,
        `${doctor.name} is now ${doctor.available ? "available" : "unavailable"}.`,
        ""
      );
      await reload();
    } catch (error) {
      showMessage(doctorMessage, error.message, "error");
      button.disabled = false;
    }
  });

  reload();
})();
