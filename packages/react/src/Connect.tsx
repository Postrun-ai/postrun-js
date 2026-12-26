'use client';

import type { ReactNode } from 'react';

import type { UseConnectParams, UseConnectResult } from './connections';
import { useConnect } from './connections';

/** The flow state + actions handed to your render-prop. */
export type ConnectRenderApi = UseConnectResult;

export interface ConnectProps extends UseConnectParams {
  /** Render your own button + picker + status from the flow state. */
  children: (api: ConnectRenderApi) => ReactNode;
}

/**
 * Headless one-click connect. Wraps `useConnect` and hands you the flow state +
 * actions via a render-prop, so you own EVERY pixel (your button, your account
 * picker, your brand marks, your styling) while the SDK runs the embedded OAuth
 * popup + account binding — no redirect, no second click.
 *
 * ```tsx
 * <Connect profileId={id} platform="x" onConnected={refetch}>
 *   {({ state, start, select }) =>
 *     state.phase === 'picking' ? (
 *       <ul>
 *         {state.accounts.map((a) => (
 *           <li key={a.external_account_id}>
 *             <button
 *               disabled={a.selection.status !== 'selectable'}
 *               onClick={() => select(a.external_account_id)}
 *             >
 *               {a.name ?? a.external_account_id}
 *             </button>
 *           </li>
 *         ))}
 *       </ul>
 *     ) : (
 *       <button onClick={start} disabled={state.phase !== 'idle'}>
 *         Connect X
 *       </button>
 *     )
 *   }
 * </Connect>
 * ```
 *
 * The trigger MUST call `start()` directly in the click (it opens the popup
 * synchronously). Mount `<Connect>` inside a `<PostrunProvider>`.
 */
export function Connect({ children, ...params }: ConnectProps): ReactNode {
  const api = useConnect(params);
  return children(api);
}
