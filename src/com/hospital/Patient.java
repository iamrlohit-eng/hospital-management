package com.hospital;

// Patient inherits common person details and implements billing.
public class Patient extends Person implements Billable {
    private Ward ward;
    private int stayDays;
    private Doctor doctor;
    private boolean admitted;
    private boolean discharged;

    public Patient(int id, String name, int age, Ward ward, int stayDays) {
        this(id, name, age);
        admit(ward, stayDays);
    }

    public Patient(int id, String name, int age) {
        super(id, name, age);
    }

    public Ward getWard() {
        return ward;
    }

    public int getStayDays() {
        return stayDays;
    }

    public boolean isAdmitted() {
        return admitted;
    }

    public boolean isDischarged() {
        return discharged;
    }

    public Doctor getDoctor() {
        return doctor;
    }

    public void admit(Ward ward, int stayDays) {
        this.ward = ward;
        this.stayDays = stayDays;
        this.admitted = true;
        this.discharged = false;
    }

    public void discharge() {
        admitted = false;
        discharged = true;
    }

    public void assignDoctor(Doctor doctor) {
        this.doctor = doctor;
    }

    public double getWardChargeTotal() {
        return ward == null ? 0.0 : ward.getDailyCharge() * stayDays;
    }

    public double getDoctorCharge() {
        return doctor == null ? 0.0 : doctor.getConsultationFee();
    }

    public double getSubtotal() {
        return getWardChargeTotal() + getDoctorCharge();
    }

    public double getTax() {
        return applyStandardTax(getSubtotal());
    }

    @Override
    public double calculateBill() {
        return getSubtotal() + getTax();
    }

    @Override
    public void displayDetails() {
        System.out.println(
                "Patient ID: " + getId()
                        + " | Name: " + getName()
                        + " | Age: " + getAge()
                        + " | Ward: " + (ward == null ? "Not admitted" : ward)
                        + (ward == null ? "" : " | Stay: " + stayDays + " day(s)")
                        + " | Status: " + (admitted ? "Admitted" : discharged ? "Discharged" : "Awaiting admission")
                        + " | Doctor: " + (doctor == null ? "Not assigned" : doctor.getName())
        );
    }
}
