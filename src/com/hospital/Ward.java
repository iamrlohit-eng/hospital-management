package com.hospital;

// Each ward has a daily charge in INR.
public enum Ward {
    GENERAL(1500.00),
    ICU(8000.00),
    PRIVATE(5000.00),
    EMERGENCY(3000.00);

    private final double dailyCharge;

    Ward(double dailyCharge) {
        this.dailyCharge = dailyCharge;
    }

    public double getDailyCharge() {
        return dailyCharge;
    }
}
