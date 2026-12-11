# TP 14 - Reservas de salas con autenticación y sesiones

Aplicación web y API REST para gestionar reservas de salas de estudio, desarrollada con Node.js, Express 5, EJS y MongoDB Atlas utilizando Mongoose.

En este práctico se tomó como punto de partida una copia limpia del TP 13 (`tp-13-salas-consultas-web-mongodb`). Se conservaron las funcionalidades que ya tenía el sistema y se incorporó un sistema de registro, inicio y cierre de sesión, junto con la protección de las operaciones que modifican las reservas.

La idea principal fue permitir que cualquier persona pueda consultar las reservas, pero que solamente los usuarios que hayan iniciado sesión puedan crear, editar, cambiar el estado o eliminar registros.

## 1. Datos del proyecto

- **Estudiante:** José María Carrizo
- **Repositorio:** `tp-14-salas-sesiones-mongodb`
- **Dominio:** Sistema de reservas de salas de estudio.
- **Punto de partida:** Copia limpia del TP 13 (`tp-13-salas-consultas-web-mongodb`), sin reutilizar el `.git` anterior, `node_modules/` ni el archivo `.env` privado.
- **Base de datos:** MongoDB Atlas Free (M0).
- **Base utilizada:** `reservas_salas_u14`.
- **Colecciones:** `reservas`, `usuarios` y `sesiones`.
- **Cookie de sesión:** `reservas.sid`.

Se mantuvo todo lo que ya funcionaba del TP 13: el modelo de reservas con sus siete campos, el CRUD completo desde la web y la API, la confirmación antes de eliminar, el buscador literal por estudiante, el filtro exacto por sala, el ordenamiento y la paginación.

Sobre esa base se agregaron las cuentas de usuario, la autenticación y las sesiones persistentes. También se protegieron las operaciones de escritura tanto en las rutas web como en los endpoints de la API.

---

## 2. Qué se agregó y cómo se organizó el código

Para incorporar la autenticación se agregaron algunos archivos y se adaptaron otros que ya existían.

### 2.1. Modelo de usuarios: `src/modelos/usuario.js`

Se creó un modelo para guardar las cuentas registradas.

La colección `usuarios` almacena solamente dos campos:

- `email`: dirección de correo del usuario, con un índice único para evitar que se registren dos cuentas con el mismo email.
- `claveHash`: contraseña almacenada mediante un hash. Tiene la opción `select: false` para que no aparezca en las consultas habituales del modelo.

Además, en `src/index.js` se agregó `await Usuario.init()` después de establecer la conexión con MongoDB Atlas y antes de iniciar el servidor. Esto permite asegurar que el índice único del email esté creado antes de aceptar solicitudes.

### 2.2. Servicio de usuarios: `src/servicios/usuarios.js`

Se creó un servicio compartido para manejar el registro y la autenticación.

Entre sus responsabilidades están:

- Comprobar que `email` y `clave` lleguen como textos.
- Normalizar únicamente el email, quitando espacios con `trim()` y convirtiéndolo a minúsculas.
- Mantener la contraseña tal como fue ingresada, sin aplicarle `trim()` ni cambiar su contenido.
- Exigir una contraseña de al menos 12 caracteres.
- Controlar el límite de 72 bytes de bcrypt mediante `bcrypt.truncates`.
- Generar el hash al registrar utilizando `bcrypt.hash(clave, 12)`.
- Verificar las credenciales al iniciar sesión mediante `bcrypt.compare`.
- Devolver siempre los datos públicos del usuario en el formato `{ id, email }`, sin incluir la contraseña ni su hash.

También se contempla el error `11000` de MongoDB, que aparece cuando se intenta registrar un email que ya existe. En ese caso se traduce a una respuesta `409 Conflict`.

### 2.3. Configuración de sesiones: `src/config/sesion.js`

Para mantener las sesiones entre reinicios del servidor se incorporaron `express-session` y `connect-mongo`.

La configuración reutiliza la conexión que Mongoose ya abrió con Atlas mediante:

```javascript
mongoose.connection.getClient()
```

Las sesiones se almacenan en la colección `sesiones` de MongoDB, en lugar de quedar solamente en la memoria del proceso de Node.js.

La cookie utilizada es `reservas.sid` y tiene las siguientes características:

- `httpOnly: true`: evita que JavaScript del navegador pueda acceder directamente a la cookie.
- `sameSite: "lax"`: establece una política de envío de cookies entre sitios.
- `maxAge`: duración de una hora.
- `secure`: se configura según el valor de `NODE_ENV`.

También se agregó el middleware `compartirUsuario`, que pasa el usuario de la sesión a las vistas mediante:

```javascript
res.locals.usuario = req.session.usuario ?? null
```

Además, utiliza `Cache-Control: no-store` para evitar que las páginas con información de sesión queden almacenadas en caché.

### 2.4. Controlador, rutas y vistas de autenticación

Se incorporaron los siguientes archivos:

- `src/controladores/auth.js`
- `src/rutas/auth.js`
- `views/auth/`

Tanto la web como la API utilizan el mismo servicio de usuarios, evitando duplicar la lógica de registro y autenticación.

Al iniciar sesión, el servidor regenera la sesión mediante `req.session.regenerate`, guarda los datos públicos del usuario y espera a que termine `req.session.save` antes de responder.

Al cerrar sesión, se destruye la sesión en el servidor mediante `req.session.destroy` y se solicita borrar la cookie del navegador con `res.clearCookie`.

### 2.5. Middleware de protección: `src/middleware/autenticacion.js`

Se creó el middleware `exigirSesion`, que comprueba si existe un usuario autenticado en `req.session.usuario`.

Su comportamiento depende de dónde venga la solicitud:

- Para las rutas de la API (`/api/*`), responde con `401 Unauthorized` cuando no hay una sesión iniciada.
- Para las rutas web, redirige mediante `303 See Other` hacia `/auth/login`.

Este middleware se colocó antes de las validaciones y los controladores en las operaciones de escritura.

En la API protege:

- `POST`
- `PUT`
- `PATCH`
- `DELETE`

En la web protege los formularios de alta, edición, cambio de estado y eliminación, además de los accesos a los formularios que requieren iniciar sesión.

### 2.6. Adaptación de las vistas

Se modificaron las siguientes vistas:

- `views/layouts/main.ejs`
- `views/reservas/lista.ejs`
- `views/reservas/detalle.ejs`

La navegación cambia según exista o no una sesión activa.

Cuando el usuario no inició sesión, puede consultar el listado, buscar reservas y abrir sus detalles. También aparecen los enlaces para crear una cuenta o ingresar.

Cuando inició sesión, el encabezado muestra su email y aparece el botón `Cerrar sesión`. Además, se habilitan las acciones para crear, editar, cambiar el estado y eliminar reservas.

---

## 3. Instalación y configuración del entorno

### 3.1. Instalar dependencias

Para instalar las dependencias utilizando las versiones registradas en `package-lock.json`, ejecutar:

```bash
npm ci
```

En esta unidad se incorporaron las siguientes dependencias con versiones exactas:

- `bcryptjs@3.0.3`
- `express-session@1.18.2`
- `connect-mongo@5.1.0`

También se actualizó el archivo `package-lock.json`.

### 3.2. Configurar las variables de entorno

Crear un archivo `.env` en la raíz del proyecto tomando como referencia `.env.example`.

La plantilla pública contiene las siguientes variables:

```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb+srv://USUARIO:CLAVE@HOST/reservas_salas_u14?retryWrites=true&w=majority
SESSION_SECRET=
```

La variable `SESSION_SECRET` se utiliza para firmar la cookie de sesión. Para generar un valor aleatorio de al menos 32 caracteres se puede ejecutar:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

El resultado debe copiarse únicamente en el archivo `.env` local, nunca en `.env.example` ni en el repositorio.

En el entorno local se trabaja sobre HTTP utilizando `NODE_ENV=development`. También es importante mantener el mismo valor de `SESSION_SECRET` entre reinicios para que las sesiones vigentes puedan seguir utilizándose.

El archivo `.env` y la carpeta `node_modules/` están excluidos mediante `.gitignore`.

### 3.3. Verificar e iniciar el proyecto

Para aplicar el formato y comprobar el código:

```bash
npm run format
npm run check
```

Para verificar la conexión con MongoDB Atlas:

```bash
node --env-file=.env scripts/comprobar-conexion.js
```

Y para iniciar el servidor:

```bash
npm run start:local
```

La conexión con la base `reservas_salas_u14` se comprobó correctamente y el servidor quedó disponible en:

```text
http://localhost:3000
```

---

## 4. Rutas de la aplicación

Con la incorporación de la autenticación, las rutas quedaron organizadas de la siguiente manera:

| Función | Web | API | Acceso |
|---|---|---|---|
| Registro | `GET` y `POST /auth/registro` | `POST /api/auth/registro` | Público |
| Inicio de sesión | `GET` y `POST /auth/login` | `POST /api/auth/login` | Público |
| Consultar sesión | Información del usuario en la navegación | `GET /api/auth/sesion` | Público (responde 401 si no hay sesión) |
| Cerrar sesión | `POST /auth/salir` | `POST /api/auth/salir` | Requiere sesión |
| Consultas y detalle | `GET /reservas`, `GET /reservas/:id` | `GET /api/reservas`, `GET /api/reservas/consulta`, `GET /api/reservas/:id` | Público |
| Operaciones de escritura | Formularios de alta, edición, cambio de estado y eliminación | `POST`, `PUT`, `PATCH` y `DELETE /api/reservas` | Requiere sesión |

De esta manera, las consultas siguen disponibles para cualquier visitante, mientras que las modificaciones requieren una sesión autenticada.

---

## 5. Algunas decisiones sobre el funcionamiento

Durante el desarrollo surgieron varias cuestiones importantes sobre cómo funcionan las contraseñas, las sesiones y las cookies.

### 5.1. ¿Qué se guarda en las colecciones `usuarios` y `sesiones`?

En `usuarios` se guarda la cuenta permanente de cada persona. En este caso, solamente el email normalizado y el hash de la contraseña (`claveHash`). La contraseña original nunca se almacena en texto plano.

En cambio, en `sesiones` se guardan los registros temporales de las sesiones iniciadas, junto con los datos públicos del usuario y su vencimiento.

Estas sesiones son administradas por `connect-mongo`, por lo que pueden seguir disponibles aunque se reinicie el proceso de Node.js.

### 5.2. ¿Por qué no se comparan dos hashes nuevos?

Porque bcrypt incorpora una sal aleatoria cada vez que genera un hash.

Esto significa que, aunque se utilice exactamente la misma contraseña dos veces, el resultado será diferente. Por ese motivo, no tendría sentido generar un hash nuevo y compararlo directamente con el que está guardado.

Al registrar se utiliza:

```javascript
bcrypt.hash(clave, 12)
```

Y al iniciar sesión se utiliza:

```javascript
bcrypt.compare(clave, claveHash)
```

Este último método utiliza la información de sal y costo que ya está incluida en el hash almacenado para comprobar si la contraseña ingresada es correcta.

### 5.3. ¿Qué información envía la cookie?

La cookie `reservas.sid` no contiene la contraseña, el hash ni el usuario completo.

Solamente lleva un identificador de sesión firmado con `SESSION_SECRET`. De esta forma, el servidor puede comprobar que no haya sido alterado y buscar la sesión correspondiente en MongoDB.

### 5.4. ¿Por qué registrarse no inicia sesión automáticamente?

Porque registrar una cuenta e iniciar sesión son dos operaciones distintas.

Al registrarse, los datos de la cuenta se guardan en la colección `usuarios`. Sin embargo, eso no significa que la persona ya esté autenticada.

Para iniciar sesión debe ingresar sus credenciales en `/auth/login` o `/api/auth/login`. Recién después de verificar la contraseña se regenera la sesión y se entrega la cookie `reservas.sid`.

### 5.5. ¿Qué sucede al cerrar sesión?

Cuando se cierra sesión mediante POST, se destruye únicamente esa sesión en el servidor con `req.session.destroy` y se solicita borrar la cookie del cliente mediante `res.clearCookie`.

La cuenta del usuario sigue existiendo en la colección `usuarios`, por lo que puede volver a iniciar sesión cuando quiera.

Además, las sesiones que estén abiertas en otros clientes no se eliminan. Por ejemplo, cerrar sesión en el navegador no cierra automáticamente la sesión de Postman.

### 5.6. ¿Por qué el navegador y Postman pueden tener sesiones diferentes?

Porque cada cliente administra sus propias cookies.

Cuando se inicia sesión desde Postman, este guarda su propia cookie `reservas.sid`. El navegador no recibe esa cookie automáticamente y continúa sin sesión hasta que se inicia sesión desde la web.

Lo mismo ocurre al cerrar sesión: salir desde Postman no afecta la sesión que pueda estar abierta en el navegador, y viceversa.

---

## 6. Pruebas realizadas

Todas las pruebas se hicieron en `http://localhost:3000`, utilizando cuentas y datos ficticios.

Se trabajó con dos cuentas de prueba:

- `estudiante@example.com`, utilizada desde Postman.
- `ana.web@example.com`, utilizada desde el navegador Brave.

Para las pruebas se utilizó la contraseña ficticia `Aula-14-clave-demo`.

En Postman se trabajó con `Authorization: No Auth`, dejando que el propio cliente guardara y enviara la cookie de sesión cuando correspondía. No se agregaron credenciales en Params.

### 6.1. Pruebas de registro e inicio de sesión desde Postman

**Registro de usuario**

Se envió una solicitud `POST /api/auth/registro` con el email `estudiante@example.com` y la contraseña de práctica.

El resultado esperado era recibir `201 Created` con los datos públicos del usuario, sin mostrar la contraseña ni `claveHash`. Al intentar registrar nuevamente el mismo email, debía responder `409 Conflict`.

Resultado observado:

- Primer registro: `201 Created`, con ID `6b1c4f9a65288ba2b2fac308` y email `estudiante@example.com`.
- Segundo registro con el mismo email: `409 Conflict`, con el mensaje `"No se pudo registrar ese email. Usá otro o iniciá sesión."`.

**Inicio de sesión y consulta de sesión**

Después se probó `POST /api/auth/login` y `GET /api/auth/sesion`.

El inicio de sesión respondió `200 OK` y generó la cookie `reservas.sid` para localhost, con `Path: /`, `HttpOnly: true`, `Secure: false` y vencimiento en una hora.

Luego, al consultar `GET /api/auth/sesion`, se obtuvo `200 OK` con los datos públicos del usuario.

### 6.2. Alta y modificación de una reserva con sesión

Con la sesión iniciada en Postman, se creó una reserva para Ana Alba:

- Email: `ana.alba@example.com`.
- Sala: Sala Norte.
- Fecha: `2026-11-25`.
- Turno: Mañana.
- Personas: 2.

La solicitud `POST /api/reservas` respondió `201 Created`, con el ID `6b1c50cf65288ba2b2fac30a` y estado inicial `"pendiente"`.

Después se realizó un `PATCH /api/reservas/:id` para cambiar el estado a `"confirmada"`.

El resultado fue `200 OK` y el cambio quedó guardado.

Al abrir el detalle de esa reserva desde Brave, todavía sin iniciar sesión, se comprobó que el estado ya figuraba como confirmado y que no aparecían los botones para realizar modificaciones.

### 6.3. Cierre de sesión y bloqueo de operaciones en la API

Se probó el cierre de sesión mediante:

```text
POST /api/auth/salir
```

La respuesta fue `204 No Content`, sin cuerpo.

Después se volvió a consultar:

```text
GET /api/auth/sesion
```

Esta vez respondió `401 Unauthorized`, con el mensaje `"Iniciá sesión."`.

Con Postman ya sin la cookie de sesión, se probaron las siguientes operaciones:

- `POST /api/reservas`
- `PATCH /api/reservas/6b1c50cf65288ba2b2fac30a`
- `PUT /api/reservas/6b1c50cf65288ba2b2fac30a`
- `DELETE /api/reservas/6b1c50cf65288ba2b2fac30a`

Las cuatro solicitudes respondieron `401 Unauthorized`, con el mensaje `"Iniciá sesión para modificar datos."`.

Para comprobar que no se habían producido modificaciones, se consultó nuevamente la reserva mediante GET. La respuesta fue `200 OK` y Ana Alba seguía con sus datos originales: Sala Norte, 2 personas y estado confirmado.

### 6.4. Protección de formularios web sin sesión

También se probó el acceso directo a una operación de escritura desde Postman, pero utilizando una ruta web:

```text
POST /reservas/6b1c50cf65288ba2b2fac30a/estado
```

Se envió `estado=pendiente` mediante `x-www-form-urlencoded`, con la opción *Automatically follow redirects* desactivada.

El resultado fue `303 See Other`, con destino `/auth/login`.

Luego se consultó nuevamente la reserva y continuaba en estado `"confirmada"`. Esto confirmó que la operación fue bloqueada y que no se modificaron los datos.

### 6.5. Validaciones con sesión iniciada

Se volvió a iniciar sesión en Postman con `estudiante@example.com`. El ingreso respondió `200 OK`, comprobando también que cerrar sesión no había eliminado la cuenta.

Después se probaron dos casos:

- Un `POST /api/reservas` con `"personas": 10` respondió `400 Bad Request`.
- Un `PATCH /api/reservas/000000000000000000000000` respondió `404 Not Found`, con el mensaje `"Reserva no encontrada."`.

De esta manera se comprobó que las validaciones de los datos y la búsqueda de reservas inexistentes seguían funcionando correctamente.

### 6.6. Pruebas desde el navegador Brave

Se ingresó a `http://localhost:3000/reservas` sin iniciar sesión.

El listado de reservas se mostró correctamente y el buscador funcionó con respuesta `200 OK`. Sin embargo, no aparecía el botón para crear una nueva reserva.

También se intentó ingresar directamente a:

```text
/reservas/nueva
/reservas/6b1c50cf65288ba2b2fac30a/editar
```

En ambos casos el sistema redirigió hacia `/auth/login`.

**Registro e inicio de sesión desde la web**

Se registró el usuario `ana.web@example.com` desde `/auth/registro`.

La aplicación mostró la pantalla de cuenta creada y aclaró que el registro no iniciaba sesión automáticamente. Por eso, el menú todavía mostraba las opciones para crear una cuenta e iniciar sesión.

Después se ingresó desde `/auth/login`. Una vez autenticada, la aplicación redirigió a `/reservas` y el encabezado mostró:

- Sesión: `ana.web@example.com`.
- Nueva Reserva.
- Cerrar sesión.

Esto permitió comprobar que la navegación cambia correctamente según el estado de autenticación.

### 6.7. Ciclo completo de una reserva desde la web

Para probar las operaciones de escritura desde el navegador se creó una reserva de prueba para Bruno Desechable:

- Email: `bruno@example.com`.
- Sala: Sala Sur.
- Fecha: `2026-11-28`.
- Turno: Tarde.
- Personas: 3.

La reserva se guardó con el ID `6b1c5bf265288ba2b2fac30c`.

En su detalle aparecieron las opciones de edición, cambio de estado y eliminación.

Se realizaron las siguientes operaciones:

1. Se editó la cantidad de personas, pasando de 3 a 4.
2. Se cambió el estado a `"confirmada"`.
3. Se consultó la reserva desde Postman mediante `GET /api/reservas/6b1c5bf265288ba2b2fac30c`.

La API respondió `200 OK` y devolvió los valores actualizados: 4 personas y estado confirmado.

Finalmente, se eliminó a Bruno desde la pantalla de confirmación web, utilizando `confirmar=si`. La aplicación volvió al listado, donde solamente quedó Ana Alba.

Al consultar nuevamente el ID de Bruno desde Postman, la API respondió `404 Not Found`, confirmando que la reserva había sido eliminada.

### 6.8. Persistencia de sesiones después de reiniciar Node.js

Para comprobar que las sesiones se guardaban en MongoDB y no solamente en la memoria del servidor, se detuvo Node.js utilizando `Ctrl + C`.

Después se volvió a iniciar con:

```bash
npm run start:local
```

Se utilizó el mismo archivo `.env`, la misma base de datos y el mismo `SESSION_SECRET`.

Al recargar Brave, la sesión de `ana.web@example.com` seguía activa.

Por otro lado, en Postman se consultó nuevamente `GET /api/auth/sesion` y respondió `200 OK` con el usuario `estudiante@example.com`.

Esto permitió comprobar que las sesiones de ambos clientes se habían conservado después del reinicio.

### 6.9. Independencia entre las sesiones del navegador y Postman

Por último, se cerró sesión desde el navegador Brave utilizando el botón **Cerrar sesión**.

La aplicación redirigió hacia `/auth/login` y, al volver a `/reservas`, ya no aparecían el email ni las acciones de escritura.

Después se volvió a consultar `GET /api/auth/sesion` desde Postman. La respuesta siguió siendo `200 OK`.

Con esta prueba se comprobó que cerrar sesión en el navegador no afecta la sesión que Postman mantiene por separado.

---

## 7. Resumen de las pruebas

| Interfaz | Operación probada | Resultado esperado | Resultado observado |
|---|---|---|---|
| API | Registro nuevo y repetido | 201 / 409 | 201 sin hash / 409 |
| API | Login y consulta de sesión | 200 con cookie / 200 | 200 con `reservas.sid` / 200 |
| API | POST y PATCH de reservas con sesión | 201 / 200 | 201 / 200 |
| API | Logout y consulta posterior | 204 / 401 | 204 sin cuerpo / 401 |
| API | POST, PUT, PATCH y DELETE sin sesión | 401 y datos intactos | Los cuatro devolvieron 401; GET confirmó que los datos seguían intactos |
| Web (vía Postman) | POST de cambio de estado sin sesión | 303 hacia login, sin cambios | 303 hacia `/auth/login`; reserva intacta |
| API | Datos inválidos y reserva inexistente con sesión | 400 / 404 | 400 Bad Request / 404 Not Found |
| Web | GET del listado y detalle sin sesión | Consultas públicas, sin acciones de escritura | 200, listado y detalle disponibles sin botones de modificación |
| Web | Acceso a formularios sin sesión | 303 hacia login | Redirección a `/auth/login` |
| Web | Registro e inicio de sesión | Cuenta creada y luego sesión activa | Registro sin login automático; después del ingreso apareció el usuario y sus acciones |
| Web + API | Alta, edición, cambio de estado y eliminación de Bruno | Cambios visibles y eliminación confirmada | 200 con datos actualizados y 404 después de eliminar |
| Web + API | Reinicio de Node.js | Recuperación de sesiones vigentes | Brave y Postman conservaron sus sesiones |
| Web + API | Logout desde Brave | Web sin sesión y Postman activo | Brave redirigió al login; Postman siguió respondiendo 200 |

---

## 8. Seguridad del repositorio

Para evitar publicar información privada se mantuvieron excluidos los archivos que contienen credenciales o dependencias locales.

- `.env` contiene la URI real de MongoDB Atlas y el secreto de sesión, por lo que no se sube al repositorio.
- `.env.example` sirve como plantilla pública, sin credenciales reales ni secretos.
- `node_modules/` está excluido porque las dependencias se pueden instalar nuevamente con `npm ci`.
- Se mantiene el uso de hashes para las contraseñas. Nunca se guardan las claves originales en texto plano.
- La cookie de sesión está configurada con `httpOnly` y `sameSite: "lax"`.

De esta forma, el repositorio contiene el código necesario para instalar y ejecutar el proyecto, sin publicar las credenciales privadas de la base de datos ni el secreto utilizado para firmar las sesiones.

---

## 9. Conclusión

En este práctico se incorporó un sistema de autenticación y manejo de sesiones al sistema de reservas que veníamos desarrollando.

Se agregó el registro de usuarios, el inicio y cierre de sesión, el almacenamiento seguro de las contraseñas mediante bcrypt y la persistencia de sesiones en MongoDB Atlas.

También se protegieron las operaciones que modifican las reservas, tanto desde la web como desde la API, manteniendo públicas las consultas y los detalles.

Las pruebas permitieron comprobar que los usuarios sin sesión no pueden realizar modificaciones, que los datos siguen guardados después de reiniciar el servidor y que cada cliente mantiene su propia sesión.

Con estos cambios, el sistema conserva las funcionalidades de los prácticos anteriores y suma un control de acceso para que las operaciones de escritura solamente estén disponibles para usuarios autenticados.