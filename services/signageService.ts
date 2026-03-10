import { supabase } from '../lib/supabase';
import { GeminiSignageResponse, SignagePosition, SignageValidation } from '../types/signage';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '';
const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

const ADR_PROMPT = `Eres un inspector experto en señalización ADR (Acuerdo Europeo sobre Transporte Internacional de Mercancías Peligrosas por Carretera), especializado en el apartado 5.3 que regula la señalización de unidades de transporte.

Analiza la imagen del vehículo de mercancías peligrosas y evalúa el cumplimiento de las normas ADR 5.3.

## REGLAS ESPECÍFICAS POR POSICIÓN

### PANEL NARANJA (Obligatorio en todas las posiciones)
- Color: Naranja RAL 2011 reflectante
- Dimensiones mínimas: 400mm x 300mm (ancho x alto)
- Borde negro de 15mm
- Retroreflectante y visible a distancia

### FRONTAL (panel naranja SIN rombos de peligro)
- Solo panel naranja rectangular
- Sin número de peligro ni número ONU en cisterna vacía sin limpiar
- En carga general: panel naranja vacío (sin inscripciones) o con número de peligro/ONU si aplica

### TRASERA (panel naranja + rombos de peligro obligatorios)
- Panel naranja con número de peligro (arriba) y número ONU (abajo) separados por línea negra horizontal
- Número de peligro: 2-3 dígitos indicando el tipo de peligro
- Número ONU (UN): 4 dígitos identificando la sustancia
- Rombo(s) de peligro: mínimo 250x250mm, ángulo 45°

### LATERAL IZQUIERDO Y DERECHO (solo cisternas, opcional en carga general)
- En cisternas: mismos requisitos que la parte trasera
- En vehículos de carga general: no requerido salvo mercancías específicas

## CLASES ADR Y SUS COLORES/SÍMBOLOS
- Clase 1: Explosivos → Naranja con símbolo de bomba
- Clase 2: Gases → Verde (inflamable), rojo (inflamable), blanco (tóxico)
- Clase 3: Líquidos inflamables → Rojo con llama
- Clase 4.1: Sólidos inflamables → Blanco con rayas rojas
- Clase 4.2: Espontáneamente inflamables → Blanco/rojo mitad
- Clase 4.3: Peligrosos en contacto con agua → Azul
- Clase 5.1: Comburentes → Amarillo con llama sobre círculo
- Clase 5.2: Peróxidos orgánicos → Amarillo/rojo mitad
- Clase 6.1: Sustancias tóxicas → Blanco con calavera
- Clase 6.2: Sustancias infecciosas → Blanco con biohazard
- Clase 7: Radioactivo → Amarillo/blanco con trébol
- Clase 8: Corrosivos → Blanco/negro con líquido corrosivo
- Clase 9: Misceláneos → Blanco con rayas negras verticales

## ANÁLISIS REQUERIDO (7 pasos)
1. Identifica el tipo de vehículo (cisterna o carga general)
2. Identifica la posición de la cámara (frontal, trasera, lateral izquierdo, lateral derecho)
3. Detecta la presencia del panel naranja ADR
4. Evalúa dimensiones, color y estado del panel naranja
5. Para posición trasera/laterales: verifica número de peligro, número ONU y su legibilidad
6. Detecta y evalúa los rombos de peligro (clase ADR, colores, dimensiones)
7. Identifica cualquier irregularidad: suciedad, daños, mala colocación, ausencias

## RESPUESTA JSON (responde ÚNICAMENTE con este JSON, sin texto adicional)
{
  "score": <número 0-100>,
  "result": <"passed" | "warning" | "failed">,
  "vehicle_type": <"cisterna" | "carga_general">,
  "positions_analyzed": [
    {
      "position": <"front" | "rear" | "left_side" | "right_side">,
      "detected": <boolean>,
      "compliant": <boolean>,
      "issues": [<string>]
    }
  ],
  "issues": [
    {
      "position": <"front" | "rear" | "left_side" | "right_side">,
      "description": <string en español>,
      "severity": <"critical" | "major" | "minor">
    }
  ],
  "summary": <string en español, máximo 2 frases>,
  "adr_class_detected": <string o null>,
  "un_number_detected": <string o null>
}

Criterios de score:
- 80-100: passed (verde) — señalización correcta
- 50-79: warning (amarillo) — deficiencias menores corregibles
- 0-49: failed (rojo) — incumplimiento grave, no debe circular`;

export async function analyzeSignageWithGemini(
  base64Image: string,
  position: SignagePosition
): Promise<GeminiSignageResponse> {
  const positionLabel: Record<SignagePosition, string> = {
    front: 'FRONTAL del vehículo',
    rear: 'TRASERA del vehículo',
    left_side: 'LATERAL IZQUIERDO del vehículo',
    right_side: 'LATERAL DERECHO del vehículo',
  };

  const promptWithPosition = `${ADR_PROMPT}\n\nIMPORTANTE: Esta imagen corresponde a la vista ${positionLabel[position]}. Aplica las reglas específicas para esta posición.`;

  const body = {
    contents: [
      {
        parts: [
          { text: promptWithPosition },
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Image,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      topP: 0.95,
      maxOutputTokens: 2048,
    },
  };

  const response = await fetch(GEMINI_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No se pudo parsear la respuesta de Gemini');
  }

  return JSON.parse(jsonMatch[0]) as GeminiSignageResponse;
}

export async function saveSignageValidation(
  routeId: string,
  driverId: string,
  position: SignagePosition,
  geminiResult: GeminiSignageResponse
): Promise<string> {
  const { data, error } = await supabase
    .from('signage_validations')
    .insert({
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
    })
    .select('id')
    .single();

  if (error) throw new Error(error.message);
  return data.id;
}

export async function getRouteSignageHistory(
  routeId: string
): Promise<SignageValidation[]> {
  const { data, error } = await supabase
    .from('signage_validations')
    .select('*')
    .eq('route_id', routeId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as SignageValidation[];
}
