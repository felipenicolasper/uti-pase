# Pase UTI: cómo instalarla en tu iPad

Son tres partes. La 1 y la 2 te dejan la app funcionando en el iPad (unos 10 minutos). La 3 conecta Google Drive (unos 15 minutos) y la puedes hacer después.

## Parte 1. Subir la app a GitHub (gratis)

1. Crea una cuenta en **github.com** (Sign up). Usa un nombre de usuario corto, porque va a aparecer en la dirección de la app. En esta guía usamos `TUUSUARIO` como ejemplo.
2. Arriba a la derecha toca **+ → New repository**.
   - Repository name: `uti-pase`
   - Déjalo como **Public**. Lo público es solo el código de la app; los datos de los pacientes nunca se suben a GitHub.
   - Toca **Create repository**.
3. En la página del repositorio toca **uploading an existing file** (o *Add file → Upload files*).
4. En el iPad, abre el zip desde la app **Archivos** (se descomprime solo al tocarlo). Después, en GitHub, toca **choose your files**, entra a la carpeta y selecciona **todos** los archivos: `index.html`, `app.js`, `styles.css`, `config.js`, `sw.js`, `manifest.webmanifest` y los 4 íconos `.png`.
5. Abajo toca **Commit changes**.
6. Ve a **Settings → Pages**. En *Source* elige **Deploy from a branch**, en *Branch* elige **main** y **/(root)**, y toca **Save**.
7. Espera 1 o 2 minutos y recarga. Arriba aparecerá la dirección de tu app:
   `https://TUUSUARIO.github.io/uti-pase/`

## Parte 2. Instalarla en el iPad

1. Abre esa dirección en **Safari**. Tiene que ser Safari: en iPad, solo Safari permite instalar apps web.
2. Toca **Compartir** (el cuadrado con la flecha) → **Agregar a pantalla de inicio** → **Agregar**.
3. Abre la app desde el ícono nuevo. Se ve a pantalla completa y funciona sin internet.

Viene con un paciente de ejemplo. Lo borras desde *Resumen → Eliminar paciente*.

## Parte 3. Conectar Google Drive

### 3a. Crear el proyecto en Google Cloud

Es más cómodo hacerlo en un computador, pero en el iPad también funciona.

1. Entra a **console.cloud.google.com** con tu cuenta de Google.
2. Arriba toca el selector de proyecto → **Proyecto nuevo**. Nombre: `Pase UTI` → **Crear**. Asegúrate de que quede seleccionado.
3. Menú ☰ → **APIs y servicios → Biblioteca** → busca **Google Drive API** → **Habilitar**.
4. Menú ☰ → **APIs y servicios → Pantalla de consentimiento de OAuth** (puede aparecer como *Google Auth Platform*):
   - Tipo de usuario: **Externo**.
   - Nombre de la app: `Pase UTI`. En los correos de asistencia y de contacto pon tu correo.
   - Guarda. En **Público** (o *Usuarios de prueba*) agrega **tu propio correo de Gmail** como usuario de prueba. Deja la app en modo **Prueba**.
5. Menú ☰ → **APIs y servicios → Credenciales** → **Crear credenciales → ID de cliente de OAuth**:
   - Tipo de aplicación: **Aplicación web**.
   - **Orígenes autorizados de JavaScript**: `https://TUUSUARIO.github.io`
   - **URI de redireccionamiento autorizados**: `https://TUUSUARIO.github.io/uti-pase/` (con la barra final).
   - **Crear**. Copia el **ID de cliente**, el que termina en `.apps.googleusercontent.com`.

### 3b. Conectar la app

1. En la app toca **Ajustes**, pega el ID de cliente y toca **Conectar con Drive**.
2. Google va a mostrar el aviso *"Google no verificó esta app"*. Es normal, porque la app es tuya y está en modo prueba. Toca **Continuar** y acepta el permiso.
3. La app vuelve sola y el botón de arriba muestra **Drive ✓**.

Para no pegar el ID en cada equipo, edita `config.js` en GitHub (lápiz ✏️) y pon el ID entre las comillas de `clientId: ''`.

## Cómo funciona la sincronización

- Todo se guarda primero en el dispositivo, así que la app funciona sin internet.
- Con conexión, cada cambio se sube a un archivo `uti-pase-datos.json` en tu Drive. La app solo puede ver los archivos que ella misma creó (permiso `drive.file`).
- Por seguridad, Google da acceso por **1 hora**. Pasado ese tiempo, el botón dice *"tocar para reconectar"*: lo tocas y vuelve en segundos. Mientras tanto no pierdes nada; los cambios quedan guardados en el dispositivo y se suben al reconectar.
- En otro computador, abre la misma dirección, pega el ID en Ajustes y conecta. Los pacientes aparecen solos.
- Si editas el mismo paciente en dos equipos sin conexión, gana la versión más reciente.

## Confidencialidad

Usa **solo cama e iniciales**. No ingreses nombres, RUT, fotos ni datos que identifiquen al paciente: la información de la ficha clínica es reservada (Ley 20.584). Al terminar la rotación, usa *Ajustes → Borrar todo* y elimina el archivo de Drive.

## Si algo falla

- **La app no se actualiza después de un cambio en GitHub:** ciérrala por completo y ábrela dos veces.
- **Error "redirect_uri_mismatch":** la URI que registraste en Google Cloud no coincide exactamente. En Ajustes la app muestra la URL exacta que debes registrar.
- **Error "access_denied":** no agregaste tu correo como usuario de prueba (paso 3a.4).

## Actualizar la app a una versión nueva

1. En tu repositorio de GitHub toca **Add file → Upload files**.
2. Sube los archivos que cambiaron en el zip nuevo (si tienes duda, súbelos todos: GitHub reemplaza los anteriores).
3. Toca **Commit changes** y espera 1 o 2 minutos.
4. En el iPad, cierra la app por completo y ábrela dos veces.

Tus pacientes no se pierden: la app agrega los campos nuevos a los pacientes que ya tenías.
