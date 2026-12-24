/** Dexie rows to Supabase rows: goals, badges, challenges, trash, notes, folders, wishes, templates. Part of sync/sync.ts. */

import type {
  BadgeRow,
  ChallengeRow,
  Goal,
  NoteFolderRow,
  NoteRow,
  Template,
  TrashRow,
  TripRow,
  WishRow,
  RemoteBadge,
  RemoteChallenge,
  RemoteGoal,
  RemoteNote,
  RemoteNoteFolder,
  RemoteTemplate,
  RemoteTrash,
  RemoteTrip,
  RemoteWish,
} from '@/types'

export function goalToRow(r: Goal, userId: string): RemoteGoal {
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    local_id: r.id,
    name: r.name,
    icon: r.icon ?? null,
    target: r.target ?? 0,
    // A jsonb array, not a join table. The local schema keeps funding accounts
    // inline for the reasons in db/db.ts v9; mirroring that here keeps goals a
    // single row remotely too, so a goal and its accounts can never arrive
    // half-synced.
    accounts: r.accounts ?? [],
    target_date: r.targetDate ?? null,
    priority: r.priority ?? 0,
    archived_at: r.archivedAt ?? null,
    created_at: r.createdAt ?? null,
    updated_at: r.updatedAt ?? new Date().toISOString(),
  }
}

/* No local_id: the key IS the identity, here and in IndexedDB. See the
   DIVERGENCE note in migrations/006_badges.sql. */
export function badgeToRow(r: BadgeRow, userId: string): RemoteBadge {
  return {
    user_id: userId,
    key: r.key,
    earned_at: r.earnedAt ?? null,
    updated_at: r.updatedAt ?? r.earnedAt ?? new Date().toISOString(),
  }
}

/**
 * One attempt at a challenge. See migrations/021_challenges.sql.
 *
 * No local_id, unlike the tables that predate syncIds. The pull falls back to
 * matching on it when a sync_id is new to this device - which for those
 * tables is how a row from before stamping finds itself. Every challenge has
 * had a syncId from the moment it was created, so here the fallback could only
 * ever do harm: two devices each number their first challenge 1, and the
 * second to sync would take the first's over and lose its own.
 */
export function challengeToRow(r: ChallengeRow, userId: string): RemoteChallenge {
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    key: r.key,
    // jsonb: a cap and its category, an amount - whatever that challenge was started with.
    params: r.params ?? {},
    start_day: r.startDay,
    end_day: r.endDay,
    status: r.status,
    started_at: r.startedAt ?? null,
    finished_at: r.finishedAt ?? null,
    updated_at: r.updatedAt ?? new Date().toISOString(),
  }
}

/** What a deletion holds, as it goes up: copies of the rows, without this device's numbers. */
export interface TrashEntry {
  txs: Array<Record<string, unknown>>
  debts: Array<Record<string, unknown>>
  unhooked: Array<Record<string, unknown>>
  paid: Array<Record<string, unknown>>
}

/**
 * One deletion in Recently deleted. See migrations/022_trash.sql.
 *
 * Sent without this device's row numbers. The copies inside are of rows as
 * they were HERE - a transaction's `id`, a debt's, the bill a charge came
 * from - and those numbers name different rows, or nothing, on another
 * device: putting one back there would find "it is already back" in some
 * stranger at the same number, or roll the wrong bill's date on. What is
 * left identifies each row everywhere - a transaction's txId, a debt's
 * syncId, a charge's recurringSyncId - and that is what putting back looks
 * things up by.
 */
export function trashToRow(r: TrashRow, userId: string): RemoteTrash & { entry: TrashEntry } {
  const without = (o: object, keys: string[]) => {
    const copy: Record<string, unknown> = { ...o }
    for (const k of keys) delete copy[k]
    return copy
  }
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    deleted_at: r.deletedAt,
    entry: {
      txs: (r.txs ?? []).map(t => without(t, ['id', 'recurringId', 'synced'])),
      /* syncedAt is this device's note of what it last agreed on with the
         cloud: of no use to another device, and put back on a row it would
         read as "sent already" for a row that never was. */
      debts: (r.debts ?? []).map(d => without(d, ['id', 'synced', 'syncedAt'])),
      unhooked: (r.unhooked ?? []).map(u => without(u, ['id'])),
      paid: (r.paid ?? []).map(p => without(p, ['id'])),
    },
    updated_at: r.updatedAt ?? r.deletedAt ?? new Date().toISOString(),
  }
}

/**
 * A note. See migrations/027_notes.sql.
 *
 * The document goes up whole, as jsonb, the way Recently deleted's entries
 * do: it is read back as one piece, never queried inside. The title rides
 * along only so the table reads sensibly on the server; the device that pulls
 * a note works its own out from the document (rowToNote), so the two cannot
 * disagree.
 */
export function noteToRow(r: NoteRow, userId: string): RemoteNote {
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    title: r.title ?? '',
    content: r.doc && typeof r.doc === 'object' ? r.doc : {},
    pinned: !!r.pinned,
    /* Filing (028_note_folders.sql): the folder is named by its syncId, which
       is the same on every device, and the tags are plain words. Until 028
       has run the push leaves both out and retries (OPTIONAL_COLS). */
    tags: Array.isArray(r.tags) ? r.tags : [],
    folder_sync_id: r.folder ?? null,
    created_at: r.createdAt ?? null,
    edited_at: r.editedAt ?? null,
    deleted_at: r.deletedAt ?? null,
    updated_at: r.updatedAt ?? new Date().toISOString(),
  }
}

/** A folder of notes. See migrations/028_note_folders.sql. */
export function folderToRow(r: NoteFolderRow, userId: string): RemoteNoteFolder {
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    name: r.name,
    created_at: r.createdAt ?? null,
    updated_at: r.updatedAt ?? new Date().toISOString(),
  }
}

/**
 * A wish (features/wishlist/lib/wishes.ts, migrations/037_wishes.sql). No local_id: a wish is
 * known by its stable id alone, so a pull can never take another device's
 * numbering for a match.
 */
export function wishToRow(r: WishRow, userId: string): RemoteWish {
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    name: r.name ?? '',
    price: Number(r.price) || 0,
    currency: r.currency ?? null,
    link: r.link ?? null,
    note: r.note ?? null,
    cool_until: r.coolUntil ?? null,
    status: r.status ?? 'waiting',
    decided_at: r.decidedAt ?? null,
    tx_id: r.txId ?? null,
    goal_name: r.goalName ?? null,
    created_at: r.createdAt ?? null,
    updated_at: r.updatedAt ?? new Date().toISOString(),
  }
}

/** A tag's dates and budget (features/tags/lib/tags.ts, migrations/041_tags.sql). Known by its stable id alone, like a wish. */
export function tripToRow(r: TripRow, userId: string): RemoteTrip {
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    tag: r.tag ?? '',
    starts_on: r.start ?? null,
    ends_on: r.end ?? null,
    budget: r.budget ?? null,
    currency: r.currency ?? null,
    outside_limits: r.outside !== false,
    created_at: r.createdAt ?? null,
    updated_at: r.updatedAt ?? new Date().toISOString(),
  }
}

export function templateToRow(r: Template, userId: string): RemoteTemplate {
  return {
    user_id: userId,
    sync_id: r.syncId ?? null,
    local_id: r.id,
    name: r.name,
    type: r.type,
    amount: r.amount ?? null,
    description: r.description ?? null,
    category: r.category ?? null,
    account: r.account ?? null,
    from_account: r.fromAccount ?? null,
    to_account: r.toAccount ?? null,
    /* Spread rather than `created_at: r.createdAt ?? null`.

       The column defaults to now(), and a default only applies when the
       column is OMITTED - an explicit null stores a null. So a template with
       no local createdAt has to leave the key out entirely to keep the
       behaviour it has today, which is to be stamped by the server. */
    ...(r.createdAt ? { created_at: r.createdAt } : {}),
    updated_at: r.updatedAt ?? r.createdAt ?? new Date().toISOString(),
  }
}
