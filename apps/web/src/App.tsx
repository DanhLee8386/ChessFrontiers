import { RULESET_VERSION } from '@skillchess/engine';

export default function App() {
  return (
    <main style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>Chess Frontiers</h1>
      <p>Ruleset version: {RULESET_VERSION}</p>
    </main>
  );
}
