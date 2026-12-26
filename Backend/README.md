# EduTenant — Backend

Backend multi-tenant para gestión escolar. NestJS + TypeORM + PostgreSQL, arquitectura hexagonal por dominio.

## Aislamiento entre instituciones

Ningún endpoint (fuera de `/api/superadministrador/*`) acepta `institucionId` en el body o el query. El valor siempre se extrae del JWT del usuario autenticado mediante el decorator `@InstitucionActual()`, y cada consulta a la base de datos lo usa como filtro obligatorio. Además, `ValidationPipe` está configurado con `forbidNonWhitelisted: true`: si un cliente intenta enviar `institucionId` en un DTO que no lo declara, la petición se rechaza con 400 antes de llegar al controller.

## Puesta en marcha

```bash
# 1. Base de datos
docker compose up -d

# 2. Variables de entorno
cp .env.example .env   # y ajusta valores si hace falta

# 3. Dependencias
npm install

# 4. Crear o actualizar las tablas
npm run migration:run

# 5. Arrancar en desarrollo
npm run start:dev
```

`JWT_SECRETO` es obligatorio y debe tener al menos 32 caracteres; el archivo `.env.example` explica cómo generar uno. Si falta, la aplicación no arranca y lista qué variables corregir. Con `NODE_ENV=production` tampoco acepta el valor de ejemplo.

Desde un navegador, sólo puede llamar a la API el origen de `FRONTEND_URL`; para autorizar otros (por ejemplo, un sitio de pruebas) se listan en `CORS_ORIGENES`, separados por comas.

El inicio de sesión (`LIMITE_LOGIN`, 10 por minuto) y la recuperación de contraseña (`LIMITE_RECUPERACION`, 5 por minuto) limitan los intentos por cliente y responden `429` con la cabecera `Retry-After`. El cliente se identifica por su IP: detrás de un proxy inverso hay que configurar `trust proxy`, o todos los usuarios compartirían el mismo contador (se explicará en la guía de despliegue).

## Sesiones

El login entrega un token de acceso (cabecera `Authorization`) y una cookie `httpOnly` para renovarlo con `POST /api/autenticacion/refrescar`, sin volver a pedir la contraseña, durante `SESION_DIAS` (7). Cada renovación cambia la cookie; reutilizar una antigua cierra todas las sesiones del usuario. `POST /api/autenticacion/cerrar-sesion` la revoca, y cambiar o restablecer la contraseña invalida todos los tokens anteriores.

La API queda expuesta bajo el prefijo `/api` (ej. `http://localhost:3000/api/autenticacion/login`).

### Superadministrador inicial

No existe un endpoint público para crear el primer superadministrador (sería un hueco de seguridad). Si `SUPERADMIN_EMAIL` y `SUPERADMIN_CLAVE` están definidos en `.env`, ese usuario se crea automáticamente la primera vez que arranca la aplicación (ver `SembradorSuperadministrador`).

## Roles

| Rol | Alcance |
|---|---|
| `superadministrador` | Global, sin institución. Crea instituciones y su coordinador inicial. |
| `coordinador` | Administra su institución: cursos, profesores, estudiantes, matrículas. |
| `profesor` | Gestiona sus cursos: asistencia, notas, material. |
| `estudiante` | Consulta sus notas, asistencia, matrículas y material. |

## Módulos y endpoints principales

- `autenticacion` — `POST /api/autenticacion/login`
- `superadministrador` — `POST|GET /api/superadministrador/instituciones`, `GET|PATCH /api/superadministrador/instituciones/:id`, `PATCH /api/superadministrador/instituciones/:id/activo`
- `instituciones` — `GET|PATCH /api/instituciones/actual`
- `usuarios` — `POST|GET /api/usuarios/profesores`, `POST|GET /api/usuarios/estudiantes`
- `cursos` — `POST|GET /api/cursos`, `GET|PATCH|DELETE /api/cursos/:id`
- `usuarios` (edición) — `PATCH /api/usuarios/:id`, `PATCH /api/usuarios/:id/activo`, sólo el coordinador y sólo sobre profesores y estudiantes de su institución
- `matriculas` — `POST /api/matriculas`, `GET /api/matriculas/curso/:cursoId`, `GET /api/matriculas/mias`
- `asistencia` — `POST /api/asistencia`, `GET /api/asistencia/curso/:cursoId`, `GET /api/asistencia/mia`
- `notas` — `POST /api/notas`, `PATCH /api/notas/:id`, `DELETE /api/notas/:id`, `GET /api/notas/curso/:cursoId`, `GET /api/notas/mias`
- `materiales` — `POST /api/materiales`, `GET /api/materiales/curso/:cursoId`

## Estructura (arquitectura hexagonal por módulo)

```
src/
├── modulos/
│   ├── autenticacion/       (login, JWT, guards)
│   ├── superadministrador/  (crear instituciones + coordinador inicial)
│   ├── instituciones/
│   ├── usuarios/
│   ├── cursos/
│   ├── matriculas/
│   ├── asistencia/
│   ├── notas/
│   └── materiales/
│       ├── dominio/          → entidades y contratos de repositorio, sin TypeORM ni Nest
│       ├── aplicacion/       → casos de uso (servicios)
│       └── infraestructura/  → controllers, DTOs, entidades TypeORM y repositorios concretos
├── compartido/
│   ├── decoradores/    (@UsuarioActual, @Roles, @InstitucionActual)
│   ├── guards/         (JwtAuthGuard, RolesGuard, InstitucionGuard)
│   ├── interceptores/  (InstitucionContextInterceptor)
│   └── tipos/          (RolUsuario, EstadoAsistencia, JwtPayload, UsuarioAutenticado)
└── main.ts
```

## Pruebas

```bash
npm test            # pruebas unitarias
npm run test:cov    # con reporte de cobertura
```

Las pruebas viven junto al código (`*.spec.ts`) y no necesitan base de datos. Los datos de ejemplo compartidos están en `src/pruebas/`.

### Pruebas de extremo a extremo

```bash
docker compose up -d     # PostgreSQL
npm run test:e2e
```

Arrancan la aplicación completa y comprueban, por HTTP, que una institución no puede ver ni modificar los datos de otra (`test/`). Usan una base de datos propia, `edutenant_e2e`, que se **borra y se crea de nuevo en cada ejecución**; el nombre debe terminar en `_e2e` para que sea imposible tocar la base de desarrollo. Se puede cambiar con `E2E_DB_NOMBRE`. La conexión (`DB_HOST`, `DB_PUERTO`, `DB_USUARIO`, `DB_CLAVE`) sale del `.env`.

## Migraciones

El esquema de la base de datos está versionado en `src/migraciones/`. La migración `EsquemaInicial` crea todas las tablas y es equivalente al esquema que genera la aplicación a partir de las entidades.

```bash
npm run migration:run                       # aplica las migraciones pendientes
npm run migration:revert                    # deshace la última
npm run migration:check                     # falla si las entidades cambiaron y falta una migración
npm run migration:generate -- src/migraciones/NombreMigracion   # crea una nueva a partir de los cambios
npm run migration:run:prod                  # aplica las migraciones desde el código compilado (dist/)
```

Cuando cambies una entidad (`*.orm-entity.ts`), genera la migración correspondiente y súbela junto con el cambio. La integración continua aplica las migraciones sobre una base vacía y ejecuta `migration:check`, así que un cambio de entidad sin migración no pasa.

Las tablas están unidas por llaves foráneas. Al borrar un curso se borran sus matrículas y materiales, pero **no** se puede borrar si ya tiene notas o asistencia. Si la migración `LlavesForaneas` encuentra filas huérfanas de versiones anteriores, se detiene y las lista sin borrar nada.

La aplicación **no** modifica el esquema al arrancar: hay que ejecutar `npm run migration:run` en una instalación nueva y después de cada actualización.

Si tu base de datos la creó una versión anterior (cuando el esquema se sincronizaba solo), ejecuta `npm run migration:run` igual: la migración inicial detecta las tablas existentes, no toca los datos y aplica sólo lo que falta.
