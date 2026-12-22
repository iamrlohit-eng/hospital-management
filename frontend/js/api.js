(() => {
  async function request(path, options) {
    const response = await fetch(path, options);
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "The request could not be completed.");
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
})();
