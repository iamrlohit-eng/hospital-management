package com.hospital;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

public class HospitalWebServer {
    private static final int PORT = 8080;
    private static final int MAX_RECORDS = 100;
    private static final HospitalRecord<Patient> patients = new HospitalRecord<>(MAX_RECORDS);
    private static final HospitalRecord<Doctor> doctors = new HospitalRecord<>(MAX_RECORDS);
    private static final Path webFolder = findWebFolder();

    public static void main(String[] args)
            throws IOException, HospitalCapacityFullException {
        resetDoctors();

        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", PORT), 0);
        server.createContext("/", HospitalWebServer::handleRequest);
        server.setExecutor(null);
        server.start();

        System.out.println("CareFlow is running at http://localhost:" + PORT);
    }

    private static void handleRequest(HttpExchange exchange) throws IOException {
        String method = exchange.getRequestMethod();
        String path = exchange.getRequestURI().getPath();

        if ("OPTIONS".equals(method)) {
            addHeaders(exchange);
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
            return;
        }

        try {
            if (path.startsWith("/api/")) {
                handleApi(exchange, method, path);
            } else {
                serveFile(exchange, path);
            }
        } catch (PatientNotFoundException exception) {
            sendJson(exchange, 404, "{\"error\":\"" + escapeJson(exception.getMessage()) + "\"}");
        } catch (DoctorNotAvailableException | HospitalCapacityFullException exception) {
            sendJson(exchange, 409, "{\"error\":\"" + escapeJson(exception.getMessage()) + "\"}");
        } catch (Exception exception) {
            sendJson(exchange, 500, "{\"error\":\"" + escapeJson(exception.getMessage()) + "\"}");
        }
    }

    private static void handleApi(HttpExchange exchange, String method, String path)
            throws IOException, HospitalCapacityFullException,
            PatientNotFoundException, DoctorNotAvailableException {
        if (path.equals("/api/wards") && "GET".equals(method)) {
            sendJson(exchange, 200, wardsJson());
            return;
        }

        if (path.equals("/api/patients") && "GET".equals(method)) {
            sendJson(exchange, 200, patientsJson());
            return;
        }

        if (path.equals("/api/doctors") && "GET".equals(method)) {
            sendJson(exchange, 200, doctorsJson());
            return;
        }

        if (path.equals("/api/doctors") && "POST".equals(method)) {
            String body = readBody(exchange);
            String name = getJsonString(body, "name");
            int age = getJsonInt(body, "age");
            String specialization = getJsonString(body, "specialization");
            double fee = getJsonDouble(body, "fee");

            if (name.isBlank() || age < 0 || age > 120
                    || specialization.isBlank()
                    || Double.isNaN(fee) || Double.isInfinite(fee) || fee < 0) {
                sendJson(exchange, 400, "{\"error\":\"Invalid doctor details\"}");
                return;
            }
            if (doctors.size() >= MAX_RECORDS) {
                sendJson(exchange, 400, "{\"error\":\"Doctor capacity is full\"}");
                return;
            }

            Doctor doctor = new Doctor(
                    doctors.size() + 1, name, age, specialization, fee
            );
            doctors.add(doctor);
            sendJson(exchange, 201, doctorJson(doctor));
            return;
        }

        if (path.matches("/api/doctors/\\d+/availability") && "POST".equals(method)) {
            Doctor doctor = findDoctor(getId(path));
            if (doctor == null) {
                sendJson(exchange, 404, "{\"error\":\"Doctor not found\"}");
                return;
            }

            Boolean available = getJsonBoolean(readBody(exchange), "available");
            if (available == null) {
                sendJson(exchange, 400, "{\"error\":\"Availability must be true or false\"}");
                return;
            }
            if (available && hasActiveAssignment(doctor)) {
                sendJson(exchange, 409,
                        "{\"error\":\"A doctor with an admitted patient cannot be marked available\"}");
                return;
            }

            doctor.setAvailable(available);
            sendJson(exchange, 200, doctorJson(doctor));
            return;
        }

        if (path.equals("/api/patients") && "POST".equals(method)) {
            String body = readBody(exchange);
            String name = getJsonString(body, "name");
            int age = getJsonInt(body, "age");
            int days = getJsonInt(body, "days");
            String wardText = getJsonString(body, "ward").trim().toUpperCase();

            if (name.isBlank() || age < 0 || age > 120
                    || (!wardText.isBlank() && (days < 1 || days > 3650))) {
                sendJson(exchange, 400, "{\"error\":\"Invalid patient details\","
                        + "\"name\":\"" + escapeJson(name) + "\","
                        + "\"age\":" + age + ","
                        + "\"days\":" + days + "}");
                return;
            }
            if (patients.size() >= MAX_RECORDS) {
                sendJson(exchange, 400, "{\"error\":\"Patient capacity is full\"}");
                return;
            }

            Patient patient = new Patient(patients.size() + 1001, name, age);
            if (!wardText.isBlank()) {
                Ward ward;
                try {
                    ward = Ward.valueOf(wardText);
                } catch (IllegalArgumentException exception) {
                    sendJson(exchange, 400, "{\"error\":\"Invalid ward\"}");
                    return;
                }
                ensureWardHasBed(ward);
                patient.admit(ward, days);
            }
            patients.add(patient);
            sendJson(exchange, 201, patientJson(patient));
            return;
        }

        if (path.matches("/api/patients/\\d+/admit") && "POST".equals(method)) {
            Patient patient = findPatient(getId(path));
            if (patient.isAdmitted() || patient.isDischarged()) {
                sendJson(exchange, 409, "{\"error\":\"Patient cannot be admitted in the current state\"}");
                return;
            }

            String body = readBody(exchange);
            String wardText = getJsonString(body, "ward").trim().toUpperCase();
            int days = getJsonInt(body, "days");
            Ward ward;
            try {
                ward = Ward.valueOf(wardText);
            } catch (IllegalArgumentException exception) {
                sendJson(exchange, 400, "{\"error\":\"Invalid ward\"}");
                return;
            }
            if (days < 1 || days > 3650) {
                sendJson(exchange, 400, "{\"error\":\"Stay must be from 1 to 3650 days\"}");
                return;
            }

            ensureWardHasBed(ward);
            patient.admit(ward, days);
            sendJson(exchange, 200, patientJson(patient));
            return;
        }

        if (path.matches("/api/patients/\\d+/discharge") && "POST".equals(method)) {
            Patient patient = findPatient(getId(path));
            if (!patient.isAdmitted()) {
                sendJson(exchange, 409, "{\"error\":\"Patient is not currently admitted\"}");
                return;
            }

            patient.discharge();
            if (patient.getDoctor() != null) {
                patient.getDoctor().setAvailable(true);
            }
            sendJson(exchange, 200, patientJson(patient));
            return;
        }

        if (path.equals("/api/reset") && "POST".equals(method)) {
            patients.clear();
            doctors.clear();
            resetDoctors();
            sendJson(exchange, 200, "{\"ok\":true}");
            return;
        }

        if (path.matches("/api/patients/\\d+/assign") && "POST".equals(method)) {
            Patient patient = findPatient(getId(path));
            if (!patient.isAdmitted()) {
                sendJson(exchange, 409, "{\"error\":\"Admit the patient before assigning a doctor\"}");
                return;
            }
            if (patient.getDoctor() != null) {
                sendJson(exchange, 200, patientJson(patient));
                return;
            }

            Doctor availableDoctor = null;
            for (int i = 0; i < doctors.size(); i++) {
                Doctor doctor = doctors.get(i);
                if (doctor.isAvailable()) {
                    availableDoctor = doctor;
                    break;
                }
            }
            if (availableDoctor == null) {
                throw new DoctorNotAvailableException("No doctor is available.");
            }

            patient.assignDoctor(availableDoctor);
            availableDoctor.markUnavailable();
            sendJson(exchange, 200, patientJson(patient));
            return;
        }

        if (path.matches("/api/patients/\\d+/bill") && "GET".equals(method)) {
            Patient patient = findPatient(getId(path));
            if (patient.getWard() == null) {
                sendJson(exchange, 409, "{\"error\":\"Admit the patient before generating a bill\"}");
                return;
            }
            if (patient.getDoctor() == null) {
                sendJson(exchange, 400, "{\"error\":\"Assign a doctor first\"}");
                return;
            }
            sendJson(exchange, 200, billJson(patient));
            return;
        }

        sendJson(exchange, 404, "{\"error\":\"API route not found\"}");
    }

    private static void serveFile(HttpExchange exchange, String path) throws IOException {
        if (path.equals("/")) {
            path = "/index.html";
        }
        if (path.contains("..")) {
            sendText(exchange, 404, "Not found");
            return;
        }

        Path file = webFolder.resolve(path.substring(1)).normalize();
        if (!file.startsWith(webFolder) || !Files.isRegularFile(file)) {
            sendText(exchange, 404, "Not found");
            return;
        }

        String lower = path.toLowerCase();
        String contentType = "application/octet-stream";
        if (lower.endsWith(".html")) contentType = "text/html; charset=UTF-8";
        if (lower.endsWith(".css")) contentType = "text/css; charset=UTF-8";
        if (lower.endsWith(".js")) contentType = "application/javascript; charset=UTF-8";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) contentType = "image/jpeg";
        if (lower.endsWith(".png")) contentType = "image/png";
        if (lower.endsWith(".webp")) contentType = "image/webp";
        if (lower.endsWith(".mp4")) contentType = "video/mp4";
        if (lower.endsWith(".svg")) contentType = "image/svg+xml";

        exchange.getResponseHeaders().set("Content-Type", contentType);
        byte[] bytes = Files.readAllBytes(file);
        exchange.sendResponseHeaders(200, bytes.length);
        try (OutputStream output = exchange.getResponseBody()) {
            output.write(bytes);
        }
    }

    private static Path findWebFolder() {
        for (Path folder = Path.of("").toAbsolutePath(); folder != null; folder = folder.getParent()) {
            if (Files.isRegularFile(folder.resolve("index.html"))) {
                return folder;
            }
        }
        return Path.of("").toAbsolutePath();
    }

    private static void resetDoctors() {
        doctors.clear();
        try {
            doctors.add(new Doctor(1, "Asha Mehta", 38, "General", 800));
            doctors.add(new Doctor(2, "Rohan Shah", 45, "Cardiology", 1500));
            doctors.add(new Doctor(3, "Maya Rao", 41, "Emergency", 1200));
        } catch (HospitalCapacityFullException exception) {
            throw new IllegalStateException("Unable to add default doctors.", exception);
        }
    }

    private static Patient findPatient(int id) throws PatientNotFoundException {
        for (int i = 0; i < patients.size(); i++) {
            Patient patient = patients.get(i);
            if (patient.getId() == id) return patient;
        }
        throw new PatientNotFoundException("Patient " + id + " was not found.");
    }

    private static Doctor findDoctor(int id) {
        for (int i = 0; i < doctors.size(); i++) {
            Doctor doctor = doctors.get(i);
            if (doctor.getId() == id) return doctor;
        }
        return null;
    }

    private static int countPatientsInWard(Ward ward) {
        int count = 0;
        for (int i = 0; i < patients.size(); i++) {
            Patient patient = patients.get(i);
            if (patient.isAdmitted() && patient.getWard() == ward) count++;
        }
        return count;
    }

    private static void ensureWardHasBed(Ward ward) throws HospitalCapacityFullException {
        if (countPatientsInWard(ward) >= ward.getBedCapacity()) {
            throw new HospitalCapacityFullException(ward + " ward is full.");
        }
    }

    private static boolean hasActiveAssignment(Doctor doctor) {
        for (int i = 0; i < patients.size(); i++) {
            Patient patient = patients.get(i);
            if (patient.isAdmitted() && patient.getDoctor() == doctor) return true;
        }
        return false;
    }

    private static int getId(String path) {
        String[] parts = path.split("/");
        return Integer.parseInt(parts[3]);
    }

    private static String patientsJson() {
        StringBuilder json = new StringBuilder("[");
        for (int i = 0; i < patients.size(); i++) {
            if (i > 0) json.append(",");
            json.append(patientJson(patients.get(i)));
        }
        return json.append("]").toString();
    }

    private static String doctorsJson() {
        StringBuilder json = new StringBuilder("[");
        for (int i = 0; i < doctors.size(); i++) {
            if (i > 0) json.append(",");
            json.append(doctorJson(doctors.get(i)));
        }
        return json.append("]").toString();
    }

    private static String wardsJson() {
        StringBuilder json = new StringBuilder("[");
        Ward[] wards = Ward.values();
        for (int i = 0; i < wards.length; i++) {
            Ward ward = wards[i];
            if (i > 0) json.append(",");
            int occupied = countPatientsInWard(ward);
            json.append("{")
                    .append("\"name\":\"").append(ward.name()).append("\"")
                    .append(",\"dailyCharge\":").append(formatMoney(ward.getDailyCharge()))
                    .append(",\"capacity\":").append(ward.getBedCapacity())
                    .append(",\"occupied\":").append(occupied)
                    .append(",\"availableBeds\":").append(ward.getBedCapacity() - occupied)
                    .append("}");
        }
        return json.append("]").toString();
    }

    private static String doctorJson(Doctor doctor) {
        return "{"
                + "\"id\":" + doctor.getId()
                + ",\"name\":\"" + escapeJson(doctor.getName()) + "\""
                + ",\"age\":" + doctor.getAge()
                + ",\"specialization\":\"" + escapeJson(doctor.getSpecialization()) + "\""
                + ",\"fee\":" + formatMoney(doctor.getConsultationFee())
                + ",\"available\":" + doctor.isAvailable()
                + "}";
    }

    private static String patientJson(Patient patient) {
        String doctorName = patient.getDoctor() == null ? null : patient.getDoctor().getName();
        double doctorFee = patient.getDoctor() == null ? 0 : patient.getDoctor().getConsultationFee();
        return "{"
                + "\"id\":" + patient.getId()
                + ",\"name\":\"" + escapeJson(patient.getName()) + "\""
                + ",\"age\":" + patient.getAge()
                + ",\"ward\":" + (patient.getWard() == null
                        ? "null" : "\"" + patient.getWard().name() + "\"")
                + ",\"days\":" + patient.getStayDays()
                + ",\"admitted\":" + patient.isAdmitted()
                + ",\"discharged\":" + patient.isDischarged()
                + ",\"doctor\":" + (doctorName == null ? "null"
                : "{\"name\":\"" + escapeJson(doctorName) + "\",\"fee\":" + formatMoney(doctorFee) + "}")
                + "}";
    }

    private static String billJson(Patient patient) {
        return "{"
                + "\"wardCharge\":" + formatMoney(patient.getWardChargeTotal())
                + ",\"doctorFee\":" + formatMoney(patient.getDoctorCharge())
                + ",\"subtotal\":" + formatMoney(patient.getSubtotal())
                + ",\"tax\":" + formatMoney(patient.getTax())
                + ",\"total\":" + formatMoney(patient.calculateBill())
                + "}";
    }

    private static String formatMoney(double value) {
        return String.format(java.util.Locale.US, "%.2f", value);
    }

    private static String readBody(HttpExchange exchange) throws IOException {
        try (InputStream input = exchange.getRequestBody()) {
            return new String(input.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private static String getJsonString(String json, String key) {
        java.util.regex.Matcher matcher = java.util.regex.Pattern
                .compile("\"" + java.util.regex.Pattern.quote(key) + "\"\\s*:\\s*\"([^\"]*)\"")
                .matcher(json);
        if (matcher.find()) return matcher.group(1).replace("\\\"", "\"");

        java.util.regex.Matcher plainMatcher = java.util.regex.Pattern
                .compile("\"?" + java.util.regex.Pattern.quote(key) + "\"?\\s*:\\s*\"?([^,\"}]+)")
                .matcher(json);
        if (!plainMatcher.find()) return "";
        return plainMatcher.group(1).trim().replace("\"", "");
    }

    private static int getJsonInt(String json, String key) {
        try {
            java.util.regex.Matcher plainMatcher = java.util.regex.Pattern
                    .compile("\"?" + java.util.regex.Pattern.quote(key) + "\"?\\s*:\\s*(\\d+)")
                    .matcher(json);
            if (plainMatcher.find()) return Integer.parseInt(plainMatcher.group(1));

            String marker = "\"" + key + "\"";
            int keyIndex = json.indexOf(marker);
            if (keyIndex < 0) return -1;
            int colon = json.indexOf(":", keyIndex);
            int comma = json.indexOf(",", colon);
            int end = json.indexOf("}", colon);
            int stop = comma >= 0 && comma < end ? comma : end;
            return Integer.parseInt(json.substring(colon + 1, stop).trim());
        } catch (Exception exception) {
            return -1;
        }
    }

    private static double getJsonDouble(String json, String key) {
        try {
            java.util.regex.Matcher matcher = java.util.regex.Pattern
                    .compile("\"" + java.util.regex.Pattern.quote(key)
                            + "\"\\s*:\\s*(-?\\d+(?:\\.\\d+)?)")
                    .matcher(json);
            if (matcher.find()) return Double.parseDouble(matcher.group(1));
        } catch (NumberFormatException exception) {
            return Double.NaN;
        }
        return Double.NaN;
    }

    private static Boolean getJsonBoolean(String json, String key) {
        java.util.regex.Matcher matcher = java.util.regex.Pattern
                .compile("\"" + java.util.regex.Pattern.quote(key) + "\"\\s*:\\s*(true|false)",
                        java.util.regex.Pattern.CASE_INSENSITIVE)
                .matcher(json);
        if (!matcher.find()) return null;
        return Boolean.valueOf(matcher.group(1));
    }

    private static String escapeJson(String value) {
        if (value == null) return "";
        return value.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r");
    }

    private static void addHeaders(HttpExchange exchange) {
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
        exchange.getResponseHeaders().set("Cache-Control", "no-store");
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");
    }

    private static void sendJson(HttpExchange exchange, int status, String json) throws IOException {
        addHeaders(exchange);
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream output = exchange.getResponseBody()) {
            output.write(bytes);
        }
    }

    private static void sendText(HttpExchange exchange, int status, String text) throws IOException {
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "text/plain; charset=UTF-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream output = exchange.getResponseBody()) {
            output.write(bytes);
        }
    }
}
