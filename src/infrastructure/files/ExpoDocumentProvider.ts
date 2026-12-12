import { Directory, File, Paths } from 'expo-file-system';

export async function chooseArchiveToImport(): Promise<Uint8Array | undefined> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/zip', 'application/octet-stream'] });
  if (picked.canceled) return undefined;
  return picked.result.bytes();
}

export async function savePortableArchive(bytes: Uint8Array, filename: string): Promise<string | undefined> {
  return saveFileToChosenDirectory(bytes, filename, 'application/zip');
}

export async function saveFileToChosenDirectory(bytes: Uint8Array, filename: string, mimeType: string): Promise<string | undefined> {
  const directory = await Directory.pickDirectoryAsync();
  if (!directory) return undefined;
  const safeName = filename.replace(/[\\/<>:"|?*]/g, '_');
  const file = directory.createFile(safeName, mimeType);
  await file.write(bytes);
  return file.uri;
}

export function appManagedFile(relativePath: string): File {
  const segments = relativePath.split('/');
  if (relativePath.startsWith('/') || relativePath.includes('\\') || segments.some((part) => !part || part === '.' || part === '..')) throw new Error('Unsafe managed media path.');
  return new File(Paths.document, ...segments);
}

export async function saveManagedBytes(relativePath: string, bytes: Uint8Array): Promise<void> {
  const destination = appManagedFile(relativePath);
  if (!destination.parentDirectory.exists) destination.parentDirectory.create({ intermediates: true, idempotent: true });
  destination.create({ overwrite: true, intermediates: true });
  await destination.write(bytes);
}
