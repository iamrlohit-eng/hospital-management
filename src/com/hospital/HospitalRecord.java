package com.hospital;

// Simple generic, fixed-capacity record storage backed by an array.
public class HospitalRecord<T> {
    private final Object[] records;
    private int size;

    public HospitalRecord(int capacity) {
        records = new Object[capacity];
    }

    public void add(T record) throws HospitalCapacityFullException {
        if (size >= records.length) {
            throw new HospitalCapacityFullException(
                    "The record capacity of " + records.length + " has been reached."
            );
        }

        records[size] = record;
        size++;
    }

    @SuppressWarnings("unchecked")
    public T get(int index) {
        if (index < 0 || index >= size) {
            throw new IndexOutOfBoundsException("Record index is out of range.");
        }

        return (T) records[index];
    }

    public int size() {
        return size;
    }

    public void clear() {
        for (int i = 0; i < size; i++) {
            records[i] = null;
        }
        size = 0;
    }
}
