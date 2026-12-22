package com.hospital;

// Each ward has a daily charge in INR.
public enum Ward {
    GENERAL(1500.00, 20),
    ICU(8000.00, 5),
    PRIVATE(5000.00, 10),
    EMERGENCY(3000.00, 8);

    private final double dailyCharge;
    private final int bedCapacity;

    Ward(double dailyCharge, int bedCapacity) {
        this.dailyCharge = dailyCharge;
        this.bedCapacity = bedCapacity;
    }

    public double getDailyCharge() {
        return dailyCharge;
    }

    public int getBedCapacity() {
        return bedCapacity;
    }
}
