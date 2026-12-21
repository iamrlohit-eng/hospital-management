package com.hospital;

// Patient inherits common person details and implements billing.
public class Patient extends Person implements Billable {
    private final Ward ward;
    private final int stayDays;
    private Doctor doctor;

    public Patient(int id, String name, int age, Ward ward, int stayDays) {
        super(id, name, age);
        this.ward = ward;
        this.stayDays = stayDays;
    }

    public Ward getWard() {
        return ward;
    }

    public int getStayDays() {
        return stayDays;
    }

    public Doctor getDoctor() {
        return doctor;
    }

    public void assignDoctor(Doctor doctor) {
        this.doctor = doctor;
    }

    public double getWardChargeTotal() {
        return ward.getDailyCharge() * stayDays;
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
                        + " | Ward: " + ward
                        + " | Stay: " + stayDays + " day(s)"
                        + " | Doctor: " + (doctor == null ? "Not assigned" : doctor.getName())
        );
    }
}
