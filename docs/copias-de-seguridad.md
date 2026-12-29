# Copias de seguridad

Cada día, a la 1:05 a. m., Escena guarda una copia cifrada de toda la base en un bucket aparte. Se conservan 14 días. Neon gratis solo permite volver 6 horas atrás.

## Qué incluye y qué no

| Sí | No |
| --- | --- |
| Cuentas, perfiles, canciones, publicaciones, mensajes, consentimientos y moderación | **La música y las fotos.** Están en R2, que guarda varias copias de cada archivo, pero si alguien las borra no vuelven |
| | Sesiones abiertas: al restaurar, todos vuelven a entrar |

## Prepararlas (una vez)

1. En R2 crea el bucket privado `escena-copias`, con su propia clave.
2. En sus ajustes, **Object lifecycle rules**: borrar a los **14 días**.
3. En **Bucket lock rules**: no dejar borrar ni cambiar durante **13 días**. Así, ni quien robe la clave puede dañar las copias.
4. Crea la clave del cifrado:
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
5. Carga las variables en el servicio `copias` (`docs/hito-5.md`, punto 3).

**Guarda fuera de Railway, en un gestor de contraseñas:** `CLAVE_COPIAS` y `SECRETO_SESIONES`. Sin la primera, las copias no se pueden leer **nunca más**. Sin la segunda dejan de servir los códigos de fundador, los enlaces de los acudientes y la verificación en dos pasos.

## Revisarlas

Con las variables de `copias` en `apps/api/.env` de tu computador:

```
pnpm copias listar     las que hay
pnpm copias probar     restaura la última en la memoria de tu computador y la revisa
```

`probar` no toca ninguna base y no deja nada en el disco. **Hazlo una vez al mes.** Si la copia de una noche falla, Railway la marca y Sentry avisa; pero si el horario deja de correr, nadie avisa: por eso conviene mirar la lista.

## Restaurar

Nunca escribe encima de una base con datos: siempre en una nueva.

1. Apaga la `api` en Railway, para que nadie escriba mientras tanto.
2. En Neon crea una **base nueva y vacía** en el mismo proyecto. Los usuarios `escena_api` y `escena_copias` ya existen ahí.
3. En `apps/api/.env` pon `URL_BASE_DATOS_RESTAURAR` con esa base y el usuario dueño.
4. `pnpm copias restaurar` usa la última. Para otra: `pnpm copias restaurar escena-2027-01-15-060500.copia`.
5. Cambia `URL_BASE_DATOS` en `api` y `URL_BASE_DATOS_COPIAS` en `copias` por la base nueva, y enciende la `api`.
6. **Antes de abrir, vuelve a borrar las cuentas que se eliminaron después de esa copia:** regresan con ella, y esas personas pidieron irse. Si la base dañada todavía abre, compara las cuentas de las dos.
7. Revisa también lo de moderación: las suspensiones de ese lapso se pierden.
8. Conserva la base anterior unos días y luego bórrala.

Lo que pasó después de la copia (hasta 24 horas) se pierde.

## Seguridad

- Se cifra antes de salir de Railway (AES-256-GCM): Cloudflare guarda algo que no puede leer. Si alguien cambia un byte, no abre.
- El usuario `escena_copias` solo puede leer, y no ve las sesiones.
- La copia trae datos de todas las personas. No la descargues a otros equipos ni la compartas.
- Cuando termines, borra las variables de tu computador.
