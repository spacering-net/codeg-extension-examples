// Jira Software boards (`/rest/agile/1.0`, the same on Cloud and Data
// Center): the boards of a project and a board's columns with the statuses
// each column holds.

import { arr, obj, str, type JiraClient } from "./client.js"

export interface BoardInfo {
  id: string
  name: string
  /** `scrum`, `kanban`, … */
  type: string
}

export interface BoardColumnInfo {
  name: string
  statusIds: string[]
}

export async function listBoards(
  client: JiraClient,
  projectKey: string,
  signal?: AbortSignal
): Promise<BoardInfo[]> {
  const params = new URLSearchParams({ projectKeyOrId: projectKey, maxResults: "50" })
  const answer = obj(
    await client.requestJson("GET", `/rest/agile/1.0/board?${params}`, undefined, signal)
  )
  return arr(answer.values).map((raw) => {
    const board = obj(raw)
    return { id: str(board.id), name: str(board.name), type: str(board.type) }
  })
}

export async function boardColumns(
  client: JiraClient,
  boardId: string,
  signal?: AbortSignal
): Promise<BoardColumnInfo[]> {
  const answer = obj(
    await client.requestJson(
      "GET",
      `/rest/agile/1.0/board/${encodeURIComponent(boardId)}/configuration`,
      undefined,
      signal
    )
  )
  return arr(obj(answer.columnConfig).columns).map((raw) => {
    const column = obj(raw)
    return {
      name: str(column.name),
      statusIds: arr(column.statuses)
        .map((status) => str(obj(status).id))
        .filter((id) => id !== ""),
    }
  })
}
