import React, { useState } from 'react';

export default function CanonicalDescriptionEditor({ description, onSave }) {
  const [draft, setDraft] = useState(null);
  const canSave = Boolean(draft?.trim()) && draft !== description;

  return (
    <form style={{ display: 'grid', gap: 6, padding: '16px 20px 0' }} onSubmit={(event) => {
      event.preventDefault();
      if (!canSave) return;
      onSave(draft);
      setDraft(null);
    }}>
      <label style={{ display: 'grid', gap: 6, fontSize: '0.85rem', fontWeight: 600 }}>
        Descripción personalizada
        <textarea
          rows={2}
          value={draft ?? description}
          onChange={(event) => setDraft(event.target.value)}
          style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 12px', font: 'inherit', resize: 'vertical' }}
        />
      </label>
      <button type="submit" disabled={!canSave} className="btn-pill btn-pill-dark" style={{ justifySelf: 'start' }}>
        Guardar descripción
      </button>
    </form>
  );
}
