import { useState } from 'react';
import { User, X } from './icons.jsx';

// Avatar tondo: mostra la foto se presente, altrimenti un avatar generico.
// Con zoom, cliccando sulla foto si apre ingrandita a schermo intero.
export function Avatar({ src, size = 48, alt = 'avatar', zoom = false }) {
  const [aperto, setAperto] = useState(false);
  if (!src) {
    return (
      <span className="avatar-generico" style={{ width: size, height: size }} aria-label={alt}>
        <User size={Math.round(size * 0.55)} />
      </span>
    );
  }
  const img = (
    <img
      className={`avatar-img${zoom ? ' zoomabile' : ''}`}
      src={src} alt={alt} width={size} height={size} style={{ width: size, height: size }}
      onClick={zoom ? () => setAperto(true) : undefined}
    />
  );
  if (!zoom) return img;
  return (
    <>
      {img}
      {aperto && (
        <div className="avatar-zoom" onClick={() => setAperto(false)}>
          <button type="button" className="avatar-zoom-x" aria-label="Chiudi"><X size={22} /></button>
          <img src={src} alt={alt} />
        </div>
      )}
    </>
  );
}
