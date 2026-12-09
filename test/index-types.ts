// The manifest type comes from the SDK (generated from Codeg's schemas). The
// index file's types are not part of the SDK's wire types (the index is read
// by Codeg's installer only), so they are written here after Codeg's
// `install/index.rs`.
import type { LocalizedText, Manifest } from "@spacering-net/codeg-extension"

export type { Manifest }

/** One version of an index entry: exactly one of npm, github, archive. */
export interface IndexVersion {
  version: string
  source: {
    npm?: string
    github?: string
    archive?: string
    sha256?: string
  }
}

/** One extension of an index. */
export interface IndexEntry {
  id: string
  title: LocalizedText
  description?: LocalizedText
  icon?: string
  versions: IndexVersion[]
}

/** An extension index (`format: 1`). */
export interface IndexFile {
  format: number
  name?: string
  extensions: IndexEntry[]
}
