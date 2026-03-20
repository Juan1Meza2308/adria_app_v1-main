# Cloud Functions AI Integration — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Conectar la app móvil a las Cloud Functions de Firebase para habilitar escaneo de señalización ADR y digitalización de documentos con Gemini IA.

**Architecture:** La app móvil llama Cloud Functions via `@react-native-firebase/functions` (región `europe-west1`). La función `analyzeSignagePhoto` ya existe — solo falta corregir la región. La función `extractDocumentData` se crea nueva portando el prompt del servicio web. Ambas usan Gemini 2.5 Flash via REST API con la `GEMINI_API_KEY` configurada en el entorno de Cloud Functions.

**Tech Stack:** React Native + Expo, `@react-native-firebase/functions` v23, Firebase Cloud Functions v5 (Node 20), Gemini 2.5 Flash REST API, TypeScript.

---

## Contexto crítico

- **Proyecto Firebase:** `adria-v1-qa` (ver `google-services.json` en la app)
- **Región de las funciones:** `europe-west1` (ver `analyzeSignagePhoto.ts` y `cercaliaRouting.ts`)
- **Funciones ya desplegadas:** `analyzeSignagePhoto`, `calculateADRRoute`, funciones Algolia, Stripe, email
- **API key Gemini:** se lee de `process.env.GEMINI_API_KEY` en las funciones — se debe verificar que esté configurada en Firebase
- **Prompt de extracción:** ya existe y está probado en `adria-platform-v1/src/services/aiDigitizationService.ts`

---

## Task 1: Corregir región de Cloud Functions en la app móvil

**Files:**
- Modify: `adria_app_v1/lib/firebase.ts`

**Step 1: Entender el problema**

`functions()` sin argumento conecta a `us-central1` por defecto. Las funciones están en `europe-west1`. Resultado: todas las llamadas fallan con error de "not found".

**Step 2: Editar `lib/firebase.ts`**

```typescript
// ANTES:
export const cloudFunctions = functions();

// DESPUÉS:
export const cloudFunctions = functions().useRegion('europe-west1');
```

El método `.useRegion()` es el estándar de `@react-native-firebase/functions` v23 para especificar la región.

**Step 3: Verificar**

Buscar cualquier otro lugar en la app donde se instancien funciones directamente:

```bash
grep -r "functions()" adria_app_v1/ --include="*.ts" --include="*.tsx"
```

Si hay otros usos, corregirlos también.

**Step 4: Commit**

```bash
cd C:/Cooweb/Adria/adria_app_v1
git add lib/firebase.ts
git commit -m "fix: set europe-west1 region for Cloud Functions"
```

---

## Task 2: Crear Cloud Function `extractDocumentData`

**Files:**
- Create: `adria-platform-v1/functions/src/ai/extractDocumentData.ts`

**Step 1: Crear el archivo**

Esta función es paralela a `analyzeSignagePhoto.ts`. Usa el mismo patrón: recibe base64, llama Gemini REST, guarda en Firestore, retorna resultado.

El prompt viene de `adria-platform-v1/src/services/aiDigitizationService.ts` (la constante `ADR_EXTRACTION_PROMPT`).

```typescript
/**
 * extractDocumentData Cloud Function
 *
 * Secure proxy for Gemini 2.5 Flash to extract data from ADR transport documents.
 * Called from the mobile app — Gemini API key never exposed to the client.
 */

import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

// Prompt idéntico al de aiDigitizationService.ts (web) — probado en producción
const ADR_EXTRACTION_PROMPT = `Eres un experto en análisis de documentos de transporte de mercancías peligrosas según el ADR (Acuerdo Europeo sobre Transporte Internacional de Mercancías Peligrosas por Carretera).

Analiza el documento proporcionado y extrae la siguiente información en formato JSON. Si un campo no está presente o no es legible, déjalo como null.

INSTRUCCIONES CRÍTICAS DE FORMATO:
- Para CANTIDADES: Extrae el número EXACTO como está escrito. Usa punto como decimal si es necesario (ej: 16800, 16.5, 1234.56)
- Para FECHAS: Convierte SIEMPRE a formato YYYY-MM-DD. El año debe ser razonable (2020-2028). Si ves 18/03/2025, devuelve "2025-03-18"
- Para GRUPO DE EMBALAJE: Usa SOLO números romanos I, II o III. Si ves "1", "2", "3" o "PG1", etc., convierte a I, II, III
- Para MATRÍCULAS: Formato español típico es 4 números + 3 letras (ej: 1234ABC)
- Para NOMBRES: Lee EXACTAMENTE como aparece. Si hay múltiples nombres en diferentes campos, identifica cuál es el CONDUCTOR
- Si un campo NO es legible claramente, indica null en vez de adivinar

Responde SOLO con el JSON, sin explicaciones adicionales:

{
  "documentNumber": "número del documento si está visible",
  "shipperName": "nombre del expedidor/remitente",
  "shipperAddress": "dirección del expedidor",
  "shipperContact": "teléfono o email del expedidor",
  "consigneeName": "nombre del destinatario",
  "consigneeAddress": "dirección del destinatario",
  "consigneeContact": "teléfono o email del destinatario",
  "transportDate": "fecha en formato YYYY-MM-DD",
  "vehiclePlate": "matrícula del vehículo (sin espacios ni guiones)",
  "driverName": "nombre COMPLETO del conductor que figura en el documento",
  "driverPhone": "teléfono del conductor",
  "driverAdrCertificate": "número del certificado ADR del conductor",
  "dangerousGoods": [
    {
      "unNumber": "número UN de 4 dígitos (ej: 1203)",
      "properShippingName": "denominación oficial de transporte",
      "classDivision": "clase/división ADR (ej: 3, 4.1, 6.1)",
      "packingGroup": "grupo de embalaje en números romanos: I, II o III",
      "quantity": número de cantidad como número (sin separadores de miles),
      "unit": "unidad (kg, L, etc.)",
      "packagingType": "tipo de embalaje",
      "numberOfPackages": número de bultos
    }
  ],
  "confidence": número entre 0 y 1 indicando la confianza en la extracción
}

VALIDACIONES OBLIGATORIAS:
- Los números UN tienen EXACTAMENTE 4 dígitos (0000-9999)
- Las clases ADR válidas: 1, 1.1-1.6, 2, 2.1-2.3, 3, 4.1-4.3, 5.1-5.2, 6.1-6.2, 7, 8, 9
- Los grupos de embalaje SOLO son I, II o III (números romanos)
- La fecha de transporte debe tener año entre 2020 y 2028
- Si detectas múltiples mercancías peligrosas, inclúyelas todas en el array
- Asigna un confidence más bajo (0.3-0.5) si hay datos poco legibles o dudosos`;

interface ExtractDocumentRequest {
  imageBase64: string;
  mimeType: string; // "image/jpeg" | "image/png" | "application/pdf"
  driverId: string;
  documentId?: string; // si viene de un documento existente
}

/**
 * Extract ADR transport document data using Gemini 2.5 Flash.
 * Saves the result to Firestore digitizedDocuments collection.
 */
export const extractDocumentData = functions
  .region("europe-west1")
  .runWith({ timeoutSeconds: 90, memory: "512MB" })
  .https.onCall(async (data: ExtractDocumentRequest, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Authentication required",
      );
    }

    const { imageBase64, mimeType, driverId, documentId } = data;

    if (!imageBase64 || !mimeType) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "imageBase64 and mimeType are required",
      );
    }

    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
    if (!GEMINI_API_KEY) {
      throw new functions.https.HttpsError(
        "internal",
        "Gemini API key not configured",
      );
    }

    const GEMINI_MODEL = "gemini-2.5-flash";
    const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

    const body = {
      contents: [
        {
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageBase64,
              },
            },
            { text: ADR_EXTRACTION_PROMPT },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        topP: 0.95,
        maxOutputTokens: 4096,
      },
    };

    const response = await fetch(GEMINI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new functions.https.HttpsError(
        "internal",
        `Gemini API error ${response.status}: ${errText}`,
      );
    }

    const geminiData = await response.json();
    const rawText: string =
      geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new functions.https.HttpsError(
        "internal",
        "Could not parse Gemini response",
      );
    }

    let extractedResult: Record<string, unknown>;
    try {
      extractedResult = JSON.parse(jsonMatch[0]);
    } catch {
      throw new functions.https.HttpsError(
        "internal",
        "Invalid JSON in Gemini response",
      );
    }

    // Save to Firestore
    const db = admin.firestore();
    const docRef = await db.collection("digitizedDocuments").add({
      driver_id: driverId ?? context.auth.uid,
      document_id: documentId ?? null,
      extracted_data: extractedResult,
      raw_text: rawText,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { ...extractedResult, digitizedDocId: docRef.id };
  });
```

**Step 2: Verificar que el archivo no tiene errores de TypeScript**

```bash
cd C:/Cooweb/Adria/adria-platform-v1/functions
npm run build 2>&1
```

Esperado: compilación sin errores.

---

## Task 3: Exportar `extractDocumentData` en index.ts

**Files:**
- Modify: `adria-platform-v1/functions/src/index.ts`

**Step 1: Agregar la exportación**

Al final del bloque de AI Functions, agregar:

```typescript
// AI Functions (mobile app proxy — Gemini key never exposed to client)
export { analyzeSignagePhoto } from "./ai/analyzeSignagePhoto";
export { extractDocumentData } from "./ai/extractDocumentData";
```

**Step 2: Build de verificación**

```bash
cd C:/Cooweb/Adria/adria-platform-v1/functions
npm run build 2>&1
```

Esperado: sin errores, carpeta `lib/` actualizada.

**Step 3: Commit**

```bash
cd C:/Cooweb/Adria/adria-platform-v1
git add functions/src/ai/extractDocumentData.ts functions/src/index.ts
git commit -m "feat: add extractDocumentData Cloud Function for mobile ADR document digitization"
```

---

## Task 4: Verificar GEMINI_API_KEY en Cloud Functions

**Step 1: Verificar que la variable está configurada**

```bash
cd C:/Cooweb/Adria/adria-platform-v1
firebase functions:secrets:access GEMINI_API_KEY 2>&1
```

Si no existe o da error, configurarla:

```bash
firebase functions:secrets:set GEMINI_API_KEY
# Pegar el valor cuando lo pida
```

O con la sintaxis de entorno (si usan `.env` en functions):

```bash
# Crear/editar adria-platform-v1/functions/.env.local
GEMINI_API_KEY=tu_clave_aqui
```

**Step 2: Verificar en Firebase Console**

Ir a Firebase Console → Functions → Variables de entorno (o Secrets) y confirmar que `GEMINI_API_KEY` existe para el proyecto `adria-v1-qa`.

---

## Task 5: Deploy de las Cloud Functions

**Step 1: Deploy solo de las funciones AI**

```bash
cd C:/Cooweb/Adria/adria-platform-v1
firebase deploy --only functions:extractDocumentData,functions:analyzeSignagePhoto
```

Esperado: ambas funciones desplegadas sin errores en `europe-west1`.

**Step 2: Verificar en Firebase Console**

Confirmar que `extractDocumentData` aparece en la lista de funciones desplegadas.

---

## Task 6: Reemplazar mock en `digitize-review.tsx`

**Files:**
- Modify: `adria_app_v1/app/document/digitize-review.tsx`

**Step 1: Entender la estructura actual**

El archivo usa `simulateAIExtraction(base64)` que retorna datos hardcodeados después de 2.5s. La UI ya muestra `expeditorName`, `recipientName`, y `dangerousGoods`.

**Step 2: Reemplazar la función mock por llamada real**

Eliminar la función `simulateAIExtraction` y reemplazar la lógica de `runExtraction`:

```typescript
import { cloudFunctions } from '../../lib/firebase';

const extractDocumentFn = cloudFunctions.httpsCallable('extractDocumentData');

// Reemplazar runExtraction:
const runExtraction = async () => {
  setLoading(true);
  try {
    const result = await extractDocumentFn({
      imageBase64: imageBase64,
      mimeType: 'image/jpeg',
      driverId: '', // se puede obtener del authStore si hace falta
      documentId: documentId ?? null,
    });

    const data = result.data as any;

    // Mapear al formato que usa la UI actual
    setExtractedData({
      expeditorName: data.shipperName ?? '',
      expeditorAddress: data.shipperAddress ?? '',
      recipientName: data.consigneeName ?? '',
      recipientAddress: data.consigneeAddress ?? '',
      transportDate: data.transportDate ?? '',
      vehiclePlate: data.vehiclePlate ?? '',
      driverName: data.driverName ?? '',
      confidence: data.confidence ?? 0,
      dangerousGoods: (data.dangerousGoods ?? []).map((g: any) => ({
        un: g.unNumber,
        class: g.classDivision,
        name: g.properShippingName,
        quantity: String(g.quantity),
        unit: g.unit,
      })),
    });
  } catch (error: any) {
    console.error('Error extracting document:', error);
    Alert.alert(
      'Error de extracción',
      'No se pudo procesar el documento. Intenta con una foto más clara.',
      [{ text: 'Reintentar', onPress: handleRetake }]
    );
  } finally {
    setLoading(false);
  }
};
```

**Step 3: Agregar import de Alert si no está**

```typescript
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
```

**Step 4: Actualizar la UI para mostrar los campos extra**

Si el `extractedData` ahora tiene `expeditorAddress`, `recipientAddress`, `vehiclePlate`, etc., mostrarlos en la pantalla de review (FormField adicionales bajo los existentes).

**Step 5: Commit**

```bash
cd C:/Cooweb/Adria/adria_app_v1
git add app/document/digitize-review.tsx
git commit -m "feat: connect digitize-review to extractDocumentData Cloud Function"
```

---

## Task 7: Prueba end-to-end

**Step 1: Probar `analyzeSignagePhoto` (ya existente)**

1. Abrir la app en dispositivo/emulador
2. Ir a una ruta → "Validar señal"
3. Tomar foto de un vehículo (o cualquier imagen)
4. Verificar que no hay error de "region" ni "not found"
5. Verificar en Firebase Console → Firestore → `signageValidations` que apareció un documento nuevo

**Step 2: Probar `extractDocumentData` (nueva)**

1. En la app, ir a Dashboard → "Escanear IA" (o desde Documentos)
2. Tomar foto de un documento (o página de texto con datos)
3. Verificar que la pantalla de review muestra datos reales (no los mock)
4. Verificar en Firebase Console → Firestore → `digitizedDocuments` que apareció un documento nuevo

**Step 3: Verificar logs en Firebase**

```bash
firebase functions:log --only extractDocumentData
firebase functions:log --only analyzeSignagePhoto
```

---

## Notas de troubleshooting

### Error: "INTERNAL — Gemini API key not configured"
→ La variable `GEMINI_API_KEY` no está en el entorno de Cloud Functions. Configurarla via `firebase functions:secrets:set GEMINI_API_KEY` o en Firebase Console.

### Error: "NOT_FOUND" al llamar la función
→ La región sigue siendo incorrecta. Verificar que `lib/firebase.ts` usa `.useRegion('europe-west1')` y que el build de la app usa ese cambio.

### Error: "UNAUTHENTICATED"
→ El usuario no está autenticado cuando llama la función. Verificar que el flow de auth completa antes de la llamada.

### Timeout en extracción
→ Gemini puede tardar 15-30s con PDFs grandes. El timeout de la función es 90s. Si sigue fallando, reducir el tamaño de la imagen antes de enviar (comprimir a 1080px máx).
