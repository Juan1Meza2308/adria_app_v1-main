#!/usr/bin/env node

// Actualiza appConfig/mobile en Firestore para forzar la actualización obligatoria
// de la app móvil (ver store/appVersionStore.ts y components/ui/ForceUpdateModal.tsx).
//
// Criterio de uso:
//   - Solo se corre cuando el build ya está APROBADO Y PUBLICADO en App Store / Play
//     Store (nunca antes: bloquearía a los usuarios antes de que puedan descargar la
//     actualización).
//   - Solo para releases que deban ser obligatorios (fix crítico, breaking change de
//     backend). Un release normal no necesita tocar esto.
//   - La versión mínima es, por defecto, la de app.json — la fuente de verdad ya
//     existente del proyecto — para no tener que inventar el número a mano.
//
// Requiere una service account key de Firebase con permisos de escritura en
// Firestore (Firebase Console > Configuración del proyecto > Cuentas de servicio >
// Generar nueva clave privada). NUNCA se commitea al repo.
//
// Uso:
//   GOOGLE_APPLICATION_CREDENTIALS=/ruta/a/service-account.json \
//     node scripts/set-min-app-version.js
//
//   # Para forzar un valor distinto al de app.json:
//   GOOGLE_APPLICATION_CREDENTIALS=/ruta/a/service-account.json \
//     node scripts/set-min-app-version.js --version 1.4.0
//
//   # Para desactivar el bloqueo (volver todas las versiones válidas):
//   GOOGLE_APPLICATION_CREDENTIALS=/ruta/a/service-account.json \
//     node scripts/set-min-app-version.js --clear

const fs = require("fs");
const path = require("path");
const readline = require("readline");

const appJsonPath = path.join(__dirname, "..", "app.json");
const appJson = JSON.parse(fs.readFileSync(appJsonPath, "utf8"));
const currentVersion = appJson.expo.version;

const args = process.argv.slice(2);
const clear = args.includes("--clear");
const versionArgIndex = args.indexOf("--version");
const targetVersion =
  versionArgIndex !== -1 ? args[versionArgIndex + 1] : currentVersion;

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error(
    "[set-min-app-version] falta GOOGLE_APPLICATION_CREDENTIALS apuntando a la service account key.",
  );
  process.exit(1);
}

function confirm(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase() === "y");
    });
  });
}

async function main() {
  const admin = require("firebase-admin");
  admin.initializeApp({ credential: admin.credential.applicationDefault() });
  const db = admin.firestore();
  const ref = db.collection("appConfig").doc("mobile");
  const existing = await ref.get();
  const existingMinVersion = existing.exists ? existing.data().minVersion : null;

  if (clear) {
    console.log(
      `[set-min-app-version] esto QUITA el bloqueo de actualización forzada (minVersion actual: ${existingMinVersion ?? "ninguno"}).`,
    );
    const ok = await confirm("¿Confirmas? (y/N) ");
    if (!ok) return console.log("Cancelado.");
    await ref.set({ minVersion: admin.firestore.FieldValue.delete() }, { merge: true });
    console.log("[set-min-app-version] bloqueo desactivado.");
    return;
  }

  console.log(
    `[set-min-app-version] esto FORZARÁ a todos los usuarios por debajo de ${targetVersion} a actualizar antes de poder usar la app.`,
  );
  console.log(
    `  minVersion actual: ${existingMinVersion ?? "ninguno"} -> nuevo: ${targetVersion}`,
  );
  console.log(
    "  Confirma que el build de esa versión YA está publicado y disponible en las stores.",
  );
  const ok = await confirm("¿Confirmas? (y/N) ");
  if (!ok) return console.log("Cancelado.");

  await ref.set({ minVersion: targetVersion }, { merge: true });
  console.log(`[set-min-app-version] appConfig/mobile.minVersion = "${targetVersion}"`);
}

main().catch((err) => {
  console.error("[set-min-app-version] error:", err.message);
  process.exit(1);
});
