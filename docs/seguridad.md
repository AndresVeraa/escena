# Escena — reglas de seguridad

La seguridad es parte de cada tarea, no un paso final. Ninguna función se da por terminada si rompe una de estas reglas. Escena guarda datos personales, datos de menores y la música de los artistas, así que un error de seguridad aquí es también un problema legal (Ley 1581 de 2012).

Ningún software es invulnerable. El objetivo es que un atacante no pueda hacer nada que no le corresponda, que cualquier ataque se note y que el daño quede contenido.

## 1. Principio base: nada se permite por defecto

- Todo endpoint de la API exige sesión, salvo una lista explícita de rutas públicas (perfil público, canción pública, "Muy pronto").
- **Autorización en cada petición y por cada recurso**, en el backend: no basta con saber que el usuario inició sesión; hay que comprobar que ese recurso es suyo o que su rol lo permite. Ejemplo: editar una publicación exige que `publicacion.artistaId === sesion.artistaId`. Esto evita que alguien cambie un id en la URL y vea o edite datos ajenos (IDOR).
- Roles: visitante, fan, artista, moderador, administrador. Cada permiso se revisa en un solo lugar (guardas de NestJS), nunca solo en la interfaz.
- Mínimo privilegio en todo: el usuario de la base de datos de la app no puede borrar tablas ni crear usuarios; cada clave de servicio (R2, Neon, correo) tiene solo los permisos que necesita.

## 2. Entradas: nunca confiar en lo que llega del cliente

- Validar todo lo que entra (cuerpo, parámetros, consultas, encabezados) con esquemas **zod** compartidos en `packages/tipos`. Rechazar campos desconocidos.
- Consultas a la base solo con Drizzle y parámetros; nunca armar SQL concatenando texto.
- Límites de tamaño en todo: textos, número de elementos, archivos.
- El precio, el rol, el dueño de un recurso o el estado de verificación jamás se toman del cliente.

## 3. XSS y contenido de los usuarios

- React escapa el texto por defecto: no usar `dangerouslySetInnerHTML`. Si algún día hace falta texto con formato, sanitizarlo con DOMPurify en el servidor.
- Los enlaces que ponen los usuarios solo pueden ser `https://`; nada de `javascript:` ni `data:`. Abrir con `rel="noopener noreferrer"`.
- Encabezado **Content-Security-Policy** estricto (con nonce en Next.js), más `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` mínima y `frame-ancestors 'none'` para que nadie meta Escena en un iframe.

## 4. Sesiones y cuentas

- Autenticación solo con Better Auth; no inventar criptografía propia. Contraseñas con su hash por defecto (scrypt/argon2), nunca en texto plano ni en logs.
- Cookies de sesión `HttpOnly`, `Secure`, `SameSite=Lax` y con expiración. Rotar la sesión al iniciar sesión y al cambiar de rol.
- Protección CSRF en toda acción que cambie datos.
- Mensajes que no revelan si un correo existe ("Si el correo está registrado, te enviamos un enlace").
- Límite de intentos en inicio de sesión, registro, recuperación de contraseña, lista de espera y comentarios (Redis). Bloqueo temporal tras varios fallos.
- **Moderadores y administradores con verificación en dos pasos obligatoria.**
- Los enlaces de autorización del acudiente y de recuperación son de un solo uso, aleatorios (mínimo 128 bits), vencen (7 días el del acudiente) y se guardan con hash.

## 5. Archivos y audio

- Subidas solo con URL firmada de R2, de corta duración (minutos), con tamaño máximo y tipo de contenido fijados en la firma.
- El worker verifica el tipo real del archivo (por su contenido, no por la extensión) antes de procesarlo. Los que no son audio o imagen válidos se rechazan.
- ffmpeg corre en el worker, aislado de la API, con tiempo y memoria limitados, sin acceso a la red y solo con los formatos permitidos (para evitar que un archivo malicioso lea archivos del servidor).
- Quitar metadatos EXIF (incluida la ubicación GPS) de las fotos que suben los usuarios.
- El bucket es privado. La reproducción usa URLs firmadas de vida corta; nadie lista el bucket.
- Nombres de archivo generados por el sistema (UUID), nunca el nombre que manda el usuario.

## 6. Peticiones a otros servicios (SSRF)

- Cuando el servidor descarga algo a partir de un enlace que dio el usuario (perfil de Spotify, Odesli, portadas), solo se permiten dominios de una lista cerrada, solo `https`, sin redirecciones a IPs privadas, con tiempo y tamaño máximos.
- Los webhooks de pagos (fase 4) solo se aceptan si su firma es válida, y se procesan una sola vez (idempotencia).

## 7. Secretos

- Ninguna clave en el código ni en el repositorio. Todo en variables de entorno; `.env` está en `.gitignore` y solo se versiona `.env.example` con valores de ejemplo.
- Solo las variables con prefijo `NEXT_PUBLIC_` llegan al navegador, y ninguna puede ser secreta.
- Validar las variables de entorno al arrancar (zod) y no arrancar si falta alguna.
- Si una clave se filtra, se rota de inmediato.

## 8. Datos personales y menores

- Pedir y guardar solo lo necesario. La IP y la fecha de cada consentimiento se guardan como prueba legal, y la política de privacidad lo dice.
- Los datos de menores y de acudientes solo los ven los moderadores autorizados, y cada consulta queda registrada.
- Los registros (logs) nunca incluyen contraseñas, tokens, correos completos ni datos de menores.
- "Eliminar mi cuenta" borra de verdad (o anonimiza lo que la ley obliga a conservar) y "Descargar mis datos" solo entrega los datos del propio usuario.

## 9. Infraestructura

- Solo HTTPS, con HSTS. CORS cerrado: la API solo acepta peticiones del dominio de la web.
- Los errores que ve el usuario son genéricos; el detalle va a Sentry sin datos personales. Nunca mostrar trazas de error en producción.
- Copias de seguridad automáticas de la base (Neon) y una prueba de restauración antes del lanzamiento.
- Registro de acciones de moderación y administración que no se puede editar desde la app.

## 10. Dependencias y cadena de suministro

- Antes de agregar un paquete: que sea conocido, mantenido y necesario. Nada de paquetes con pocos usuarios para cosas triviales.
- `pnpm-lock.yaml` siempre en el repositorio; instalar con `pnpm install --frozen-lockfile` en el despliegue.
- Revisar `pnpm audit` antes de cada despliegue y activar Dependabot cuando el código esté en GitHub.
- No ejecutar scripts descargados de internet ni comandos que pegue alguien en un issue sin leerlos.

## 11. Cómo se revisa

- Cada función nueva que toque datos, permisos o archivos incluye pruebas de que un usuario **sin permiso** recibe 401 o 403 y no ve datos ajenos.
- Antes de cada despliegue, revisar la lista de esta página.
- Antes del lanzamiento público: revisión completa contra el OWASP Top 10 y, si hay presupuesto, una revisión externa.
