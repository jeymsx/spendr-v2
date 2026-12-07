import { isAndroid, isIos } from './platform'

/**
 * Put a file where the person can keep it: a PDF report, a recap picture.
 *
 * ── The share sheet on an iPhone, a download everywhere else ──
 *
 * iOS gives a web app's `download` attribute no useful meaning, and inside an
 * installed PWA there is no browser chrome to fall back to - the anchor is
 * clicked, no file appears, and nothing throws. The share sheet is the one
 * reliable way to keep a file there, and it is where Photos and Files are.
 *
 * Everywhere else a download is what people expect. Chrome on Android and on
 * desktop has a share sheet for files too now - canShare({files}) says yes on
 * both - but it offers apps to SEND the file to and, on most Android phones
 * and every desktop, nowhere to simply keep it. So this asks what the device
 * is, not only what it can do.
 *
 * Dismissing the share sheet is a decision, not a failure, and must not fall
 * through to a download of the file they just declined: 'cancelled'.
 *
 * ── A tap only lasts so long ──
 *
 * iOS opens the sheet only from inside the tap that asked for it, and slow
 * work awaited first - rendering a PDF - can use that tap up. share() then
 * refuses with NotAllowedError, and that comes back as 'blocked': the file is
 * made, and one more tap will open the sheet for it. Not the anchor, which on
 * an iPhone would quietly do nothing and look like a save. Callers that can
 * should have the blob made before the tap, so this is the first thing the
 * tap awaits and 'blocked' never happens.
 *
 * Any other refusal - a type the sheet will not take - is worth trying the
 * anchor for.
 */
export async function saveFile(
  blob: Blob,
  filename: string,
): Promise<'shared' | 'downloaded' | 'cancelled' | 'blocked'> {
  const file = typeof File === 'function' ? new File([blob], filename, { type: blob.type }) : null
  if (file && isIos() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (e) {
      // share() rejects with a DOMException, whose name says why.
      const why = (e as { name?: string } | null)?.name
      if (why === 'AbortError') return 'cancelled'
      if (why === 'NotAllowedError') return 'blocked'
    }
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  /* Long after the click, not on the next line: Safari tears the blob down
     before the navigation it was created for has begun. */
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'downloaded'
}

/**
 * Whether sendFile will open a share sheet here, rather than download. For
 * choosing a button's words and icon before there is a file to ask about.
 */
export function canSendFiles(): boolean {
  if (!(isIos() || isAndroid())) return false
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof File !== 'function')
    return false
  try {
    return navigator.canShare({ files: [new File([new Uint8Array(1)], 'probe.png', { type: 'image/png' })] })
  } catch {
    return false
  }
}

/**
 * Send a picture on - to Instagram, a chat, Photos - through the share sheet,
 * on a phone that has one for files. Everywhere else it is saved the way
 * saveFile saves it.
 *
 * Not the same as saveFile, which reaches for the sheet only on an iPhone:
 * that is about keeping a file, and on Android the sheet has nowhere to keep
 * one. This is about sending it, and on Android the sheet is exactly where
 * the apps to send it to are. Same answers, same 'blocked' when the tap that
 * asked has lapsed - see saveFile.
 */
export async function sendFile(
  blob: Blob,
  filename: string,
): Promise<'shared' | 'downloaded' | 'cancelled' | 'blocked'> {
  const file = typeof File === 'function' ? new File([blob], filename, { type: blob.type }) : null
  if (file && (isIos() || isAndroid()) && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (e) {
      // share() rejects with a DOMException, whose name says why.
      const why = (e as { name?: string } | null)?.name
      if (why === 'AbortError') return 'cancelled'
      if (why === 'NotAllowedError') return 'blocked'
    }
  }
  return saveFile(blob, filename)
}

/**
 * Hand some text to the person, the best way the device offers.
 *
 * The share sheet where there is one - Android Chrome and iOS Safari both have
 * it, and it puts the text straight into Messenger or Viber, which is where an
 * error report from a family member actually goes. The clipboard where there
 * is not, which is most desktop browsers.
 *
 * A dismissed share sheet is NOT a failure and must not fall through to the
 * clipboard: the person chose not to send it, and silently copying it anyway
 * would be doing something they just declined.
 */
export async function shareOrCopy(title: string, text: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text })
      return 'shared'
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return 'cancelled'
      // Anything else - a browser that has share but refuses text - falls
      // through to the clipboard.
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
