// Popup di conferma mostrato quando il tasto "indietro" chiuderebbe l'app.
export function ConfermaEsci({ aperto, onSi, onNo }) {
  if (!aperto) return null;
  return (
    <div className="scrim centro" onClick={onNo}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <p style={{ margin: '0 0 1rem', fontWeight: 600 }}>Vuoi chiudere l'applicazione?</p>
        <div className="row" style={{ gap: '.6rem', justifyContent: 'flex-end' }}>
          <button className="btn ghost" onClick={onNo}>No</button>
          <button className="btn" onClick={onSi}>Sì</button>
        </div>
      </div>
    </div>
  );
}
