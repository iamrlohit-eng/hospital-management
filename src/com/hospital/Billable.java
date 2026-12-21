package com.hospital;

public interface Billable {
    double calculateBill();

    default void printBillHeader() {
        System.out.println("\n========== PATIENT BILL ==========");
    }

    default double applyStandardTax(double subtotal) {
        return subtotal * 0.05;
    }
}
