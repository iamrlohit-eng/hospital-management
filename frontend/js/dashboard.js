(() => {
  const message = document.querySelector("#dashboardMessage");

  function addCell(row, value) {
    const cell = document.createElement("td");
    cell.textContent = value;
    row.append(cell);
  }

  async function loadDashboard() {
    try {
      const [patients, doctors, wards] = await Promise.all([
        HospitalAPI.getPatients(),
        HospitalAPI.getDoctors(),
        HospitalAPI.getWards()
      ]);

      document.querySelector("#totalPatients").textContent = patients.length;
      document.querySelector("#availableBeds").textContent =
        wards.reduce((total, ward) => total + ward.availableBeds, 0);
      document.querySelector("#activeDoctors").textContent =
        doctors.filter((doctor) => doctor.available).length;

      const wardGrid = document.querySelector("#dashboardWards");
      wardGrid.replaceChildren();
      wards.forEach((ward) => {
        const card = document.createElement("article");
        card.className = "hm-card hm-ward-card";
        const title = document.createElement("h3");
        title.textContent = ward.name;
        const count = document.createElement("p");
        count.className = "hm-ward-count";
        count.textContent =
          `${ward.occupied} of ${ward.capacity} beds occupied · ${ward.availableBeds} available`;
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
        const bar = document.createElement("span");
        progress.append(bar);
        card.append(title, count, progress);
        wardGrid.append(card);
      });

      const table = document.querySelector("#dashboardPatients");
      table.replaceChildren();
      const recentPatients = patients.slice(-5).reverse();
      if (recentPatients.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 4;
        cell.className = "hm-empty";
        cell.textContent = "No patient records yet.";
        row.append(cell);
        table.append(row);
      } else {
        recentPatients.forEach((patient) => {
          const row = document.createElement("tr");
          addCell(row, patient.name);
          addCell(row, String(patient.id));
          addCell(row, patient.ward || "—");
          addCell(row, patient.admitted ? "Admitted" : patient.discharged ? "Discharged" : "Awaiting admission");
          table.append(row);
        });
      }
      message.textContent = "";
      message.dataset.kind = "";
    } catch (error) {
      message.textContent = error.message;
      message.dataset.kind = "error";
    }
  }

  loadDashboard();
})();
