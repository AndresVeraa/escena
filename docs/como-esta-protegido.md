# Cómo está protegida Escena

Explicación en lenguaje sencillo, escrita el 28 de diciembre de 2026 con lo que ya está construido (hitos 1 a 4). Las reglas técnicas están en `docs/seguridad.md`.

Ningún sistema es invulnerable. La idea es que nadie pueda hacer lo que no le corresponde, que un intento se note y que, si algo falla, el daño sea pequeño. Al final está lo que todavía **no** está cubierto.

## 1. El inicio de sesión

**Tu contraseña no se guarda.** Se guarda una "huella" (se llama *hash*): con la contraseña se saca la huella, pero con la huella no se puede volver a la contraseña. Ni Escena la sabe.

**Adivinarla es muy lento.** Tras 5 fallos con un correo desde el mismo lugar, hay que esperar 15 minutos. También hay un tope si alguien prueba desde muchos lugares a la vez.

**Las pantallas no cuentan secretos.** Si alguien escribe un correo cualquiera, Escena no le dice si ese correo tiene cuenta.

**La sesión es como una manilla de concierto.** Al entrar, el navegador recibe una manilla (una *cookie*) que ningún programa de la página puede leer. Vence a los 14 días sin uso. Al cerrar sesión o cambiar la contraseña, deja de servir de inmediato.

**Quien modera necesita dos llaves:** la contraseña y un código del celular que cambia cada 30 segundos. Sin los dos pasos activados, su cuenta no puede moderar nada. Además, debe volver a entrar si pasaron más de 12 horas. Si alguien roba solo la contraseña, no entra.

**La primera cuenta de administración** se crea con un comando en el servidor (`pnpm moderadores`), no desde la web. No hay ninguna página que alguien pueda atacar para volverse administrador.

## 2. Los permisos

**Todo está cerrado, salvo lo que se abre a propósito.** Es como un edificio donde cada puerta tiene llave y hay una lista corta de puertas públicas (ver un perfil, escuchar una canción).

**Cada petición se revisa en el servidor.** Esconder un botón no protege nada, porque alguien con conocimientos puede hacer la petición sin el botón. Por eso el servidor pregunta siempre dos cosas: ¿quién eres? y ¿esto es tuyo, o tu rol te lo permite? Si alguien cambia un número en la dirección para ver los datos de otra persona, recibe un "no".

**Cada quien tiene lo justo:**

| Quién | Qué puede |
| --- | --- |
| Visitante | Ver y escuchar lo público |
| Oyente | Lo suyo: seguir, guardar, comentar, playlists |
| Creador | Su perfil, su música y sus mensajes |
| Moderación | Reportes, apelaciones y verificar creadores |
| Administración | Además: solicitudes de menores, suspensiones indefinidas, casos con menores y el equipo |

**Nadie es juez de lo suyo.** Quien modera no decide sobre su propio contenido, y una apelación la revisa otra persona del equipo, si la hay.

**Todo queda escrito.** Cada decisión se anota con quién, qué y cuándo. La base de datos rechaza cambiar o borrar esas anotaciones, incluso si la orden viene del propio programa.

## 3. Los mensajes

- **Solo entre creadores.** Los oyentes y los menores no tienen mensajes.
- **Los leen las dos personas de la conversación.** El servidor lo comprueba cada vez.
- **Quien no te sigue solo puede mandar una solicitud,** y no puede insistir hasta que la aceptes. Puedes eliminarla, bloquear o reportar.
- **Moderación no puede abrir una conversación.** Solo ve la copia de los últimos mensajes que se guarda cuando una de las dos personas la reporta.
- **Hay topes** de mensajes y solicitudes, para frenar el spam.

**Para que lo sepas con claridad:** los mensajes viajan cifrados por internet (HTTPS), pero **no** están cifrados de extremo a extremo como en WhatsApp. Quien tenga la llave de la base de datos podría leerlos. Ningún panel de Escena lo permite, pero por eso esa llave hay que cuidarla como la de la casa.

## 4. Los datos de menores

- **Menos de 14 años:** no se crea la cuenta y no se guarda nada.
- **De 14 a 17:** la cuenta no funciona hasta que el acudiente la autoriza desde un enlace secreto que le llega por correo. Vence en 7 días y sirve una vez.
- **El acudiente puede arrepentirse** en cualquier momento, y eso cierra las sesiones del menor.
- **Escena nunca autoriza por él.** Administración solo puede mirar la lista y reenviar el enlace.
- **Esa lista la ve solo administración,** con el correo del acudiente medio tapado, y cada consulta queda anotada con nombre y hora.
- **Los menores no ven lo explícito:** el servidor no se lo entrega; no es solo que la pantalla lo esconda. Tampoco tienen mensajes, y sus playlists son privadas.
- **Si no hay autorización,** todo se borra a los 30 días.

## 5. El contenido reportado

- **Lo más grave se oculta con el primer reporte** (contenido sexual con menores) y le llega un aviso a administración. Nadie más del equipo lo puede abrir. Si alguien abusa con reportes falsos, los suyos dejan de ocultar solos.
- **Nadie de moderación tiene un botón para descargarlo.** La foto se dibuja en la pantalla sin dejar un archivo ni una dirección para copiar; si alguien intenta abrirla por fuera del panel, el servidor se niega. Cada vez que alguien la abre, queda anotado.
- **La única copia es la del sistema,** la que se guarda como prueba.

**Lo que ningún programa puede impedir** es que alguien le tome una foto a la pantalla, o que una persona del equipo con conocimientos técnicos la extraiga de su propio navegador. Por eso pocas personas pueden verlo y todo deja rastro. Elige bien a quién le das ese permiso.

## 6. Lo demás, en corto

- **Las claves** (base de datos, correo, archivos) no están en el código ni en GitHub.
- **Las fotos** pierden sus datos ocultos, como el lugar donde se tomaron.
- **Los archivos que suben** se revisan por dentro, no solo por el nombre, en un programa aparte.
- **El programa** puede leer y escribir en la base de producción, pero no borrar tablas.
- **Los errores** se registran sin contraseñas ni correos.

## 7. Lo que falta antes de abrir

- [ ] Una **prueba de penetración**: una persona experta intenta entrar, con tu permiso, y te dice por dónde pudo.
- [ ] Que un **abogado** revise el flujo de menores, la privacidad y qué hacer (guardar y denunciar) si aparece contenido sexual con menores.
- [ ] Crear las cuentas de los servicios con **claves propias y dos pasos** en cada una: GitHub, Railway, Neon, Cloudflare y Resend. Quien entre ahí se salta todo lo de arriba.
- [ ] Probar que una **copia de seguridad** de producción se puede restaurar (`pnpm copias probar`). Ya se probó con datos inventados. La copia se cifra, dura 14 días y su clave está aparte de la de la API; **sin `CLAVE_COPIAS` no sirve**.

## 8. Si algo sale mal

1. **Perdiste el celular de los códigos:** entra con un código de respaldo. Si tampoco los tienes, `pnpm moderadores quitar-pasos correo` en el servidor.
2. **Crees que alguien entró a tu cuenta:** cambia la contraseña; se cierran las demás sesiones.
3. **Se filtró una clave:** cámbiala de inmediato en el servicio y en Railway. Borrarla del código no basta.
4. **Alguien del equipo ya no debe estar:** en Moderación → Equipo, "Quitar permiso". Se le cierra la puerta al instante.
