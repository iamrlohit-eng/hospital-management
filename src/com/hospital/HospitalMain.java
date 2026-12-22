package com.hospital;

import java.util.Scanner;

public class HospitalMain {
    private static final int MAX_RECORDS = 100;

    private static final HospitalRecord<Patient> patients =
            new HospitalRecord<>(MAX_RECORDS);
    private static final HospitalRecord<Doctor> doctors =
            new HospitalRecord<>(MAX_RECORDS);
    private static final Scanner scanner = new Scanner(System.in);

    public static void main(String[] args) {
        boolean running = true;

        while (running) {
            printMenu();
            int choice = readInt("Enter your choice: ", 1, 5);

            try {
                switch (choice) {
                    case 1:
                        registerPatient();
                        break;
                    case 2:
                        registerDoctor();
                        break;
                    case 3:
                        assignDoctor();
                        break;
                    case 4:
                        billPatient();
                        break;
                    case 5:
                        running = false;
                        System.out.println("Exiting Hospital Patient Management.");
                        break;
                    default:
                        System.out.println("Invalid menu choice.");
                }
            } catch (HospitalCapacityFullException
                     | PatientNotFoundException
                     | DoctorNotAvailableException exception) {
                System.out.println("Operation failed: " + exception.getMessage());
            } finally {
                System.out.println();
            }
        }

        scanner.close();
    }

    private static void printMenu() {
        System.out.println("=== Hospital Patient Management ===");
        System.out.println("1. Register patient");
        System.out.println("2. Add doctor");
        System.out.println("3. Assign doctor to patient");
        System.out.println("4. Calculate patient bill");
        System.out.println("5. Exit");
    }

    private static void registerPatient() throws HospitalCapacityFullException {
        if (patients.size() >= MAX_RECORDS) {
            throw new HospitalCapacityFullException("Patient capacity is full.");
        }

        String name = readNonEmptyString("Enter patient name: ");
        int age = readInt("Enter patient age: ", 0, 120);

        System.out.println("Select a ward:");
        Ward[] wards = Ward.values();
        for (int i = 0; i < wards.length; i++) {
            System.out.printf(
                    "%d. %s (INR %.2f per day)%n",
                    i + 1,
                    wards[i],
                    wards[i].getDailyCharge()
            );
        }

        int wardChoice = readInt("Enter ward number: ", 1, wards.length);
        int stayDays = readInt("Enter number of stay days: ", 1, 3650);
        Ward selectedWard = wards[wardChoice - 1];
        if (countPatientsInWard(selectedWard) >= selectedWard.getBedCapacity()) {
            throw new HospitalCapacityFullException(selectedWard + " ward is full.");
        }
        int patientId = patients.size() + 1;

        Patient patient = new Patient(
                patientId,
                name,
                age,
                selectedWard,
                stayDays
        );
        patients.add(patient);

        System.out.println("Patient registered. Patient ID: " + patientId);
    }

    private static int countPatientsInWard(Ward ward) {
        int count = 0;
        for (int i = 0; i < patients.size(); i++) {
            if (patients.get(i).isAdmitted() && patients.get(i).getWard() == ward) {
                count++;
            }
        }
        return count;
    }

    private static void registerDoctor() throws HospitalCapacityFullException {
        if (doctors.size() >= MAX_RECORDS) {
            throw new HospitalCapacityFullException("Doctor capacity is full.");
        }

        String name = readNonEmptyString("Enter doctor name: ");
        int age = readInt("Enter doctor age: ", 0, 120);
        String specialization = readNonEmptyString("Enter specialization: ");
        double fee = readDouble("Enter consultation fee (INR): ", 0.0);
        int doctorId = doctors.size() + 1;

        Doctor doctor = new Doctor(doctorId, name, age, specialization, fee);
        doctors.add(doctor);

        System.out.println("Doctor added. Doctor ID: " + doctorId);
    }

    private static void assignDoctor()
            throws PatientNotFoundException, DoctorNotAvailableException {
        if (patients.size() == 0) {
            System.out.println("Register a patient before assigning a doctor.");
            return;
        }

        int patientId = readInt("Enter patient ID: ", 1, MAX_RECORDS);
        Patient patient = findPatientById(patientId);

        if (patient.getDoctor() != null) {
            System.out.println("This patient already has an assigned doctor.");
            return;
        }

        boolean anyAvailable = false;
        for (int i = 0; i < doctors.size(); i++) {
            Doctor doctor = doctors.get(i);
            if (doctor.isAvailable()) {
                doctor.displayDetails();
                anyAvailable = true;
            }
        }

        if (!anyAvailable) {
            System.out.println("There are no available doctors to assign.");
            return;
        }

        int doctorId = readInt("Enter the ID of an available doctor: ", 1, MAX_RECORDS);
        Doctor doctor = findDoctorById(doctorId);

        if (doctor == null || !doctor.isAvailable()) {
            throw new DoctorNotAvailableException(
                    "The selected doctor does not exist or is not available."
            );
        }

        patient.assignDoctor(doctor);
        doctor.markUnavailable();
        System.out.println(
                "Dr. " + doctor.getName()
                        + " assigned to patient " + patient.getName() + "."
        );
    }

    private static void billPatient() throws PatientNotFoundException {
        if (patients.size() == 0) {
            System.out.println("There are no registered patients to bill.");
            return;
        }

        int patientId = readInt("Enter patient ID: ", 1, MAX_RECORDS);
        Patient patient = findPatientById(patientId);

        patient.printBillHeader();
        System.out.println("Patient: " + patient.getName());
        System.out.println("Patient ID: " + patient.getId());
        System.out.println(
                "Ward: " + patient.getWard()
                        + " (" + patient.getStayDays() + " day(s))"
        );
        System.out.printf("Ward charges: INR %.2f%n", patient.getWardChargeTotal());

        if (patient.getDoctor() == null) {
            System.out.println("Doctor consultation: No doctor assigned");
        } else {
            System.out.println("Doctor: " + patient.getDoctor().getName());
            System.out.printf("Consultation fee: INR %.2f%n", patient.getDoctorCharge());
        }

        System.out.printf("Subtotal: INR %.2f%n", patient.getSubtotal());
        System.out.printf("Tax (5%%): INR %.2f%n", patient.getTax());
        System.out.printf("Total bill: INR %.2f%n", patient.calculateBill());
        System.out.println("===================================");
    }

    private static Patient findPatientById(int id) throws PatientNotFoundException {
        for (int i = 0; i < patients.size(); i++) {
            Patient patient = patients.get(i);
            if (patient.getId() == id) {
                return patient;
            }
        }

        throw new PatientNotFoundException("No patient found with ID " + id + ".");
    }

    private static Doctor findDoctorById(int id) {
        for (int i = 0; i < doctors.size(); i++) {
            Doctor doctor = doctors.get(i);
            if (doctor.getId() == id) {
                return doctor;
            }
        }

        return null;
    }

    private static String readNonEmptyString(String prompt) {
        while (true) {
            System.out.print(prompt);
            String value = scanner.nextLine().trim();

            if (!value.isEmpty()) {
                return value;
            }

            System.out.println("Please enter a value.");
        }
    }

    private static int readInt(String prompt, int minimum, int maximum) {
        while (true) {
            System.out.print(prompt);
            String input = scanner.nextLine().trim();

            try {
                int value = Integer.parseInt(input);
                if (value >= minimum && value <= maximum) {
                    return value;
                }
            } catch (NumberFormatException exception) {
                System.out.println(
                        "Enter a whole number from " + minimum + " to " + maximum + "."
                );
                continue;
            }

            System.out.println(
                    "Enter a whole number from " + minimum + " to " + maximum + "."
            );
        }
    }

    private static double readDouble(String prompt, double minimum) {
        while (true) {
            System.out.print(prompt);
            String input = scanner.nextLine().trim();

            try {
                double value = Double.parseDouble(input);
                if (!Double.isNaN(value)
                        && !Double.isInfinite(value)
                        && value >= minimum) {
                    return value;
                }
            } catch (NumberFormatException exception) {
                System.out.println(
                        "Enter a valid number greater than or equal to " + minimum + "."
                );
                continue;
            }

            System.out.println(
                    "Enter a valid number greater than or equal to " + minimum + "."
            );
        }
    }
}
