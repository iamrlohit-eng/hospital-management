(() => {
  const form = document.querySelector("#billingForm");
  const patientSelect = document.querySelector("#billingPatient");
  const calculateButton = document.querySelector("#calculateBill");
  const printButton = document.querySelector("#printInvoice");
  const message = document.querySelector("#billingMessage");
  const invoice = document.querySelector("#invoiceContent");
  let patients = [];

  function showMessage(text, kind) {
    message.textContent = text;
    message.dataset.kind = kind || "";
  }

  function addInvoiceRow(label, value, total) {
    const row = document.createElement("div");
    row.className = total ? "hm-invoice-row hm-invoice-total" : "hm-invoice-row";
    const name = document.createElement("span");
    name.textContent = label;
    const amount = document.createElement("strong");
    amount.textContent = value;
    row.append(name, amount);
    invoice.append(row);
  }

  function renderPatientOptions() {
    patientSelect.replaceChildren();
    const eligible = patients.filter((patient) => patient.ward && patient.doctor);
    if (eligible.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "No patients with an assigned doctor";
      option.disabled = true;
      option.selected = true;
      patientSelect.append(option);
      calculateButton.disabled = true;
      return;
    }
    eligible.forEach((patient) => {
      const option = document.createElement("option");
      option.value = patient.id;
      option.textContent =
        `#${patient.id} · ${patient.name} · ${patient.ward} · ${patient.admitted ? "Admitted" : "Discharged"}`;
      patientSelect.append(option);
    });
    calculateButton.disabled = false;
  }

  async function loadPatients() {
    try {
      patients = await HospitalAPI.getPatients();
      renderPatientOptions();
    } catch (error) {
      showMessage(error.message, "error");
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const patient = patients.find((record) => record.id === Number(patientSelect.value));
    if (!patient) {
      showMessage("Select a patient with an assigned doctor.", "error");
      return;
    }

    calculateButton.disabled = true;
    showMessage("Calculating invoice…", "");
    try {
      const bill = await HospitalAPI.getBill(patient.id);
      invoice.replaceChildren();
      const summary = document.createElement("p");
      summary.className = "hm-muted";
      summary.textContent =
        `Patient #${patient.id} · ${patient.name} · ${patient.ward} ward · ${patient.days} day(s) · Dr. ${patient.doctor.name}`;
      invoice.append(summary);
      addInvoiceRow("Ward stay", `INR ${Number(bill.wardCharge).toLocaleString()}`);
      addInvoiceRow("Doctor consultation", `INR ${Number(bill.doctorFee).toLocaleString()}`);
      addInvoiceRow("Subtotal", `INR ${Number(bill.subtotal).toLocaleString()}`);
      addInvoiceRow("Tax (5%)", `INR ${Number(bill.tax).toLocaleString()}`);
      addInvoiceRow("Total", `INR ${Number(bill.total).toLocaleString()}`, true);
      showMessage("Invoice calculated.", "");
      printButton.disabled = false;
    } catch (error) {
      showMessage(error.message, "error");
      printButton.disabled = true;
    } finally {
      calculateButton.disabled = false;
    }
  });

  printButton.addEventListener("click", () => window.print());
  patientSelect.addEventListener("change", () => {
    invoice.replaceChildren();
    const hint = document.createElement("p");
    hint.className = "hm-muted";
    hint.textContent = "Calculate the bill to generate this patient's invoice.";
    invoice.append(hint);
    printButton.disabled = true;
    showMessage("", "");
  });

  loadPatients();
})();
