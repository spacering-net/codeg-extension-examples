// What the Jira page needs from Codeg, behind one small interface: the
// page's requests to this extension's process (typed by `protocol.ts`), the
// window methods (open a URL, a task, a conversation, the header actions'
// state), the header actions' clicks, toasts and the clipboard. `hostFromClient` makes it from the SDK's frame client; tests
// pass their own.

import type {
  FrameClient,
  FrameContext,
  OpenTargetKind,
  SetPageActionParams,
} from "@spacering-net/codeg-extension/frame"

import type { PageInput, PageOutput, PageRequestName } from "../protocol.js"

export type ToastTone = "info" | "success" | "warning" | "error"

export interface PageHost {
  /** A request to the process (`panels.handle("page", …)`). */
  request<N extends PageRequestName>(
    name: N,
    input: PageInput<N>,
    signal?: AbortSignal
  ): Promise<PageOutput<N>>
  /** Opens a web address outside Codeg (Codeg asks the user first). */
  openUrl(url: string): void
  /** Shows a task, conversation or folder in the Codeg window. */
  open(kind: OpenTargetKind, id: string): void
  toast(message: string, tone?: ToastTone): void
  /** Copies text; `false` when the browser refused. */
  copy(text: string): Promise<boolean>
  readonly context: FrameContext
  onContext(listener: (context: FrameContext) => void): () => void
  /** Clicks on the page's header actions (the manifest's `actions`). */
  onAction(listener: (id: string) => void): () => void
  /** Sets a header action's badge, disabled or busy state. */
  setPageAction(params: SetPageActionParams): void
}

export function hostFromClient(client: FrameClient): PageHost {
  const ignore = (): void => undefined
  return {
    request<N extends PageRequestName>(
      name: N,
      input: PageInput<N>,
      signal?: AbortSignal
    ) {
      return client.request<PageOutput<N>>(
        name,
        input,
        signal === undefined ? undefined : { signal }
      )
    },
    openUrl(url) {
      client.call("ui/openUrl", { url }).catch(ignore)
    },
    open(kind, id) {
      client.call("ui/open", { kind, id }).catch(ignore)
    },
    toast(message, tone = "info") {
      client.call("notify/toast", { message, tone }).catch(ignore)
    },
    async copy(text) {
      try {
        await navigator.clipboard.writeText(text)
        return true
      } catch {
        return false
      }
    },
    get context() {
      return client.context
    },
    onContext(listener) {
      const subscription = client.onContext(listener)
      return () => subscription.dispose()
    },
    onAction(listener) {
      const subscription = client.onAction(listener)
      return () => subscription.dispose()
    },
    setPageAction(params) {
      client.call("ui/setPageAction", params).catch(ignore)
    },
  }
}
