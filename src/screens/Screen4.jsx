import React from 'react';

const CONTACT_REASONS = [
  'Reportar un hallazgo',
  'Enviar una sugerencia',
  'Contactar al desarrollador',
];

const fieldStyle = {
  boxSizing: 'border-box',
  width: '100%',
  minHeight: 44,
  padding: '9px 12px',
  border: '1px solid #94a3b8',
  borderRadius: 8,
  background: '#fff',
  color: '#0f172a',
  font: 'inherit',
  fontSize: 16,
};

const labelStyle = { display: 'grid', gap: 6, fontSize: 14, fontWeight: 600 };

export default function Screen4() {
  const onSubmit = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const description = fields.get('description').trim();

    if (!description) {
      const field = form.elements.namedItem('description');
      field.setCustomValidity('Escribe una descripción del mensaje.');
      field.reportValidity();
      return;
    }

    const message = [
      'Mensaje desde Señalización 360',
      `Motivo: ${fields.get('reason')}`,
      `Remitente: ${fields.get('name').trim() || 'Sin nombre'}`,
      'Descripción:',
      description,
    ].join('\n');
    const url = `https://wa.me/529631471214?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div style={{ padding: 'clamp(16px, 4vw, 32px)' }}>
      <section aria-labelledby="contact-title" style={{
        maxWidth: 520, margin: '0 auto', padding: 'clamp(16px, 4vw, 28px)',
        background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, color: '#0f172a',
      }}>
        <h2 id="contact-title" style={{ margin: '0 0 20px', fontSize: 22 }}>Contacto</h2>

        <form onSubmit={onSubmit} style={{ display: 'grid', gap: 16 }}>
          <label style={labelStyle}>
            Motivo de contacto
            <select name="reason" defaultValue="" required style={fieldStyle}>
              <option value="" disabled>Selecciona un motivo</option>
              {CONTACT_REASONS.map((reason) => <option key={reason}>{reason}</option>)}
            </select>
          </label>

          <label style={labelStyle}>
            Nombre (opcional)
            <input name="name" autoComplete="name" style={fieldStyle} />
          </label>

          <label style={labelStyle}>
            Descripción del mensaje
            <textarea
              name="description"
              rows={4}
              required
              onInput={(event) => event.currentTarget.setCustomValidity('')}
              style={{ ...fieldStyle, resize: 'vertical' }}
            />
          </label>

          <button type="submit" aria-describedby="contact-whatsapp-note" style={{
            minHeight: 48, border: 0, borderRadius: 8, padding: '10px 16px',
            background: '#166534', color: '#fff', font: 'inherit', fontWeight: 700, cursor: 'pointer',
          }}>
            Enviar por WhatsApp
          </button>
          <p id="contact-whatsapp-note" style={{ margin: 0, color: '#475569', fontSize: 14 }}>
            Revisa el mensaje y confirma el envío en WhatsApp.
          </p>
        </form>

        <p style={{ margin: '24px 0 0', paddingTop: 12, borderTop: '1px solid #e2e8f0', color: '#64748b', fontSize: 13 }}>
          Desarrollado por Josimar Domínguez Ramos · SGC
        </p>
      </section>
    </div>
  );
}
