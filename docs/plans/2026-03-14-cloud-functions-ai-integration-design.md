# Design: Cloud Functions AI Integration (Mobile App)

**Date:** 2026-03-14
**Project:** Adria Driver App v1
**Scope:** Conectar la app móvil a las Cloud Functions existentes para habilitar los 2 features de IA

---

## Problema

La app móvil tiene la UI completa para:
1. Escaneo de señalización ADR (signage) — `app/signage/camera.tsx` + `result.tsx`
2. Digitalización de documentos ADR — `app/document/digitize.tsx` + `digitize-review.tsx`

Pero ambos features usan datos simulados (mock/setTimeout) por dos razones:
1. `lib/firebase.ts` inicializa Cloud Functions **sin región** (`functions()`), cuando las funciones están en `europe-west1` → todas las llamadas fallan
2. `extractDocumentData` no existe como Cloud Function (la web la llama directamente con Gemini SDK client-side, lo que no es posible en mobile por seguridad de API key)

---

## Solución

### A. Fix región en `adria_app_v1/lib/firebase.ts`
Cambiar `functions()` por `functions().useRegion('europe-west1')` usando la sintaxis de `@react-native-firebase`.

### B. Crear Cloud Function `extractDocumentData` en `adria-platform-v1/functions/src/ai/`
- Misma arquitectura que `analyzeSignagePhoto.ts` (ya existe y funciona)
- Toma `imageBase64` + `mimeType` + `driverId`
- Usa el prompt `ADR_EXTRACTION_PROMPT` del web (`aiDigitizationService.ts`) — ya probado y funcional
- Llama Gemini 2.5 Flash REST API con la imagen
- Guarda el resultado en Firestore `digitizedDocuments`
- Retorna `ExtractedDocumentData` compatible con el tipo del mobile

### C. Exportar `extractDocumentData` en `functions/src/index.ts`

### D. Reemplazar mock en `digitize-review.tsx`
Cambiar `simulateAIExtraction` por llamada real a `cloudFunctions.httpsCallable('extractDocumentData')`.

### E. Deploy Cloud Functions
Build y deploy de las funciones al proyecto `adria-v1-qa`.

---

## Arquitectura

```
Mobile App (adria_app_v1)
├── lib/firebase.ts          ← FIX: agregar región europe-west1
├── services/signageService.ts  ← Ya correcto, solo faltaba región
└── app/document/digitize-review.tsx  ← Reemplazar simulateAIExtraction

Firebase Cloud Functions (adria-platform-v1/functions)
└── src/ai/
    ├── analyzeSignagePhoto.ts  ← Ya existe ✅
    └── extractDocumentData.ts  ← NUEVA ← porta prompt de aiDigitizationService.ts
```

---

## Tipos de respuesta

`extractDocumentData` Cloud Function retorna:
```typescript
{
  documentNumber?: string;
  shipperName: string;
  shipperAddress: string;
  consigneeName: string;
  consigneeAddress: string;
  transportDate?: string;       // YYYY-MM-DD
  vehiclePlate?: string;
  driverName?: string;
  dangerousGoods: Array<{
    unNumber: string;           // 4 dígitos
    properShippingName: string;
    classDivision: string;
    packingGroup?: string;      // I, II o III
    quantity: number;
    unit: string;
  }>;
  confidence: number;           // 0-1
  digitizedDocId: string;       // ID del doc en Firestore
}
```

---

## Archivos afectados

| Archivo | Acción | Repo |
|---|---|---|
| `lib/firebase.ts` | Editar — fix región | adria_app_v1 |
| `app/document/digitize-review.tsx` | Editar — llamada real | adria_app_v1 |
| `functions/src/ai/extractDocumentData.ts` | Crear nuevo | adria-platform-v1 |
| `functions/src/index.ts` | Editar — exportar | adria-platform-v1 |
