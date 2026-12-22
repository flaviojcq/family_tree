export async function readFileText(file: File) {
  if (!file.arrayBuffer) return file.text()
  const bytes = new Uint8Array(await file.arrayBuffer())
  const header = new TextDecoder().decode(bytes.slice(0, 1024))
  const encoding = header.match(/^1 CHAR\s+(\S+)/im)?.[1]?.toUpperCase()
  if (encoding === 'ANSEL')
    throw Error('Encodage ANSEL non pris en charge. Exporte en UTF-8 depuis MyHeritage.')
  const charset =
    bytes[0] === 255 && bytes[1] === 254
      ? 'utf-16le'
      : bytes[0] === 254 && bytes[1] === 255
        ? 'utf-16be'
        : encoding === 'ANSI'
          ? 'windows-1252'
          : 'utf-8'
  try {
    return new TextDecoder(charset, { fatal: true }).decode(bytes)
  } catch {
    throw Error('Encodage illisible. Exporte le fichier en UTF-8.')
  }
}
