import { cancelRemoteDelete, deleteTemplateRemote } from '@/sync/sync'

import db, { UNSYNCED } from './db'

import type { Template } from '@/types'

/** Gone here and in the cloud. Undo is restoreTemplate, with the same row. */
export async function deleteTemplate(tpl: Template) {
  if (tpl.id == null) return
  await db.templates.delete(tpl.id)
  await deleteTemplateRemote(tpl.id, tpl.name, tpl.syncId)
}

/**
 * Back as it was (Undo of a delete). Unsent, so it goes up again whether or
 * not the delete had reached the cloud.
 */
export async function restoreTemplate(tpl: Template) {
  await cancelRemoteDelete('templates', { sync_id: tpl.syncId, local_id: tpl.id })
  const { syncedAt: _sent, ...rest } = tpl
  await db.templates.put({ ...rest, synced: UNSYNCED, updatedAt: new Date().toISOString() })
}
