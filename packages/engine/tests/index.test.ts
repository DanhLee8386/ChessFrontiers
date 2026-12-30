import { describe, it, expect } from 'vitest';
import { RULESET_VERSION } from '../src/index.js';

describe('@skillchess/engine', () => {
  it('exports RULESET_VERSION', () => {
    expect(RULESET_VERSION).toBe('1.2.0');
  });
});
