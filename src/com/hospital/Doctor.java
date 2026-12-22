package com.hospital;

// Doctor inherits the common person details from Person.
public class Doctor extends Person {
    private final String specialization;
    private final double consultationFee;
    private boolean available;

    public Doctor(int id, String name, int age, String specialization, double consultationFee) {
        super(id, name, age);
        this.specialization = specialization;
        this.consultationFee = consultationFee;
        this.available = true;
    }

    public String getSpecialization() {
        return specialization;
    }

    public double getConsultationFee() {
        return consultationFee;
    }

    public boolean isAvailable() {
        return available;
    }

    public void markUnavailable() {
        available = false;
    }

    public void setAvailable(boolean available) {
        this.available = available;
    }

    @Override
    public void displayDetails() {
        System.out.println(
                "Doctor ID: " + getId()
                        + " | Name: " + getName()
                        + " | Age: " + getAge()
                        + " | Specialization: " + specialization
                        + " | Consultation fee: INR " + consultationFee
                        + " | Available: " + (available ? "Yes" : "No")
        );
    }
}
