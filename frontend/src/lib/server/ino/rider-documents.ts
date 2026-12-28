// The rider's documents. They are personal data: stored as private files, and
// only an admin gets short-lived links to them.

export const DOCUMENT_FIELDS = {
  license: 'licenseUrl',
  plate: 'platePhotoUrl',
  insurance: 'insuranceUrl',
  identity: 'identityPhotoUrl',
} as const;

export type DocumentKind = keyof typeof DOCUMENT_FIELDS;
type Documents = Record<(typeof DOCUMENT_FIELDS)[DocumentKind], string | null>;

const REQUIRED: DocumentKind[] = ['license', 'plate', 'insurance'];

export function missingDocuments(profile: Documents): DocumentKind[] {
  return REQUIRED.filter((kind) => !profile[DOCUMENT_FIELDS[kind]]);
}

/** Stored as `publicId|format`, both needed to build a signed link. */
export function parseDocumentRef(ref: string): { publicId: string; format: string } {
  const [publicId = '', format = 'jpg'] = ref.split('|');
  return { publicId, format };
}
