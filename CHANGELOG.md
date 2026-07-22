# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Unreleased]

## [1.4.3] - 2026-07-21
### Changed
- Flujo de documento simplificado: se elimina el paso obligatorio de firma. Ahora "Aprobar documento" crea la ruta directamente desde estado draft/pending. La firma digital se conserva como código (reversible) pero ya no bloquea el despacho.

## [1.4.1] - 2026-07-21
### Changed
- Se subió el `targetSdkVersion` y `compileSdkVersion` a Android 16 (API 36) para cumplir el requisito de Google Play (obligatorio para publicar actualizaciones a partir del 31/08/2026). Sin cambios funcionales para el conductor. Se sincronizaron las versiones nativas de Android con `app.json` (`versionCode` 17, `versionName` 1.4.1), que en `1.4.0` habían quedado desfasadas.

## [1.4.0] - 2026-07-21
### Added
- Cálculo de ruta ADR vía Cloud Function `calculateADRRoute` (paridad con la web).

### Fixed
- El aviso de "Contaminante del mar" (y "Cantidad limitada") marcado al revisar una mercancía peligrosa no se mostraba en el detalle del documento guardado ni en la verificación pública por QR, aunque el dato sí quedaba guardado correctamente.