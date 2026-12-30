import { describe, expect, it } from 'vitest';
import { problemsWith } from './check-db-env';

const GOOD = 'postgresql://user:secret@ep-x-pooler.aws.neon.tech/neondb?sslmode=require';

describe('problemsWith', () => {
  it('accepts a normal address', () => {
    expect(problemsWith(GOOD)).toEqual([]);
  });

  it.each([undefined, '', 'secret', `psql '${GOOD}'`, `"${GOOD}"`, ` ${GOOD}`, `${GOOD}${GOOD}`])(
    'rejects %s',
    (value) => {
      expect(problemsWith(value)).not.toEqual([]);
    },
  );

  it('never echoes the value', () => {
    expect(problemsWith(`psql '${GOOD}'`).join()).not.toContain('secret');
  });
});
