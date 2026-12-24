(() => {
  const storageKey = "careflow-hospital-management-demo-data-v1";
  const wards = [
    { name: "GENERAL", dailyCharge: 1500, capacity: 20 },
    { name: "ICU", dailyCharge: 8000, capacity: 5 },
    { name: "PRIVATE", dailyCharge: 5000, capacity: 10 },
    { name: "EMERGENCY", dailyCharge: 3000, capacity: 8 }
  ];
  const defaultDoctors = [
    { id: 1, name: "Asha Mehta", age: 38, specialization: "General", fee: 800, available: true },
    { id: 2, name: "Rohan Shah", age: 45, specialization: "Cardiology", fee: 1500, available: true },
    { id: 3, name: "Maya Rao", age: 41, specialization: "Emergency", fee: 1200, available: true }
  ];

  function isGitHubPages() {
    return window.location.hostname === "github.io"
      || window.location.hostname.endsWith(".github.io");
  }

  function isLocalDevelopment() {
    const hostname = window.location.hostname;
    return (hostname === "localhost" || hostname === "127.0.0.1")
      && window.location.port !== "8080";
  }

  function requestUrl(path) {
    return isLocalDevelopment() ? `http://127.0.0.1:8080${path}` : path;
  }

  function saveState(state) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      throw new Error("Could not save demo data in this browser. Check its storage settings and available space.");
    }
  }

  function loadState() {
    let stored;
    try {
      stored = window.localStorage.getItem(storageKey);
    } catch (error) {
      throw new Error("Browser storage is unavailable. Enable local storage to use the hosted demo.");
    }
    if (stored === null) {
      const initialState = {
        doctors: defaultDoctors.map((doctor) => ({ ...doctor })),
        patients: [],
        nextPatientId: 1001,
        nextDoctorId: 4
      };
      saveState(initialState);
      return initialState;
    }

    let state;
    try {
      state = JSON.parse(stored);
    } catch (error) {
      throw new Error("Saved demo data is unreadable. Clear this site's browser storage to start again.");
    }
    if (!state || !Array.isArray(state.doctors) || !Array.isArray(state.patients)
        || !Number.isInteger(state.nextPatientId) || !Number.isInteger(state.nextDoctorId)) {
      throw new Error("Saved demo data is invalid. Clear this site's browser storage to start again.");
    }
    return state;
  }

  function patientJson(patient, state) {
    const doctor = state.doctors.find((record) => record.id === patient.doctorId);
    return {
      id: patient.id,
      name: patient.name,
      age: patient.age,
      ward: patient.ward,
      days: patient.days,
      admitted: patient.admitted,
      discharged: patient.discharged,
      doctor: doctor ? { name: doctor.name, fee: doctor.fee } : null
    };
  }

  function localRequest(path, options) {
    const method = options.method || "GET";
    const body = options.body ? JSON.parse(options.body) : {};
    const state = loadState();

    if (method === "GET" && path === "/api/patients") {
      return state.patients.map((patient) => patientJson(patient, state));
    }
    if (method === "GET" && path === "/api/doctors") {
      return state.doctors.map((doctor) => ({ ...doctor }));
    }
    if (method === "GET" && path === "/api/wards") {
      return wards.map((ward) => {
        const occupied = state.patients.filter((patient) =>
          patient.admitted && patient.ward === ward.name
        ).length;
        return { ...ward, occupied, availableBeds: ward.capacity - occupied };
      });
    }
    if (method === "POST" && path === "/api/patients") {
      const name = String(body.name || "").trim();
      const age = Number(body.age);
      if (!name || !Number.isInteger(age) || age < 0 || age > 120) {
        throw new Error("Invalid patient details");
      }
      if (state.patients.length >= 100) throw new Error("Patient capacity is full");
      const patient = {
        id: state.nextPatientId++,
        name,
        age,
        ward: null,
        days: 0,
        admitted: false,
        discharged: false,
        doctorId: null
      };
      state.patients.push(patient);
      saveState(state);
      return patientJson(patient, state);
    }
    if (method === "POST" && path === "/api/doctors") {
      const name = String(body.name || "").trim();
      const age = Number(body.age);
      const specialization = String(body.specialization || "").trim();
      const fee = Number(body.fee);
      if (!name || !Number.isInteger(age) || age < 0 || age > 120
          || !specialization || !Number.isFinite(fee) || fee < 0) {
        throw new Error("Invalid doctor details");
      }
      if (state.doctors.length >= 100) throw new Error("Doctor capacity is full");
      const doctor = {
        id: state.nextDoctorId++,
        name,
        age,
        specialization,
        fee,
        available: true
      };
      state.doctors.push(doctor);
      saveState(state);
      return { ...doctor };
    }

    const availabilityMatch = path.match(/^\/api\/doctors\/(\d+)\/availability$/);
    if (method === "POST" && availabilityMatch) {
      const doctor = state.doctors.find((record) => record.id === Number(availabilityMatch[1]));
      if (!doctor) throw new Error("Doctor not found");
      if (typeof body.available !== "boolean") {
        throw new Error("Availability must be true or false");
      }
      const hasActiveAssignment = state.patients.some((patient) =>
        patient.admitted && patient.doctorId === doctor.id
      );
      if (body.available && hasActiveAssignment) {
        throw new Error("A doctor with an admitted patient cannot be marked available");
      }
      doctor.available = body.available;
      saveState(state);
      return { ...doctor };
    }

    const patientMatch = path.match(/^\/api\/patients\/(\d+)\/(admit|discharge|assign|bill)$/);
    if (patientMatch) {
      const patient = state.patients.find((record) => record.id === Number(patientMatch[1]));
      if (!patient) throw new Error(`Patient ${patientMatch[1]} was not found.`);
      const action = patientMatch[2];

      if (action === "admit" && method === "POST") {
        if (patient.admitted || patient.discharged) {
          throw new Error("Patient cannot be admitted in the current state");
        }
        const wardName = String(body.ward || "").trim().toUpperCase();
        const ward = wards.find((record) => record.name === wardName);
        const days = Number(body.days);
        if (!ward) throw new Error("Invalid ward");
        if (!Number.isInteger(days) || days < 1 || days > 3650) {
          throw new Error("Stay must be from 1 to 3650 days");
        }
        const occupied = state.patients.filter((record) =>
          record.admitted && record.ward === ward.name
        ).length;
        if (occupied >= ward.capacity) throw new Error(`${ward.name} ward is full.`);
        patient.ward = ward.name;
        patient.days = days;
        patient.admitted = true;
        patient.discharged = false;
        saveState(state);
        return patientJson(patient, state);
      }

      if (action === "discharge" && method === "POST") {
        if (!patient.admitted) throw new Error("Patient is not currently admitted");
        patient.admitted = false;
        patient.discharged = true;
        const doctor = state.doctors.find((record) => record.id === patient.doctorId);
        if (doctor) doctor.available = true;
        saveState(state);
        return patientJson(patient, state);
      }

      if (action === "assign" && method === "POST") {
        if (!patient.admitted) throw new Error("Admit the patient before assigning a doctor");
        if (patient.doctorId !== null) return patientJson(patient, state);
        const doctor = state.doctors.find((record) => record.available);
        if (!doctor) throw new Error("No doctor is available.");
        patient.doctorId = doctor.id;
        doctor.available = false;
        saveState(state);
        return patientJson(patient, state);
      }

      if (action === "bill" && method === "GET") {
        if (!patient.ward) throw new Error("Admit the patient before generating a bill");
        const doctor = state.doctors.find((record) => record.id === patient.doctorId);
        if (!doctor) throw new Error("Assign a doctor first");
        const ward = wards.find((record) => record.name === patient.ward);
        const wardCharge = ward.dailyCharge * patient.days;
        const subtotal = wardCharge + doctor.fee;
        const tax = subtotal * 0.05;
        return {
          wardCharge: Number(wardCharge.toFixed(2)),
          doctorFee: Number(doctor.fee.toFixed(2)),
          subtotal: Number(subtotal.toFixed(2)),
          tax: Number(tax.toFixed(2)),
          total: Number((subtotal + tax).toFixed(2))
        };
      }
    }

    throw new Error("API route not found");
  }

  async function request(path, options) {
    if (isGitHubPages()) {
      return localRequest(path, options || {});
    }

    const url = requestUrl(path);
    let response;
    try {
      response = await fetch(url, options);
    } catch (error) {
      if (isLocalDevelopment()) {
        throw new Error(
          "Could not connect to the CareFlow Java server at http://127.0.0.1:8080. Start it with `java -cp out com.hospital.HospitalWebServer`."
        );
      }
      throw error;
    }

    let result;
    try {
      result = await response.json();
    } catch (error) {
      throw new Error(
        `The API at ${response.url} returned a non-JSON response (HTTP ${response.status}). Check that the Java backend is running and the API URL is correct.`
      );
    }
    if (!response.ok) {
      throw new Error((result && result.error) || "The request could not be completed.");
    }
    return result;
  }

  function post(path, body) {
    return request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  }

  window.HospitalAPI = {
    getPatients: () => request("/api/patients"),
    getDoctors: () => request("/api/doctors"),
    getWards: () => request("/api/wards"),
    addPatient: (patient) => post("/api/patients", patient),
    addDoctor: (doctor) => post("/api/doctors", doctor),
    admitPatient: (id, admission) => post(`/api/patients/${id}/admit`, admission),
    dischargePatient: (id) => post(`/api/patients/${id}/discharge`, {}),
    assignDoctor: (id) => post(`/api/patients/${id}/assign`, {}),
    setDoctorAvailability: (id, available) =>
      post(`/api/doctors/${id}/availability`, { available }),
    getBill: (id) => request(`/api/patients/${id}/bill`)
  };

  if (isGitHubPages()) {
    const notice = document.createElement("p");
    notice.className = "hm-alert";
    notice.setAttribute("role", "status");
    notice.textContent = "Demo mode: records are saved in this browser only and are not shared.";
    document.querySelector(".hm-main").prepend(notice);
  }
})();
