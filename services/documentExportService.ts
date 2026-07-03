/**
 * documentExportService — generación de PDF y envío por email del documento de transporte.
 *
 * PDF: se genera localmente con `expo-print` a partir de HTML (equivalente a html2canvas+jsPDF en web).
 * Email: llama al Cloud Function `sendDocumentEmail` (mismo backend que la web, SendGrid en europe-west1).
 *        Fallback: `expo-mail-composer` nativo si el usuario no tiene conexión.
 */
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as MailComposer from 'expo-mail-composer';
import * as FileSystem from 'expo-file-system/legacy';
import { cloudFunctions } from '../lib/firebase';
import { TransportDocument } from '../types/document';

const sendDocumentEmailFn = cloudFunctions.httpsCallable('sendDocumentEmail');

const STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  pending: 'Pendiente',
  signed: 'Firmado',
  dispatched: 'En ruta',
  completed: 'Completado',
  cancelled: 'Cancelado',
};

const MODE_LABELS: Record<string, string> = {
  road: 'Carretera',
  maritime: 'Marítimo',
  air: 'Aéreo',
};

function escapeHtml(s?: string | number | null): string {
  if (s === undefined || s === null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildDocumentHtml(doc: TransportDocument): string {
  const goodsRows = (doc.dangerousGoods ?? [])
    .map(
      (g) => `
        <tr>
          <td>UN ${escapeHtml(g.unNumber)}</td>
          <td>${escapeHtml(g.name)}</td>
          <td>${escapeHtml(g.classDivision)}</td>
          <td>${escapeHtml(g.quantity)} ${escapeHtml(g.unit)}</td>
          <td>${escapeHtml(g.numberOfPackages ?? '')}</td>
        </tr>`,
    )
    .join('');

  const verifyUrl = doc.qrCodeData
    ? `https://adriaapp.com/verify/${encodeURIComponent(doc.qrCodeData)}`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #1c1917; margin: 0; padding: 24px; font-size: 11px; }
  h1 { font-size: 20px; color: #C2410C; margin: 0 0 4px 0; }
  h2 { font-size: 12px; color: #78716C; text-transform: uppercase; letter-spacing: 0.5px; margin: 24px 0 8px 0; border-bottom: 1px solid #E7E5E4; padding-bottom: 4px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #C2410C; padding-bottom: 12px; }
  .header .meta { text-align: right; font-size: 10px; }
  .status-badge { display: inline-block; padding: 3px 10px; border-radius: 10px; font-size: 9px; font-weight: bold; text-transform: uppercase; background: #FEF3C7; color: #92400E; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .card { background: #FAFAF9; border: 1px solid #E7E5E4; border-radius: 6px; padding: 10px 12px; }
  .card .label { color: #78716C; font-size: 9px; text-transform: uppercase; letter-spacing: 0.5px; }
  .card .value { font-size: 11px; margin-top: 2px; }
  .card .name { font-size: 13px; font-weight: bold; color: #1c1917; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  th { background: #1c1917; color: #fff; padding: 6px 8px; text-align: left; font-size: 10px; }
  td { padding: 6px 8px; border-bottom: 1px solid #E7E5E4; }
  .footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #E7E5E4; display: flex; justify-content: space-between; font-size: 9px; color: #78716C; }
  .hash { font-family: Menlo, monospace; font-size: 8px; word-break: break-all; color: #57534E; background: #F5F5F4; padding: 4px 6px; border-radius: 3px; margin-top: 4px; }
  .signed-box { background: #DCFCE7; border: 1px solid #86EFAC; padding: 10px; border-radius: 6px; margin-top: 8px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Documento ADR</h1>
      <div style="color:#78716C; font-size:12px;">${escapeHtml(doc.documentNumber)}</div>
      <div class="status-badge" style="margin-top:6px;">${escapeHtml(STATUS_LABELS[doc.status] ?? doc.status)}</div>
    </div>
    <div class="meta">
      <div><strong>Fecha transporte:</strong> ${escapeHtml(new Date(doc.transportDate).toLocaleDateString('es-ES'))}</div>
      <div><strong>Modo:</strong> ${escapeHtml(MODE_LABELS[doc.transportMode] ?? doc.transportMode)}</div>
      ${doc.tunnelCode ? `<div><strong>Código túnel:</strong> ${escapeHtml(doc.tunnelCode)}</div>` : ''}
    </div>
  </div>

  <h2>Expedidor y Destinatario</h2>
  <div class="grid">
    <div class="card">
      <div class="label">Expedidor</div>
      <div class="name">${escapeHtml(doc.expeditor?.name)}</div>
      <div class="value">${escapeHtml(doc.expeditor?.address)}${doc.expeditor?.city ? ', ' + escapeHtml(doc.expeditor.city) : ''}</div>
      ${doc.expeditor?.taxId ? `<div class="value">NIF/CIF: ${escapeHtml(doc.expeditor.taxId)}</div>` : ''}
    </div>
    <div class="card">
      <div class="label">Destinatario</div>
      <div class="name">${escapeHtml(doc.recipient?.name)}</div>
      <div class="value">${escapeHtml(doc.recipient?.address)}${doc.recipient?.city ? ', ' + escapeHtml(doc.recipient.city) : ''}</div>
      ${doc.recipient?.taxId ? `<div class="value">NIF/CIF: ${escapeHtml(doc.recipient.taxId)}</div>` : ''}
    </div>
  </div>

  <h2>Transporte</h2>
  <div class="grid">
    <div class="card">
      <div class="label">Conductor</div>
      <div class="value">${escapeHtml(doc.driverName ?? '—')}</div>
    </div>
    <div class="card">
      <div class="label">Vehículo</div>
      <div class="value">${escapeHtml(doc.vehiclePlate ?? '—')}${doc.trailerPlate ? ' + ' + escapeHtml(doc.trailerPlate) : ''}</div>
    </div>
  </div>

  <h2>Mercancías Peligrosas</h2>
  <table>
    <thead>
      <tr>
        <th>UN</th>
        <th>Denominación</th>
        <th>Clase</th>
        <th>Cantidad</th>
        <th>Bultos</th>
      </tr>
    </thead>
    <tbody>${goodsRows || '<tr><td colspan="5" style="text-align:center; color:#78716C;">Sin mercancías registradas</td></tr>'}</tbody>
  </table>

  ${
    doc.signatureHash
      ? `
  <h2>Firma Digital</h2>
  <div class="signed-box">
    <strong>Firmado digitalmente</strong>
    ${doc.signedAt ? ` el ${escapeHtml(new Date(doc.signedAt).toLocaleString('es-ES'))}` : ''}
    <div class="hash">${escapeHtml(doc.signatureHash)}</div>
  </div>`
      : ''
  }

  <div class="footer">
    <div>Documento generado por ADRIA Platform</div>
    ${verifyUrl ? `<div>Verificación pública: ${escapeHtml(verifyUrl)}</div>` : ''}
  </div>
</body>
</html>`;
}

/**
 * Genera un PDF local del documento y devuelve la URI del archivo temporal.
 */
export async function generateDocumentPdf(doc: TransportDocument): Promise<string> {
  const html = buildDocumentHtml(doc);
  const { uri } = await Print.printToFileAsync({ html, base64: false });
  return uri;
}

/**
 * Genera el PDF y lanza el hoja de compartir del sistema (AirDrop, email, WhatsApp, etc).
 */
export async function sharePdf(doc: TransportDocument): Promise<void> {
  const uri = await generateDocumentPdf(doc);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Compartir ${doc.documentNumber}`,
      UTI: 'com.adobe.pdf',
    });
  } else {
    throw new Error('Compartir no está disponible en este dispositivo.');
  }
}

/**
 * Envía el PDF por email usando el Cloud Function `sendDocumentEmail`
 * (SendGrid a través del backend, mismo que usa la web).
 */
export async function sendDocumentByEmail(params: {
  doc: TransportDocument;
  to: string;
  cc?: string;
  recipientName?: string;
  senderName: string;
  companyName?: string;
  subject?: string;
}): Promise<{ messageId?: string }> {
  const uri = await generateDocumentPdf(params.doc);
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });

  const verifyUrl = params.doc.qrCodeData
    ? `https://adriaapp.com/verify/${encodeURIComponent(params.doc.qrCodeData)}`
    : undefined;

  const subject =
    params.subject ??
    `Documento ADR ${params.doc.documentNumber} - ${params.doc.expeditor?.name ?? ''} → ${params.doc.recipient?.name ?? ''}`;

  const res = await sendDocumentEmailFn({
    to: params.to,
    cc: params.cc ?? undefined,
    subject,
    documentType: 'transport',
    documentNumber: params.doc.documentNumber,
    recipientName: params.recipientName ?? params.doc.recipient?.name ?? 'Destinatario',
    senderName: params.senderName,
    companyName: params.companyName,
    publicUrl: verifyUrl,
    pdfBase64: base64,
  });

  return (res.data as { messageId?: string }) ?? {};
}

/**
 * Fallback sin conexión / sin backend: abre el cliente de correo nativo con PDF adjunto.
 */
export async function sendDocumentByNativeMail(params: {
  doc: TransportDocument;
  to?: string;
  subject?: string;
}): Promise<MailComposer.MailComposerResult> {
  const uri = await generateDocumentPdf(params.doc);
  const subject =
    params.subject ?? `Documento ADR ${params.doc.documentNumber}`;
  const body = `Adjunto el documento ADR ${params.doc.documentNumber}.${
    params.doc.qrCodeData
      ? `\n\nVerificación pública: https://adriaapp.com/verify/${params.doc.qrCodeData}`
      : ''
  }`;

  return MailComposer.composeAsync({
    recipients: params.to ? [params.to] : undefined,
    subject,
    body,
    attachments: [uri],
  });
}
