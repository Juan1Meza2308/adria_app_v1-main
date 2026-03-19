# PRD: Onboarding Guiado y Planes de Suscripcion ADRIA

## Introduccion / Overview

Este PRD cubre la implementacion completa del sistema de **onboarding guiado** y **planes de suscripcion** para la plataforma ADRIA, segun la especificacion tecnica del documento "ADRIA Onboarding y Planes". El objetivo es transformar el onboarding actual (formulario de recogida de datos) en una **experiencia guiada educativa** que prepare a conductores y empresas para usar ADRIA, y redisenar los planes de suscripcion para alinearlos con el modelo de negocio definido (Conductor 99EUR/ano, Conductor PRO 149EUR/ano, Empresa a medida).

---

## Audit de Estado Actual vs Especificacion

### RESUMEN EJECUTIVO

| Area | Estado | Detalle |
|------|--------|---------|
| Registro (Paso 0) | IMPLEMENTADO | Auth con Firebase, seleccion de rol, alta empresa/conductor |
| Onboarding Conductor (5 pantallas guiadas) | NO IMPLEMENTADO | Existe onboarding de recogida de datos, NO el flujo guiado del spec |
| Onboarding Empresa (5 pantallas guiadas) | NO IMPLEMENTADO | Existe onboarding de recogida de datos, NO el flujo guiado del spec |
| Planes de Suscripcion (3 planes) | PARCIAL - DESALINEADO | Existen 4 planes con precios diferentes al spec |
| Integracion Stripe | NO IMPLEMENTADO | Solo mock en `paymentService.ts` |
| Activadores de Suscripcion | NO IMPLEMENTADO | No hay logica de trigger por fin de onboarding ni uso de rutas |
| Trial / Limites | PARCIAL | Existe status `trial` pero sin duracion ni logica de expiracion |
| Rutas ADR | PARCIAL (85%) | Cercalia integrado, falta optimizacion ADR completa |
| Chequeo Visual Vehiculo (PRO) | NO IMPLEMENTADO | Solo mockup de gestion de vehiculos |
| Informes Anuales (Empresa) | IMPLEMENTADO | Completo en `informeAnualService.ts` |
| Multi-vehiculo / Multi-conductor | IMPLEMENTADO | CRUD completo de conductores y vehiculos por empresa |

---

### ANALISIS DETALLADO POR AREA

#### 1. ONBOARDING ACTUAL vs ONBOARDING SPEC

**Lo que EXISTE** (`src/pages/Onboarding.tsx` - 1058 lineas):
- Formulario multi-paso de **recogida de datos administrativos**
- Conductor: Bienvenida > Datos Personales > Licencia/ADR > Situacion Laboral > Documentacion > Resumen
- Empresa: Bienvenida > Datos Personales > Datos Empresa > Datos Legales > Autorizaciones > Resumen
- Persistencia en Firestore, marca `onboardingCompleted` en perfil

**Lo que PIDE el spec** (totalmente diferente):
- Flujo **educativo/guiado** de 5 pantallas orientado a preparar al conductor para el trabajo diario
- Conductor: Bienvenida ADRIA > Cabina (checklist + PDFs) > Equipacion/Vehiculo > Trabajo Diario > Ayuda/Cierre
- Empresa: Bienvenida > Que hacer primero > Conductores > Informes/Control > Soporte

**CONCLUSION**: Son dos flujos DIFERENTES. El actual recoge datos; el spec guia al usuario. Se necesita un **segundo flujo de onboarding guiado** que se ejecute DESPUES del onboarding de datos, o integrar ambos en un flujo unificado.

#### 2. PLANES DE SUSCRIPCION

**Lo que EXISTE** (`src/services/subscriptionService.ts`):
| Plan | Precio | Docs/mes | Conductores |
|------|--------|----------|-------------|
| Free | 0 EUR/mes | 10 | 2 |
| Basic | 29 EUR/mes | 50 | 10 |
| Professional | 99 EUR/mes | 200 | 50 |
| Enterprise | 299 EUR/mes | Ilimitado | Ilimitado |

**Lo que PIDE el spec**:
| Plan | Precio | Incluye |
|------|--------|---------|
| Conductor | 99 EUR/ano | Rutas ADR, Archivo, Checklist, Soporte basico |
| Conductor PRO | 149 EUR/ano | Todo lo anterior + Chequeo visual del vehiculo |
| Empresa | A medida | Multi-vehiculo, Multi-conductor, Informes anuales |

**DIVERGENCIAS CRITICAS**:
- Pricing: Mensual vs Anual
- Nombres de planes: free/basic/professional/enterprise vs conductor/conductor_pro/empresa
- Modelo: Por volumen (docs/conductores) vs Por funcionalidades (rutas, checklist, chequeo visual)
- Target: Los planes actuales son B2B (empresa-centricos); el spec tiene planes B2C (conductor-centricos)

#### 3. STRIPE

**Lo que EXISTE** (`src/services/paymentService.ts` - 334 lineas):
- Mock completo: `processPayment()` simula pago con 95% exito
- Historial de pagos en Firestore (`paymentHistory` collection)
- URLs de factura mock
- Estructura lista para reemplazo por Stripe real

**Lo que FALTA**:
- Stripe SDK (`@stripe/stripe-js`, `@stripe/react-stripe-js`)
- Checkout Session / Payment Intent
- Webhooks para activacion/desactivacion
- Customer Portal para gestion de suscripcion
- Renovacion automatica anual

#### 4. ACTIVADORES DE SUSCRIPCION

**Lo que EXISTE**: Nada especifico.

**Lo que PIDE el spec**:
- Trigger al finalizar onboarding guiado > mostrar pantalla de planes
- Trigger al usar calculador de rutas ADR > mostrar planes si no suscrito
- Trigger por limite de rutas o fin de periodo trial

#### 5. CHEQUEO VISUAL DEL VEHICULO (Feature PRO)

**Lo que EXISTE**: `src/pages/Vehicles.tsx` con listado, estados, fechas de mantenimiento (mock data).

**Lo que FALTA**:
- Flujo de inspeccion visual con checklist
- Captura fotografica (camara del dispositivo)
- Verificacion de paneles naranja ADR (vision inteligente mencionada en spec P3)
- Gating por plan PRO

---

## Goals

- **G1**: Implementar el onboarding guiado de 5 pantallas para conductores segun spec exacto
- **G2**: Implementar el onboarding guiado de 5 pantallas para empresas segun spec exacto
- **G3**: Redisenar planes de suscripcion para alinear con modelo de negocio (Conductor/PRO/Empresa)
- **G4**: Integrar Stripe como pasarela de pago con webhooks y renovacion automatica
- **G5**: Implementar activadores de suscripcion (post-onboarding, uso de rutas, trial)
- **G6**: Implementar chequeo visual del vehiculo como feature PRO
- **G7**: Implementar sistema de trial con duracion y expiracion automatica

---

## User Stories

### FASE 1: Onboarding Guiado Conductor (Prioridad: CRITICA)

#### US-001: Pantalla de Bienvenida - Conductor
**Descripcion:** Como conductor nuevo, quiero ver una pantalla de bienvenida que me explique que es ADRIA y que voy a hacer en los proximos 5 minutos, para sentirme guiado desde el inicio.

**Acceptance Criteria:**
- [ ] Titulo: "Bienvenido a ADRIA"
- [ ] Texto: "ADRIA es tu copiloto digital ADR..." (segun spec exacto)
- [ ] Boton principal: "Empezar (5 minutos)"
- [ ] Boton secundario (pequeno): "Omitir (puedes hacerlo mas tarde)"
- [ ] El boton Omitir guarda estado y redirige al dashboard
- [ ] Diseno limpio, profesional, colores de marca ADRIA
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-002: Pantalla Cabina del Conductor
**Descripcion:** Como conductor, quiero ver un checklist interactivo de documentos que debo llevar siempre en cabina, con opcion de descargar los PDFs necesarios.

**Acceptance Criteria:**
- [ ] Titulo: "Esto debe ir siempre en la cabina"
- [ ] Texto: "Antes de salir a ruta, asegurate de tener estos documentos accesibles"
- [ ] Checklist interactivo con 3 items:
  - Instrucciones ADR 2025 [Descargar PDF]
  - Manual del conductor [Descargar PDF]
  - Telefonos de contacto (ADR/Emergencias + Soporte ADRIA)
- [ ] Los items se pueden marcar como "tengo" (checkbox)
- [ ] PDFs se descargan desde Firebase Storage
- [ ] Nota informativa con icono (info sobre oficina TIR)
- [ ] Boton "Continuar"
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-003: Pantalla Equipacion y Vehiculo
**Descripcion:** Como conductor, quiero verificar que mi vehiculo tiene toda la equipacion ADR requerida mediante un checklist visual organizado por categorias.

**Acceptance Criteria:**
- [ ] Titulo: "Comprueba tu vehiculo y equipacion"
- [ ] Bloque 1 - Paneles ADR: checkbox "Llevo 2 paneles ADR 30x40 cm reflectantes y las etiquetas del contenedor"
- [ ] Bloque 2 - Extintores: 2 checkboxes (2x6kg vehiculo + 1x2kg cabina)
- [ ] Bloque 3 - Equipacion ADR: checkbox "Dispongo de la equipacion segun la clase transportada"
- [ ] Boton principal: "Todo correcto"
- [ ] Boton secundario: "Me falta material" > abre enlace a tienda Material ADR
- [ ] Diseno con iconos/ilustraciones por bloque
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-004: Pantalla Trabajo Diario con ADRIA
**Descripcion:** Como conductor, quiero entender en 3 pasos simples que debo hacer en cada servicio con ADRIA, para saber usar la app desde el primer dia.

**Acceptance Criteria:**
- [ ] Titulo: "Que tienes que hacer en cada servicio"
- [ ] 3 pasos numerados con iconos:
  1. Calcula tus RUTAS
  2. Guarda la carta de porte en ADRIA, adjunta documentos si es necesario
  3. Ten todo disponible en caso de control
- [ ] Mensaje clave en negrita: "ADRIA es tu archivo y respaldo. Todo queda guardado."
- [ ] Boton principal: "CALCULA TU RUTA" > navega al modulo de Rutas ADR
- [ ] Boton secundario: "Ver ejemplo" > muestra un ejemplo visual de flujo
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-005: Pantalla Ayuda y Cierre
**Descripcion:** Como conductor, quiero ver informacion de contacto de soporte y cerrar el onboarding, para saber donde acudir si tengo dudas.

**Acceptance Criteria:**
- [ ] Titulo: "Si tienes dudas"
- [ ] Texto: "Estamos aqui para ayudarte"
- [ ] Bloque contactos:
  - Dudas ADR: 653 752 951
  - Problemas con ADRIA: 615 182 601
- [ ] Nota final: "Antes de llamar, revisa los pasos del onboarding. La mayoria de dudas se resuelven aqui."
- [ ] Boton final: "Finalizar onboarding"
- [ ] Al finalizar: marca `guidedOnboardingCompleted` en el perfil del usuario
- [ ] Al finalizar: navega a pantalla de planes de suscripcion
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-006: Arquitectura del Onboarding Guiado
**Descripcion:** Como desarrollador, necesito definir la arquitectura del nuevo onboarding guiado para que coexista con el onboarding de datos existente.

**Acceptance Criteria:**
- [ ] Nuevo componente `GuidedOnboarding.tsx` separado de `Onboarding.tsx` existente
- [ ] Nuevo servicio `guidedOnboardingService.ts` para estado del onboarding guiado
- [ ] Campo `guidedOnboardingCompleted` en perfil de usuario (Firestore)
- [ ] Campo `guidedOnboardingStep` para guardar progreso parcial
- [ ] Flujo: Registro > Onboarding Datos (existente) > Onboarding Guiado (nuevo) > Planes > Dashboard
- [ ] Ruta `/onboarding/guide` protegida
- [ ] Redireccion automatica si onboarding datos completado pero guiado no
- [ ] Typecheck pasa

---

### FASE 2: Onboarding Guiado Empresa (Prioridad: CRITICA)

#### US-007: Pantalla Bienvenida Empresa
**Descripcion:** Como administrador de empresa de transporte, quiero una bienvenida que me explique las capacidades de ADRIA para gestion de operativa ADR.

**Acceptance Criteria:**
- [ ] Titulo: "Bienvenido a ADRIA - Gestion de tu operativa ADR"
- [ ] Texto con 4 puntos: centralizar documentacion, trazabilidad de servicios, informes anuales, reducir errores ADR
- [ ] Boton "Continuar"
- [ ] Diseno orientado a empresa (mas formal que conductor)
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-008: Pantalla Checklist Empresa
**Descripcion:** Como empresa, quiero ver un checklist de las primeras acciones que debo completar para configurar ADRIA.

**Acceptance Criteria:**
- [ ] Titulo: "Que debes hacer primero"
- [ ] Checklist con 4 items:
  - Completar datos de la empresa
  - Dar de alta vehiculos
  - Dar de alta conductores
  - Revisar equipacion ADR
- [ ] Items linkeados a las secciones correspondientes de la app
- [ ] Boton "Configurar ahora"
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-009: Pantalla Conductores - Empresa
**Descripcion:** Como empresa, quiero entender como funciona la gestion de conductores en ADRIA.

**Acceptance Criteria:**
- [ ] Titulo: "Conductores"
- [ ] Texto explicando: acceso personal, archivo de cartas de porte, onboarding guiado
- [ ] Boton "Anadir conductor" > navega a `/company/drivers`
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-010: Pantalla Informes y Control - Empresa
**Descripcion:** Como empresa, quiero saber que ADRIA consolida automaticamente los datos para informes.

**Acceptance Criteria:**
- [ ] Titulo: "Control y seguimiento"
- [ ] Texto con 3 puntos: servicios realizados, documentacion archivada, informacion para informes anuales
- [ ] Mensaje clave: "Los informes obligatorios se preparan desde el primer servicio, no al final del ano."
- [ ] Boton "Continuar"
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-011: Pantalla Soporte - Empresa
**Descripcion:** Como empresa, quiero ver contactos de soporte tecnico y consultoria ADR al finalizar el onboarding.

**Acceptance Criteria:**
- [ ] Contactos: Soporte tecnico ADRIA + Consultoria ADR (Material ADR)
- [ ] Boton final: "Empezar a usar ADRIA"
- [ ] Al finalizar: marca `guidedOnboardingCompleted` y navega a planes
- [ ] Typecheck pasa
- [ ] Verificar en navegador

---

### FASE 3: Rediseno de Planes de Suscripcion (Prioridad: ALTA)

#### US-012: Nuevo Modelo de Planes
**Descripcion:** Como desarrollador, necesito redisenar el sistema de planes para alinearlo con el modelo de negocio: Conductor (99EUR/ano), Conductor PRO (149EUR/ano), Empresa (a medida).

**Acceptance Criteria:**
- [ ] Nuevo tipo `SubscriptionPlan`: `'conductor' | 'conductor_pro' | 'empresa' | 'free'`
- [ ] Plan Conductor: 99 EUR/ano - Rutas ADR, Archivo, Checklist, Soporte basico
- [ ] Plan Conductor PRO: 149 EUR/ano - Todo Conductor + Chequeo visual vehiculo
- [ ] Plan Empresa: Precio a medida - Multi-vehiculo, Multi-conductor, Informes anuales
- [ ] Plan Free: Funcionalidad limitada (trial/demo)
- [ ] Migracion de planes existentes (free/basic/professional/enterprise) al nuevo esquema
- [ ] Actualizar `subscriptionService.ts` con nuevos limites y features
- [ ] Actualizar tipos en `database.ts` y `subscription.ts`
- [ ] Typecheck pasa

#### US-013: Pantalla de Planes / Pricing
**Descripcion:** Como usuario, quiero ver una pantalla de pricing clara que muestre los planes disponibles y sus beneficios, para decidir cual contratar.

**Acceptance Criteria:**
- [ ] Nueva pagina `/planes` o `/pricing`
- [ ] 3 columnas: Conductor / Conductor PRO / Empresa
- [ ] Precios visibles: 99EUR/ano, 149EUR/ano, "A medida"
- [ ] Lista de features por plan con checkmarks
- [ ] Feature destacada PRO: "Chequeo visual del vehiculo"
- [ ] Boton CTA por plan: "Contratar" / "Contactar"
- [ ] Plan actual resaltado si el usuario ya esta suscrito
- [ ] Responsive para movil (cards apiladas)
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-014: Feature Gating por Plan
**Descripcion:** Como sistema, necesito restringir funcionalidades segun el plan activo del usuario para que cada plan desbloquee solo lo que le corresponde.

**Acceptance Criteria:**
- [ ] Plan Free: Solo acceso basico a documentos (limitado)
- [ ] Plan Conductor: Desbloquea modulo Rutas ADR + Archivo + Checklist
- [ ] Plan Conductor PRO: Todo Conductor + Chequeo Visual Vehiculo
- [ ] Plan Empresa: Todo PRO + Multi-conductor + Multi-vehiculo + Informes Anuales
- [ ] Componente `<FeatureGate plan={requiredPlan}>` que muestra upgrade modal si no tiene acceso
- [ ] Hook `useSubscription()` que expone: plan actual, features disponibles, `canAccess(feature)`
- [ ] Upgrade modal con redireccion a pantalla de planes
- [ ] Typecheck pasa

---

### FASE 4: Integracion Stripe (Prioridad: ALTA)

#### US-015: Configuracion Stripe Client-side
**Descripcion:** Como desarrollador, necesito integrar el SDK de Stripe en el frontend para procesar pagos reales.

**Acceptance Criteria:**
- [ ] Instalar `@stripe/stripe-js` y `@stripe/react-stripe-js`
- [ ] Configurar Stripe con clave publica en variable de entorno `VITE_STRIPE_PUBLIC_KEY`
- [ ] Componente `<StripeProvider>` wrapping la app
- [ ] Actualizar `.env.example` con variables Stripe
- [ ] Typecheck pasa

#### US-016: Flujo de Checkout con Stripe
**Descripcion:** Como usuario, quiero poder pagar mi suscripcion con tarjeta de credito a traves de Stripe Checkout.

**Acceptance Criteria:**
- [ ] Boton "Contratar" en pantalla de planes inicia Stripe Checkout Session
- [ ] Checkout muestra: nombre del plan, precio anual, desglose
- [ ] Soporta tarjetas de credito/debito
- [ ] Pagina de exito (`/planes/success`) con confirmacion
- [ ] Pagina de cancelacion (`/planes/cancel`) con opcion de reintentar
- [ ] El plan se activa tras pago exitoso (via webhook, no client-side)
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-017: Webhooks Stripe (Backend)
**Descripcion:** Como sistema, necesito procesar webhooks de Stripe para activar/desactivar suscripciones automaticamente.

**Acceptance Criteria:**
- [ ] Endpoint para webhook Stripe (Cloud Function o similar)
- [ ] Procesar evento `checkout.session.completed` > activar suscripcion
- [ ] Procesar evento `invoice.paid` > renovar suscripcion
- [ ] Procesar evento `invoice.payment_failed` > marcar como impago
- [ ] Procesar evento `customer.subscription.deleted` > cancelar suscripcion
- [ ] Verificacion de firma de webhook (seguridad)
- [ ] Actualizar documento en Firestore con datos de Stripe (customerId, subscriptionId)
- [ ] Logs de todos los eventos procesados

#### US-018: Customer Portal Stripe
**Descripcion:** Como usuario suscrito, quiero poder gestionar mi suscripcion (cambiar plan, actualizar tarjeta, cancelar) desde ADRIA.

**Acceptance Criteria:**
- [ ] Boton "Gestionar suscripcion" en pagina de perfil/suscripcion
- [ ] Redirige a Stripe Customer Portal
- [ ] El portal permite: cambiar plan, actualizar metodo de pago, ver facturas, cancelar
- [ ] Cambios en portal se reflejan via webhooks en Firestore
- [ ] Typecheck pasa

---

### FASE 5: Activadores de Suscripcion (Prioridad: MEDIA)

#### US-019: Activador Post-Onboarding
**Descripcion:** Como sistema, quiero mostrar la pantalla de planes al finalizar el onboarding guiado, para convertir usuarios free en suscriptores.

**Acceptance Criteria:**
- [ ] Al completar ultima pantalla del onboarding guiado, redirigir a `/planes`
- [ ] Mostrar mensaje contextual: "Has completado tu preparacion. Elige tu plan para empezar a trabajar con ADRIA."
- [ ] Opcion de "Continuar gratis" (plan free con limitaciones)
- [ ] Typecheck pasa

#### US-020: Activador por Uso de Rutas ADR
**Descripcion:** Como sistema, quiero mostrar un upgrade prompt cuando un usuario free intenta usar el calculador de rutas ADR.

**Acceptance Criteria:**
- [ ] Al acceder a `/driver/routes` o `/routes` sin plan Conductor o superior, mostrar modal
- [ ] Modal explica: "El modulo de Rutas ADR requiere el plan Conductor"
- [ ] Boton "Ver planes" > navega a `/planes`
- [ ] Boton "Cerrar" > vuelve al dashboard
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-021: Sistema Trial con Expiracion
**Descripcion:** Como sistema, quiero ofrecer un periodo de prueba limitado para que los usuarios experimenten las funcionalidades antes de pagar.

**Acceptance Criteria:**
- [ ] Campo `trialStartDate` y `trialEndDate` en perfil/suscripcion
- [ ] Duracion trial configurable (sugerido: 14 dias)
- [ ] Durante trial: acceso completo a features del plan Conductor
- [ ] Banner visible: "Te quedan X dias de prueba"
- [ ] Al expirar trial: downgrade automatico a Free
- [ ] Notificacion 3 dias antes de expiracion: "Tu prueba expira pronto"
- [ ] Typecheck pasa

---

### FASE 6: Chequeo Visual del Vehiculo - Feature PRO (Prioridad: MEDIA)

#### US-022: Checklist de Inspeccion Visual
**Descripcion:** Como conductor PRO, quiero realizar un chequeo visual de mi vehiculo antes de cada ruta con un checklist interactivo.

**Acceptance Criteria:**
- [ ] Nueva pagina `/driver/vehicle-check` protegida por plan PRO
- [ ] Checklist categorizado:
  - Paneles ADR (estado, visibilidad, reflectancia)
  - Extintores (presion, fecha revision, accesibilidad)
  - Equipacion ADR (por clase transportada)
  - Estado general vehiculo (luces, neumaticos, frenos)
- [ ] Cada item: checkbox + campo de notas opcional
- [ ] Opcion de adjuntar foto por item
- [ ] Guardar resultado de inspeccion en Firestore
- [ ] Historial de inspecciones previas
- [ ] Typecheck pasa
- [ ] Verificar en navegador

#### US-023: Captura Fotografica en Inspeccion
**Descripcion:** Como conductor PRO, quiero poder tomar fotos durante la inspeccion visual para documentar el estado del vehiculo.

**Acceptance Criteria:**
- [ ] Acceso a camara del dispositivo via `navigator.mediaDevices`
- [ ] Preview de foto antes de confirmar
- [ ] Subida a Firebase Storage con referencia en Firestore
- [ ] Compresion de imagen antes de subir (max 1MB)
- [ ] Galeria de fotos por inspeccion
- [ ] Typecheck pasa
- [ ] Verificar en navegador

---

## Functional Requirements

### Onboarding Guiado

- **FR-01**: El sistema debe mostrar el onboarding guiado DESPUES del onboarding de datos cuando el usuario es conductor o empresa
- **FR-02**: El onboarding guiado del conductor tiene exactamente 5 pantallas: Bienvenida, Cabina, Equipacion, Trabajo Diario, Ayuda/Cierre
- **FR-03**: El onboarding guiado de empresa tiene exactamente 5 pantallas: Bienvenida, Checklist, Conductores, Informes, Soporte
- **FR-04**: Cada pantalla tiene un boton principal para avanzar y la posibilidad de retroceder
- **FR-05**: La pantalla 1 del conductor tiene boton "Omitir" que salta todo el onboarding guiado
- **FR-06**: La pantalla 2 (Cabina) debe permitir descargar PDFs reales (Instrucciones ADR 2025, Manual conductor)
- **FR-07**: La pantalla 3 (Equipacion) debe tener checklist interactivo con categorias separadas
- **FR-08**: La pantalla 4 (Trabajo Diario) debe tener boton "CALCULA TU RUTA" que navega al modulo de rutas
- **FR-09**: Al finalizar el onboarding guiado, el sistema navega a la pantalla de planes
- **FR-10**: El progreso del onboarding guiado se persiste en Firestore para poder continuarlo si se interrumpe

### Planes de Suscripcion

- **FR-11**: El sistema soporta 3 planes de pago: Conductor (99 EUR/ano), Conductor PRO (149 EUR/ano), Empresa (a medida)
- **FR-12**: Existe un plan Free con funcionalidad limitada para usuarios no suscritos
- **FR-13**: El plan Conductor desbloquea: Rutas ADR, Archivo de documentos, Checklist, Soporte basico
- **FR-14**: El plan Conductor PRO desbloquea: Todo Conductor + Chequeo Visual del Vehiculo
- **FR-15**: El plan Empresa desbloquea: Multi-vehiculo, Multi-conductor, Informes Anuales
- **FR-16**: El feature gating se aplica a nivel de ruta, componente y servicio
- **FR-17**: Al intentar acceder a una feature bloqueada se muestra modal de upgrade con redireccion a planes

### Pagos / Stripe

- **FR-18**: Los pagos se procesan exclusivamente a traves de Stripe
- **FR-19**: El checkout soporta tarjetas de credito/debito
- **FR-20**: Los webhooks de Stripe activan/desactivan suscripciones automaticamente
- **FR-21**: Las suscripciones se renuevan automaticamente de forma anual
- **FR-22**: El usuario puede gestionar su suscripcion via Stripe Customer Portal
- **FR-23**: El sistema almacena `stripeCustomerId` y `stripeSubscriptionId` en Firestore

### Trial

- **FR-24**: Nuevo usuarios reciben un periodo trial de 14 dias con acceso a features Conductor
- **FR-25**: Se muestra banner con dias restantes de trial
- **FR-26**: Al expirar, el usuario se degrada a plan Free automaticamente
- **FR-27**: Se envia notificacion 3 dias antes de la expiracion del trial

---

## Non-Goals (Fuera de Alcance)

- **NG-01**: App movil nativa (React Native) - se mantiene solo web responsive
- **NG-02**: IA multimodal para verificacion de paneles naranja (Sprint 6 separado)
- **NG-03**: API publica para terceros
- **NG-04**: Soporte multi-idioma (solo espanol)
- **NG-05**: WooPayments / WooCommerce - se usa Stripe directamente
- **NG-06**: Modificar el onboarding de datos existente (`Onboarding.tsx`) - se mantiene tal cual
- **NG-07**: Migracion de suscripciones existentes en produccion (se hara en ticket separado)
- **NG-08**: GPS tracking en tiempo real (solo simulacion existente)

---

## Design Considerations

### UX del Onboarding Guiado
- Diseno "one-thing-per-screen" - cada pantalla tiene UN objetivo claro
- Progreso visual (indicador de paso 1/5, 2/5, etc.)
- Colores: Azul ADRIA para acciones principales, gris para secundarias
- Iconografia: Lucide React (ya en uso en el proyecto)
- Animaciones suaves de transicion entre pantallas (framer-motion o CSS transitions)
- Mobile-first: todo el onboarding debe funcionar perfecto en movil

### Pantalla de Planes
- Layout 3 columnas en desktop, stack en movil
- Plan PRO destacado como "Recomendado"
- Toggle anual/mensual NO necesario (solo anual)
- Comparativa de features con checkmarks
- CTA claro por plan

### Componentes Reutilizables Existentes
- `ProtectedRoute` / `RoleProtectedRoute` para proteccion de rutas
- `UpgradeModal` (ya existe en `src/components/UpgradeModal.tsx`) - adaptar para nuevos planes
- `ConsumptionWidget` (ya existe) - adaptar para nuevo modelo
- `Sidebar` - anadir enlace a planes/suscripcion

---

## Technical Considerations

### Arquitectura
- **Onboarding Guiado**: Nuevo componente standalone `GuidedOnboarding.tsx` en `src/pages/`
- **Planes**: Nuevo componente `Plans.tsx` en `src/pages/`
- **Feature Gating**: Nuevo hook `useSubscriptionGate.ts` y componente `<FeatureGate>`
- **Stripe**: Requiere Cloud Functions de Firebase para webhooks (backend)

### Firestore - Cambios de Schema

```typescript
// Nuevos campos en Profile (users collection)
{
  guidedOnboardingCompleted: boolean;
  guidedOnboardingStep: number; // 0-4
  guidedOnboardingStartedAt: Timestamp | null;
  guidedOnboardingCompletedAt: Timestamp | null;
}

// Cambios en Company/Driver (subscription fields)
{
  subscriptionPlan: 'free' | 'conductor' | 'conductor_pro' | 'empresa';
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  trialStartDate: Timestamp | null;
  trialEndDate: Timestamp | null;
}
```

### Dependencias Nuevas
- `@stripe/stripe-js` - Stripe client SDK
- `@stripe/react-stripe-js` - React components para Stripe

### Firebase Cloud Functions (para webhooks)
- Se necesita configurar Firebase Functions (o Netlify Functions)
- Endpoint: `POST /api/stripe-webhook`
- Secret: `STRIPE_WEBHOOK_SECRET` en variables de entorno

### Variables de Entorno Nuevas
```
VITE_STRIPE_PUBLIC_KEY=pk_live_xxx
STRIPE_SECRET_KEY=sk_live_xxx (solo backend)
STRIPE_WEBHOOK_SECRET=whsec_xxx (solo backend)
STRIPE_PRICE_CONDUCTOR=price_xxx
STRIPE_PRICE_CONDUCTOR_PRO=price_xxx
```

### Backward Compatibility
- El onboarding de datos existente (`Onboarding.tsx`) NO se modifica
- Los planes existentes en Firestore se migran con script
- Usuarios existentes se asignan al plan mas cercano segun su plan actual

---

## Success Metrics

- **SM-01**: 80% de conductores nuevos completan el onboarding guiado (no omiten)
- **SM-02**: Tasa de conversion free > pago del 15% en primer mes post-onboarding
- **SM-03**: 90% de pagos procesados exitosamente via Stripe
- **SM-04**: Tiempo medio de onboarding guiado < 5 minutos
- **SM-05**: 0 errores de cobro duplicado o suscripcion no activada
- **SM-06**: Reduccion del 50% en llamadas de soporte post-alta (gracias al onboarding guiado)

---

## Plan de Implementacion

### Sprint A - Onboarding Guiado (2 semanas)
1. US-006: Arquitectura onboarding guiado
2. US-001: Pantalla Bienvenida Conductor
3. US-002: Pantalla Cabina
4. US-003: Pantalla Equipacion
5. US-004: Pantalla Trabajo Diario
6. US-005: Pantalla Ayuda/Cierre
7. US-007-011: Onboarding Empresa (5 pantallas)

### Sprint B - Planes y Feature Gating (1.5 semanas)
1. US-012: Nuevo modelo de planes
2. US-013: Pantalla de pricing
3. US-014: Feature gating por plan

### Sprint C - Stripe Integration (2 semanas)
1. US-015: Configuracion Stripe client
2. US-016: Flujo de checkout
3. US-017: Webhooks Stripe (backend)
4. US-018: Customer Portal

### Sprint D - Activadores y Trial (1 semana)
1. US-019: Activador post-onboarding
2. US-020: Activador por uso de rutas
3. US-021: Sistema trial

### Sprint E - Chequeo Visual PRO (1.5 semanas)
1. US-022: Checklist de inspeccion
2. US-023: Captura fotografica

**Total estimado: ~8 semanas**

---

## Open Questions

1. **PDFs de Cabina**: Se tienen los PDFs "Instrucciones ADR 2025" y "Manual del conductor" listos para subir a Firebase Storage? O hay que crearlos?
2. **Enlace tienda Material ADR**: Cual es la URL exacta de la tienda para el boton "Me falta material"?
3. **Plan Empresa pricing**: El precio "a medida" se gestiona como contacto comercial (formulario) o hay un precio base?
4. **Trial duration**: Se confirma 14 dias de trial? O se prefiere otra duracion?
5. **Stripe account**: Ya existe cuenta Stripe configurada para ADRIA? Se necesitan las claves API.
6. **Cloud Functions**: Se usara Firebase Functions, Netlify Functions, o algun otro backend para los webhooks de Stripe?
7. **Migracion de planes**: Los ~4 planes actuales (free/basic/professional/enterprise) tienen usuarios activos en produccion que necesiten migrarse?
8. **Telefono soporte**: Los numeros de telefono del spec (653 752 951, 615 182 601) son definitivos?
9. **Boton "Ver ejemplo" (Pantalla 4)**: Que deberia mostrar exactamente? Un video, un GIF, unas capturas de pantalla?
10. **"Vision inteligente" en paneles**: El spec menciona "VISION INTELIGENTE" para paneles ADR - se deja para Sprint 6 (IA) o se implementa algo basico ahora?
