import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import Stripe from "stripe";
import { GoogleGenerativeAI } from "@google/generative-ai";

admin.initializeApp();
const db = admin.firestore();

// Lazy-initialized so module load stays fast (Firebase deploy discovery
// has a 10s timeout on module load; top-level `new Stripe(...)` was
// tripping it in QA where env vars aren't populated yet).
let stripeInstance: Stripe | null = null;
const getStripe = (): Stripe => {
  if (stripeInstance) return stripeInstance;
  const key = process.env.STRIPE_SECRET_KEY || (functions.config() as any).stripe?.secret_key;
  if (!key) {
    throw new functions.https.HttpsError("failed-precondition", "STRIPE_SECRET_KEY no configurado.");
  }
  stripeInstance = new Stripe(key as string, { apiVersion: "2023-10-16" });
  return stripeInstance;
};
const getStripeWebhookSecret = (): string | undefined =>
  process.env.STRIPE_WEBHOOK_SECRET || (functions.config() as any).stripe?.webhook_secret;

// Renamed from createCheckoutSession to avoid collision with the web
// platform's function of the same name deployed to the same Firebase project.
export const createCheckoutSessionMobile = functions
  .runWith({ secrets: ["STRIPE_SECRET_KEY"] })
  .region("europe-west1")
  .https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Debes iniciar sesión.");
  }

  const { plan, priceId } = data;
  if (!plan || !priceId) {
    throw new functions.https.HttpsError("invalid-argument", "Falta el plan o priceId.");
  }

  const uid = context.auth.uid;
  const driverDoc = await db.collection("drivers").where("userId", "==", uid).limit(1).get();
  
  if (driverDoc.empty) {
    throw new functions.https.HttpsError("not-found", "Conductor no encontrado.");
  }

  const driverData = driverDoc.docs[0].data();
  const driverRefId = driverDoc.docs[0].id;
  const userRecord = await admin.auth().getUser(uid);

  let customerId = driverData.stripeCustomerId;

  if (!customerId) {
    // Create new Stripe customer
    const customer = await getStripe().customers.create({
      email: userRecord.email,
      metadata: {
        firebaseUID: uid,
        driverId: driverRefId,
      },
    });
    customerId = customer.id;
    await db.collection("drivers").doc(driverRefId).update({ stripeCustomerId: customerId });
  }

  // Create Checkout Session
  const session = await getStripe().checkout.sessions.create({
    customer: customerId,
    payment_method_types: ["card"],
    mode: "subscription",
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    success_url: `adria://routes?success=true`,
    cancel_url: `adria://plans?canceled=true`,
    metadata: {
      firebaseUID: uid,
      driverId: driverRefId,
      plan: plan,
    },
  });

  return { url: session.url };
});

// Renamed from createPortalSession for the same reason as createCheckoutSessionMobile.
export const createPortalSessionMobile = functions
  .runWith({ secrets: ["STRIPE_SECRET_KEY"] })
  .region("europe-west1")
  .https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Debes iniciar sesión.");
  }

  const uid = context.auth.uid;
  const driverDoc = await db.collection("drivers").where("userId", "==", uid).limit(1).get();
  
  if (driverDoc.empty) {
    throw new functions.https.HttpsError("not-found", "Conductor no encontrado.");
  }

  const customerId = driverDoc.docs[0].data().stripeCustomerId;

  if (!customerId) {
    throw new functions.https.HttpsError("failed-precondition", "No tienes una suscripción activa.");
  }

  const portalSession = await getStripe().billingPortal.sessions.create({
    customer: customerId,
    return_url: `adria://profile`,
  });

  return { url: portalSession.url };
});

// Renamed from stripeWebhook to avoid collision with the web platform's
// webhook. Stripe Dashboard must be configured with this new endpoint URL.
export const stripeWebhookMobile = functions
  .runWith({ secrets: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"] })
  .region("europe-west1")
  .https.onRequest(async (req, res) => {
  const sig = req.headers["stripe-signature"];

  const webhookSecret = getStripeWebhookSecret();
  if (!sig || !webhookSecret) {
    res.status(400).send("Missing signature or webhook secret");
    return;
  }

  let event;
  try {
    event = getStripe().webhooks.constructEvent(req.rawBody, sig, webhookSecret);
  } catch (err: any) {
    functions.logger.error("Webhook signature verification failed.", err.message);
    res.status(400).send(`Webhook Error: ${err.message}`);
    return;
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const driverId = session.metadata?.driverId;
        const plan = session.metadata?.plan;
        
        if (driverId && plan) {
          const subscription = await getStripe().subscriptions.retrieve(session.subscription as string);
          await db.collection("drivers").doc(driverId).update({
            subscriptionPlan: plan,
            subscriptionStatus: "active",
            subscriptionExpiry: new Date(subscription.current_period_end * 1000).toISOString(),
            guidedOnboardingCompleted: true, // Auto-complete if they pay
          });
          functions.logger.info(`Subscription activated for driver ${driverId}`);
        }
        break;
      }
      
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        if (invoice.subscription) {
          const subscription = await getStripe().subscriptions.retrieve(invoice.subscription as string);
          const customerId = invoice.customer as string;
          
          const driverQuery = await db.collection("drivers").where("stripeCustomerId", "==", customerId).get();
          if (!driverQuery.empty) {
            await driverQuery.docs[0].ref.update({
              subscriptionStatus: "active",
              subscriptionExpiry: new Date(subscription.current_period_end * 1000).toISOString(),
            });
            functions.logger.info(`Subscription renewed for customer ${customerId}`);
          }
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = invoice.customer as string;
        
        const driverQuery = await db.collection("drivers").where("stripeCustomerId", "==", customerId).get();
        if (!driverQuery.empty) {
          await driverQuery.docs[0].ref.update({
            subscriptionStatus: "past_due",
          });
          functions.logger.info(`Payment failed for customer ${customerId}, status set to past_due`);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = subscription.customer as string;
        
        const driverQuery = await db.collection("drivers").where("stripeCustomerId", "==", customerId).get();
        if (!driverQuery.empty) {
          await driverQuery.docs[0].ref.update({
            subscriptionStatus: "canceled",
            subscriptionPlan: "free", // Downgrade to free plan
          });
          functions.logger.info(`Subscription canceled for customer ${customerId}, downgraded to free`);
        }
        break;
      }

      default:
        functions.logger.warn(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  } catch (err: any) {
    functions.logger.error("Error processing webhook:", err);
    res.status(500).send(`Server Error: ${err.message}`);
  }
});

// ============================================================
// ADR Signage Validation (Gemini Vision)
// ============================================================

const SIGNAGE_PROMPT = `Eres un inspector experto en señalización ADR según el capítulo 5.3 del Acuerdo Europeo para el Transporte Internacional de Mercancías Peligrosas por Carretera.

Analiza la foto proporcionada del vehículo de transporte y evalúa el cumplimiento de la señalización ADR visible.

CONTEXTO:
- La foto corresponde a una posición concreta del vehículo: {{POSITION}}
- El conductor debe mostrar paneles naranjas, etiquetas de peligro y marcas requeridas según ADR 5.3.
- Señalización esperada típica: paneles naranjas rectangulares (con o sin número UN/Kemler), etiquetas de peligro en forma de rombo según la clase ADR (ej: Clase 3 inflamable, Clase 8 corrosivo), marcas de contaminante acuático cuando aplique, marca de material a temperatura elevada si aplica.
- Para CISTERNAS: exige paneles naranjas con número Kemler/UN y etiquetas de peligro visibles en laterales y trasero.
- Para CARGA GENERAL (bultos): normalmente basta paneles naranjas simples (sin número) delante y detrás.

INSTRUCCIONES DE EVALUACIÓN:
- score: entero 0-100. 100 = cumplimiento total. <60 = no conforme.
- result: "passed" (>=80 y sin incidencias críticas), "warning" (60-79 o incidencias menores/mayores), "failed" (<60 o incidencias críticas).
- vehicle_type: "cisterna" o "carga_general" según lo que veas.
- positions_analyzed: UNA entrada por la posición solicitada ("{{POSITION}}"). Solo incluye otras posiciones si son claramente visibles en la misma foto.
- issues: lista de irregularidades. severity: "critical" (riesgo grave o ausencia total de señalización obligatoria), "major" (señalización incorrecta/ilegible), "minor" (detalle estético, suciedad, etc.).
- summary: 1-2 frases en español con el veredicto.
- adr_class_detected: clase ADR visible (ej: "3", "8", "2.1"). Null si no se detecta.
- un_number_detected: número UN de 4 dígitos (ej: "1203"). Null si no se detecta.

RESPONDE EXCLUSIVAMENTE CON UN JSON VÁLIDO QUE CUMPLA ESTE SCHEMA EXACTO (sin markdown, sin comentarios):

{
  "score": 0,
  "result": "passed" | "warning" | "failed",
  "vehicle_type": "cisterna" | "carga_general",
  "positions_analyzed": [
    {
      "position": "front" | "rear" | "left_side" | "right_side",
      "detected": true | false,
      "compliant": true | false,
      "issues": ["string"]
    }
  ],
  "issues": [
    {
      "position": "front" | "rear" | "left_side" | "right_side",
      "description": "string",
      "severity": "critical" | "major" | "minor"
    }
  ],
  "summary": "string",
  "adr_class_detected": "string | null",
  "un_number_detected": "string | null"
}`;

type SignagePosition = "front" | "rear" | "left_side" | "right_side";
type VehicleType = "cisterna" | "carga_general";
type ValidationResult = "passed" | "warning" | "failed";

interface GeminiSignageResponse {
  score: number;
  result: ValidationResult;
  vehicle_type: VehicleType;
  positions_analyzed: Array<{
    position: SignagePosition;
    detected: boolean;
    compliant: boolean;
    issues: string[];
  }>;
  issues: Array<{
    position: SignagePosition;
    description: string;
    severity: "critical" | "major" | "minor";
  }>;
  summary: string;
  adr_class_detected?: string;
  un_number_detected?: string;
}

let geminiInstance: GoogleGenerativeAI | null = null;
const getGemini = (): GoogleGenerativeAI => {
  if (geminiInstance) return geminiInstance;
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "GEMINI_API_KEY no configurado."
    );
  }
  geminiInstance = new GoogleGenerativeAI(key);
  return geminiInstance;
};

const VALID_POSITIONS: SignagePosition[] = ["front", "rear", "left_side", "right_side"];

const parseSignageResponse = (raw: string): GeminiSignageResponse => {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("Gemini response did not contain JSON");
  }
  const parsed = JSON.parse(jsonMatch[0]);

  const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));
  const result: ValidationResult =
    parsed.result === "passed" || parsed.result === "warning" || parsed.result === "failed"
      ? parsed.result
      : score >= 80
      ? "passed"
      : score >= 60
      ? "warning"
      : "failed";

  const vehicle_type: VehicleType =
    parsed.vehicle_type === "cisterna" ? "cisterna" : "carga_general";

  const positions_analyzed = Array.isArray(parsed.positions_analyzed)
    ? parsed.positions_analyzed
        .filter((p: any) => VALID_POSITIONS.includes(p?.position))
        .map((p: any) => ({
          position: p.position as SignagePosition,
          detected: Boolean(p.detected),
          compliant: Boolean(p.compliant),
          issues: Array.isArray(p.issues) ? p.issues.map(String) : [],
        }))
    : [];

  const issues = Array.isArray(parsed.issues)
    ? parsed.issues
        .filter((i: any) => VALID_POSITIONS.includes(i?.position))
        .map((i: any) => ({
          position: i.position as SignagePosition,
          description: String(i.description || ""),
          severity:
            i.severity === "critical" || i.severity === "major" || i.severity === "minor"
              ? i.severity
              : "minor",
        }))
    : [];

  return {
    score,
    result,
    vehicle_type,
    positions_analyzed,
    issues,
    summary: String(parsed.summary || ""),
    adr_class_detected: parsed.adr_class_detected
      ? String(parsed.adr_class_detected)
      : undefined,
    un_number_detected: parsed.un_number_detected
      ? String(parsed.un_number_detected)
      : undefined,
  };
};

export const analyzeSignagePhoto = functions
  .runWith({
    secrets: ["GEMINI_API_KEY"],
    memory: "512MB",
    timeoutSeconds: 120,
  })
  .region("europe-west1")
  .https.onCall(async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError("unauthenticated", "Debes iniciar sesión.");
    }

    const { imageBase64, position, routeId, driverId } = data ?? {};

    if (!imageBase64 || typeof imageBase64 !== "string") {
      throw new functions.https.HttpsError("invalid-argument", "Falta imageBase64.");
    }
    if (!VALID_POSITIONS.includes(position)) {
      throw new functions.https.HttpsError("invalid-argument", "position inválida.");
    }
    if (!routeId || typeof routeId !== "string") {
      throw new functions.https.HttpsError("invalid-argument", "Falta routeId.");
    }
    if (!driverId || typeof driverId !== "string") {
      throw new functions.https.HttpsError("invalid-argument", "Falta driverId.");
    }
    if (driverId !== context.auth.uid) {
      throw new functions.https.HttpsError(
        "permission-denied",
        "driverId no coincide con el usuario autenticado."
      );
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const imgBuffer = Buffer.from(cleanBase64, "base64");

    const validationRef = db.collection("signageValidations").doc();
    const validationId = validationRef.id;

    const storagePath = `signage/${routeId}/${validationId}.jpg`;
    const bucket = admin.storage().bucket();
    const file = bucket.file(storagePath);

    try {
      await file.save(imgBuffer, {
        metadata: {
          contentType: "image/jpeg",
          metadata: { routeId, driverId, position },
        },
        resumable: false,
      });
    } catch (err: any) {
      functions.logger.error("Storage upload failed", err);
      throw new functions.https.HttpsError("internal", "No se pudo subir la imagen.");
    }

    let photoUrl: string;
    try {
      const [signedUrl] = await file.getSignedUrl({
        action: "read",
        expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
      });
      photoUrl = signedUrl;
    } catch (err: any) {
      functions.logger.warn("Signed URL failed, falling back to gs path", err);
      photoUrl = `gs://${bucket.name}/${storagePath}`;
    }

    let geminiResult: GeminiSignageResponse;
    try {
      const model = getGemini().getGenerativeModel({
        model: "gemini-2.5-flash",
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      });

      const prompt = SIGNAGE_PROMPT.replace(/\{\{POSITION\}\}/g, position);

      const aiResp = await model.generateContent([
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: cleanBase64,
          },
        },
        { text: prompt },
      ]);

      const text = aiResp.response.text();
      geminiResult = parseSignageResponse(text);
    } catch (err: any) {
      functions.logger.error("Gemini analysis failed", err);
      await file.delete().catch(() => undefined);
      throw new functions.https.HttpsError(
        "internal",
        `Error al analizar la imagen: ${err?.message ?? "desconocido"}`
      );
    }

    try {
      await validationRef.set({
        route_id: routeId,
        driver_id: driverId,
        position,
        score: geminiResult.score,
        result: geminiResult.result,
        vehicle_type: geminiResult.vehicle_type,
        positions_analyzed: geminiResult.positions_analyzed,
        issues: geminiResult.issues,
        summary: geminiResult.summary,
        adr_class_detected: geminiResult.adr_class_detected ?? null,
        un_number_detected: geminiResult.un_number_detected ?? null,
        photo_url: photoUrl,
        storage_path: storagePath,
        created_at: admin.firestore.FieldValue.serverTimestamp(),
      });
    } catch (err: any) {
      functions.logger.error("Firestore write failed", err);
      throw new functions.https.HttpsError("internal", "No se pudo guardar la validación.");
    }

    return {
      ...geminiResult,
      validationId,
    };
  });

// ============================================================
// Document Data Extraction (Gemini Vision)
// ============================================================

const DOCUMENT_PROMPT = `Eres un experto en documentos de transporte de mercancías peligrosas (ADR) y documentación logística internacional.

Analiza la(s) imagen(es) del documento de transporte proporcionada(s) y extrae la siguiente información.

INSTRUCCIONES:
- extraer el nombre o razón social del expedidor (remitente/shipper).
- extraer el nombre o razón social del destinatario (consignee).
- detectar TODAS las mercancías peligrosas listadas en el documento. Para cada una:
  - un: número UN de 4 dígitos (ej: "1202", "1789", "3082")
  - class: clase ADR / división (ej: "3", "8", "2.1", "6.1")
  - name: nombre propio de transporte (proper shipping name) en español
  - quantity: cantidad numérica
  - unit: unidad (L, kg, m³, etc.)
- Si no se detecta alguna información, deja el campo como string vacío "" o array vacío [].
- Para mercancías NO peligrosas visibles en el documento, inclúyelas también en dangerousGoods pero sin número UN (un: "").

RESPONDE EXCLUSIVAMENTE CON UN JSON VÁLIDO QUE CUMPLA ESTE SCHEMA EXACTO (sin markdown, sin comentarios):

{
  "expeditorName": "string",
  "recipientName": "string",
  "dangerousGoods": [
    {
      "un": "string",
      "class": "string",
      "name": "string",
      "quantity": "string",
      "unit": "string"
    }
  ]
}`;

interface ExtractedDocumentData {
  expeditorName: string;
  recipientName: string;
  dangerousGoods: Array<{
    un: string;
    class: string;
    name: string;
    quantity: string;
    unit: string;
  }>;
}

const parseDocumentResponse = (raw: string): ExtractedDocumentData => {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("Gemini response did not contain JSON");
  }
  const parsed = JSON.parse(jsonMatch[0]);

  const goods = Array.isArray(parsed.dangerousGoods)
    ? parsed.dangerousGoods.map((g: any) => ({
        un: String(g?.un ?? ""),
        class: String(g?.class ?? ""),
        name: String(g?.name ?? ""),
        quantity: String(g?.quantity ?? ""),
        unit: String(g?.unit ?? ""),
      }))
    : [];

  return {
    expeditorName: String(parsed.expeditorName ?? ""),
    recipientName: String(parsed.recipientName ?? ""),
    dangerousGoods: goods,
  };
};

export const extractDocumentData = functions
  .runWith({
    secrets: ["GEMINI_API_KEY"],
    memory: "512MB",
    timeoutSeconds: 120,
  })
  .region("europe-west1")
  .https.onCall(async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError("unauthenticated", "Debes iniciar sesión.");
    }

    const { fileUrls } = data ?? {};

    if (!Array.isArray(fileUrls) || fileUrls.length === 0) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Se requiere un array fileUrls con al menos una imagen."
      );
    }

    if (fileUrls.length > 10) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Máximo 10 imágenes por documento."
      );
    }

    const model = getGemini().getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });

    const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];

    for (const url of fileUrls.slice(0, 10)) {
      try {
        const imgResponse = await fetch(url);
        if (!imgResponse.ok) {
          functions.logger.warn(`Failed to fetch image: ${url}`);
          continue;
        }
        const buffer = Buffer.from(await imgResponse.arrayBuffer());
        const base64Data = buffer.toString("base64");
        parts.push({
          inlineData: { mimeType: "image/jpeg", data: base64Data },
        });
      } catch (err: any) {
        functions.logger.warn(`Error fetching image ${url}:`, err.message);
      }
    }

    if (parts.length === 0) {
      throw new functions.https.HttpsError(
        "internal",
        "No se pudo procesar ninguna de las imágenes proporcionadas."
      );
    }

    parts.push({ text: DOCUMENT_PROMPT });

    let geminiResult: ExtractedDocumentData;
    try {
      const aiResp = await model.generateContent(parts);
      const text = aiResp.response.text();
      geminiResult = parseDocumentResponse(text);
    } catch (err: any) {
      functions.logger.error("Gemini document extraction failed", err);
      throw new functions.https.HttpsError(
        "internal",
        `Error al extraer datos del documento: ${err?.message ?? "desconocido"}`
      );
    }

    return geminiResult;
  });

