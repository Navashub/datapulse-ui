import { formatBytes, plural, shortModelName, validateFile } from './format';

describe('validateFile', () => {
  it('accepts supported types', () => {
    expect(validateFile({ name: 'notes.MD', size: 100 })).toBeNull();
    expect(validateFile({ name: 'report.pdf', size: 100 })).toBeNull();
  });

  it('rejects unsupported types, empty and oversized files', () => {
    expect(validateFile({ name: 'contract.docx', size: 100 })).toMatch(/Only \.txt/);
    expect(validateFile({ name: 'empty.txt', size: 0 })).toMatch(/empty/);
    expect(validateFile({ name: 'big.txt', size: 11 * 1024 * 1024 })).toMatch(/limit is 10 MB/);
  });
});

it('formats sizes, plurals and model names', () => {
  expect(formatBytes(2048)).toBe('2 KB');
  expect(formatBytes(3.5 * 1024 * 1024)).toBe('3.5 MB');
  expect(plural(1, 'chunk')).toBe('1 chunk');
  expect(plural(323, 'chunk')).toBe('323 chunks');
  expect(shortModelName('openai/gpt-oss-120b')).toBe('gpt-oss-120b');
});
