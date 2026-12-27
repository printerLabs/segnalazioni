import { User } from './icons.jsx';

// Avatar tondo: mostra la foto se presente, altrimenti un avatar generico.
export function Avatar({ src, size = 48, alt = 'avatar' }) {
  if (src) {
    return <img className="avatar-img" src={src} alt={alt} width={size} height={size} style={{ width: size, height: size }} />;
  }
  return (
    <span className="avatar-generico" style={{ width: size, height: size }} aria-label={alt}>
      <User size={Math.round(size * 0.55)} />
    </span>
  );
}
