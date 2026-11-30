# Hoja de ruta de EduTenant

Punto de partida: 20 commits en `main`. Esta hoja suma 94 commits, para un total aproximado de 114.

## Reglas

- Un commit por cambio con sentido propio, que compile y pase las pruebas.
- Mensajes en inglés con formato *conventional commits*, como el historial actual.
- Se hace commit al terminar cada cambio. Sin relleno y sin alterar fechas.
- La numeración es una guía: algunas tareas pueden dividirse al implementarlas.

## Resumen

| Fase | Contenido | Commits | Acumulado nuevo |
| --- | --- | ---: | ---: |
| 0 | Base del repositorio | 6 | 6 |
| 1 | Corrección de errores | 13 | 19 |
| 2 | Pruebas e integración continua | 12 | 31 |
| 3 | Seguridad e integridad de datos | 14 | 45 |
| 4 | Gestión completa | 15 | 60 |
| 5 | Módulo académico | 16 | 76 |
| 6 | Funciones avanzadas | 10 | 86 |
| 7 | Entrega y documentación | 8 | 94 |

- **Versión mínima completa:** fases 0 a 4 y 7, con 68 commits nuevos.
- **Versión completa:** todas las fases, con 94 commits nuevos.

## Decisiones pendientes

- [ ] Escala de notas. Hoy es de 0 a 10 con nota baja por debajo de 3. En Colombia es habitual de 0 a 5 con aprobación en 3,0. Resolver antes del commit 25.
- [ ] Dónde se desplegará (afecta la fase 7).
- [ ] Almacenamiento de archivos: disco del servidor o servicio externo (commit 77).

## Fase 0: Base del repositorio

- [x] 1. `docs: add root readme with project overview`
- [x] 2. `docs: add project roadmap`
- [x] 3. `chore: remove outdated src.zip snapshot`
- [x] 4. `chore: add editorconfig and prettier settings`
- [x] 5. `chore: add backend eslint configuration`
- [x] 6. `style: apply formatting rules to backend`

## Fase 1: Corrección de errores

- [x] 7. `fix: keep session when current password is wrong`
- [x] 8. `fix: show date-only values without timezone shift`
- [x] 9. `fix: notify absence only when status changes`
- [x] 10. `fix: verify material belongs to course before deleting`
- [x] 11. `fix: limit enrollment listing to the course teacher`
- [x] 12. `fix: limit student data visible to teachers`
- [x] 13. `fix: restrict course access by role`
- [x] 14. `fix: allow unassigning a course teacher`
- [x] 15. `fix: allow clearing a course description`
- [x] 16. `fix: validate uuid route parameters`
- [ ] 17. `fix: return conflict on duplicate document number`
- [ ] 18. `fix: log email errors returned by the provider`
- [ ] 19. `fix: normalize email addresses`

## Fase 2: Pruebas e integración continua

- [ ] 20. `test: configure backend jest`
- [ ] 21. `test: cover authentication service`
- [ ] 22. `test: cover role and institution guards`
- [ ] 23. `test: cover course permissions`
- [ ] 24. `test: cover attendance rules`
- [ ] 25. `test: cover grade rules`
- [ ] 26. `test: cover material permissions`
- [ ] 27. `test: add end-to-end tenant isolation tests`
- [ ] 28. `test: cover frontend text and user formatting`
- [ ] 29. `test: set up frontend component tests`
- [ ] 30. `test: cover session and api error handling`
- [ ] 31. `ci: run lint, tests and build on pull requests`

## Fase 3: Seguridad e integridad de datos

- [ ] 32. `feat: validate environment variables at startup`
- [ ] 33. `fix: require an explicit jwt secret`
- [ ] 34. `feat: restrict cors to the frontend origin`
- [ ] 35. `feat: add security headers`
- [ ] 36. `feat: rate limit login and password recovery`
- [ ] 37. `fix: escape user content in email templates`
- [ ] 38. `chore: add initial database migration`
- [ ] 39. `chore: disable automatic schema synchronization`
- [ ] 40. `feat: add foreign keys between tables`
- [ ] 41. `fix: create institution and coordinator in one transaction`
- [ ] 42. `feat: block access for inactive institutions`
- [ ] 43. `feat: invalidate sessions after password change`
- [ ] 44. `feat: add refresh tokens in http-only cookies`
- [ ] 45. `feat: restore session on page reload`

## Fase 4: Gestión completa

- [ ] 46. `feat: add user update endpoint`
- [ ] 47. `feat: add user activation endpoints`
- [ ] 48. `feat: edit and deactivate users from the web`
- [ ] 49. `feat: add institution update and status endpoints`
- [ ] 50. `feat: manage institutions from the superadmin panel`
- [ ] 51. `feat: delete grades`
- [ ] 52. `feat: add grade deletion to the gradebook`
- [ ] 53. `feat: paginate and filter list endpoints`
- [ ] 54. `feat: add pagination and sorting to tables`
- [ ] 55. `feat: add dashboard summary endpoints`
- [ ] 56. `refactor: use summary endpoints in dashboards`
- [ ] 57. `refactor: replace native confirms with a dialog`
- [ ] 58. `feat: let coordinators review grades and attendance`
- [ ] 59. `fix: show full names in lists and selectors`
- [ ] 60. `feat: save attendance in a single request`

## Fase 5: Módulo académico

- [ ] 61. `feat: add academic periods api`
- [ ] 62. `feat: add academic period management screen`
- [ ] 63. `feat: link courses and enrollments to periods`
- [ ] 64. `feat: configure grading scale per institution`
- [ ] 65. `feat: add weighted evaluation categories`
- [ ] 66. `feat: calculate weighted final grades`
- [ ] 67. `feat: add course gradebook view`
- [ ] 68. `feat: add student report card api`
- [ ] 69. `feat: export report cards as pdf`
- [ ] 70. `feat: export grades and attendance as csv`
- [ ] 71. `feat: add bulk student import api`
- [ ] 72. `feat: add student import screen`
- [ ] 73. `feat: add course schedules api`
- [ ] 74. `feat: add weekly timetable view`
- [ ] 75. `feat: add announcements api`
- [ ] 76. `feat: add announcements board`

## Fase 6: Funciones avanzadas

- [ ] 77. `feat: upload material files`
- [ ] 78. `feat: add file upload to the material screen`
- [ ] 79. `feat: add assignments api`
- [ ] 80. `feat: add assignment submissions api`
- [ ] 81. `feat: add assignment management for teachers`
- [ ] 82. `feat: add assignment submission for students`
- [ ] 83. `feat: add guardian role and student links`
- [ ] 84. `feat: add guardian portal`
- [ ] 85. `feat: record an audit log`
- [ ] 86. `feat: add dark mode`

## Fase 7: Entrega y documentación

- [ ] 87. `chore: add backend dockerfile`
- [ ] 88. `chore: add frontend dockerfile`
- [ ] 89. `chore: add full stack docker compose`
- [ ] 90. `feat: add health check endpoint`
- [ ] 91. `docs: add openapi documentation`
- [ ] 92. `feat: add demo data seed`
- [ ] 93. `docs: add deployment guide`
- [ ] 94. `docs: add screenshots and user guide`
