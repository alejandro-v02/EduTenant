# EduTenant (Skolar)

Sistema de gestión escolar multi-tenant: varias instituciones comparten una misma aplicación y base de datos, con la información de cada una separada de las demás.

## Funcionalidades

| Rol | Qué puede hacer |
| --- | --- |
| Superadministrador | Crear instituciones junto con su coordinador inicial y consultar su resumen |
| Coordinador | Gestionar cursos, profesores, estudiantes, matrículas y los datos de su institución |
| Profesor | Tomar asistencia, registrar notas y publicar material en sus cursos |
| Estudiante | Consultar sus cursos, notas, asistencia y material |

Además: recuperación de contraseña por correo, avisos por correo y notificaciones dentro de la aplicación.

## Tecnologías

- **Backend:** NestJS, TypeORM, PostgreSQL, JWT y Resend.
- **Frontend:** React, Vite, TypeScript, React Router y Axios.

## Estructura

```
EduTenant/
├── Backend/    API REST (arquitectura hexagonal por módulo)
└── Frontend/   Aplicación web
```

## Puesta en marcha

Requisitos: Node.js 22.18 o posterior y Docker.

### 1. Backend

```bash
cd Backend
cp .env.example .env
docker compose up -d
npm ci
npm run migration:run
npm run start:dev
```

La API queda en `http://localhost:3000/api`. El superadministrador inicial se crea con `SUPERADMIN_EMAIL` y `SUPERADMIN_CLAVE` del archivo `.env`.

### 2. Frontend

En otra terminal:

```bash
cd Frontend
cp .env.example .env
npm ci
npm run dev
```

La aplicación queda en `http://localhost:5173`.

## Integración continua

Cada pull request y cada cambio en `main` ejecuta en GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

- **Backend:** formato, lint, tipos, compilación, pruebas unitarias y pruebas de extremo a extremo (con PostgreSQL).
- **Frontend:** lint, pruebas y compilación.

## Documentación

- [Hoja de ruta](ROADMAP.md): plan de trabajo por fases.
- [Backend](Backend/README.md): aislamiento entre instituciones, roles y endpoints.
- [Frontend](Frontend/README.md): desarrollo y validación.
