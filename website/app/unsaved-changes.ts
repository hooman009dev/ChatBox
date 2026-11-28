export type UnsavedDecision = "save" | "discard";
export const unsavedDecisionKey = (accountId:string) => `chatbox:unsaved-choice:${accountId}`;
export function readUnsavedDecision(accountId:string):UnsavedDecision|null {
  try { const value=localStorage.getItem(unsavedDecisionKey(accountId));return value==="save"||value==="discard"?value:null; } catch { return null; }
}
export function rememberUnsavedDecision(accountId:string,decision:UnsavedDecision) {
  try { localStorage.setItem(unsavedDecisionKey(accountId),decision); } catch { /* Optional preference. */ }
}
