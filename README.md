# CareFlow Hospital Management

CareFlow is a lightweight hospital management application with a Java backend and a browser-based dashboard. It helps organize patient records, doctor availability, ward admissions, and patient billing.

## Features

- Register and search patient records.
- Add doctors, track their availability, and assign doctors to admitted patients.
- Admit and discharge patients while tracking capacity in General, ICU, Private, and Emergency wards.
- Calculate bills from ward charges, consultation fees, and tax.
- View dashboard summaries for patients, beds, doctors, and recent admissions.
- Use the included command-line patient management program.

## Requirements

- Java Development Kit (JDK) 11 or later.
- A modern web browser.

## Run the web application

From the repository root, compile the Java sources and start the web server:

```bash
javac -d out src/com/hospital/*.java
java -cp out com.hospital.HospitalWebServer
```

Open [http://localhost:8080](http://localhost:8080) in your browser. The server hosts both the landing page and the management workspace.

If you preview the frontend with a local development server on another port, keep the Java server running; the dashboard will send its API requests to `http://127.0.0.1:8080`.

The web server keeps patient and doctor records in memory. Restarting it resets the records; the server starts with sample doctors.

When the frontend is hosted on GitHub Pages, it uses browser local storage because GitHub Pages cannot run the Java API. Demo records persist in that browser only and are not shared with other users or devices.

## Run the command-line application

Compile the sources as above, then run:

```bash
java -cp out com.hospital.HospitalMain
```

## Project structure

```text
.
├── assets/
│   ├── developers/         # Developer profile images
│   └── media/              # CareFlow photos, icons, and on-demand videos
├── frontend/
│   ├── css/                # Dashboard styles
│   ├── js/                 # Dashboard logic and API client
│   └── pages/              # Patients, doctors, wards, billing, developers
├── src/com/hospital/       # Java models, business logic, and web server
├── index.html              # CareFlow landing page
├── script.js               # Landing page interactions
└── style.css               # Landing page styles
```

## API overview

The Java web server serves JSON endpoints under `/api`:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/patients` | List patient records |
| `POST` | `/api/patients` | Register a patient |
| `GET` | `/api/doctors` | List doctors |
| `POST` | `/api/doctors` | Add a doctor |
| `POST` | `/api/doctors/{id}/availability` | Update doctor availability |
| `GET` | `/api/wards` | View ward capacities and occupancy |
| `POST` | `/api/patients/{id}/admit` | Admit a patient to a ward |
| `POST` | `/api/patients/{id}/discharge` | Discharge a patient |
| `POST` | `/api/patients/{id}/assign` | Assign an available doctor |
| `GET` | `/api/patients/{id}/bill` | Get a patient's bill |

## License

No license has been specified for this project.
